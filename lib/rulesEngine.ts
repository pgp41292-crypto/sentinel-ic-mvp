// Deterministic rules engine — FR-1 (circumvention event capture) and
// FR-2 (mandate-to-execution matching).
//
// PRD design boundary: this file is 100% deterministic. No model call, no
// probabilistic scoring, nothing "learned." Given the same inputs it always
// produces the same outputs, which is what makes it reproducible on audit
// replay six months later (FR-9) and defensible to a regulator. Anomaly
// scoring (probabilistic) and graph linkage (structural) live in separate
// files and are blended in with clearly-labeled, separately-reported
// weights in caseAssembler.ts — never silently merged into "one score."

import {
  Mandate,
  TransactionEvent,
  OverrideEvent,
  MandateException,
  RuleHit,
} from "./types";

// Fixed weight table. Kept as plain constants (not config, not learned)
// so every weight in a case's risk score can be pointed at a single line
// of reviewable code — this is the artifact a regulator or internal
// auditor would ask to see.
const OVERRIDE_WEIGHTS: Record<OverrideEvent["type"], number> = {
  "maker-checker-bypass": 30,
  "dual-control-single-user-completion": 25,
  "authorization-limit-override": 15,
  "after-hours-privileged-access": 10,
};

const NOT_INDEPENDENTLY_REVIEWED_BONUS = 10;
const WEAK_JUSTIFICATION_BONUS = 10;
const WEAK_JUSTIFICATION_MIN_LENGTH = 20;

const MANDATE_EXCEPTION_WEIGHTS: Record<MandateException["type"], number> = {
  diversion: 45,
  "non-placement": 35,
  "amount-mismatch": 20,
};

// A justification is "weak" if it's too short to carry real information, or
// if it hides behind an unverifiable verbal instruction. This is a simple,
// auditable heuristic, not an ML classifier — deliberately, per the PRD's
// "deterministic rules can hold" boundary.
function isWeakJustification(justification: string): boolean {
  const trimmed = justification.trim();
  if (trimmed.length < WEAK_JUSTIFICATION_MIN_LENGTH) return true;
  const unverifiablePatterns = /verbal instruction|told me|informal/i;
  return unverifiablePatterns.test(trimmed);
}

export interface OverrideRuleResult {
  overrideEvent: OverrideEvent;
  hit: RuleHit;
  flags: string[]; // human-readable reasons contributing to the weight
}

// FR-1: every override event is a first-class monitored object. This does
// not decide guilt — it converts the raw event + its metadata into a
// weighted, explainable rule hit that the case assembler can combine with
// other evidence.
export function evaluateOverrideEvent(
  event: OverrideEvent,
  evidenceId: string
): OverrideRuleResult {
  const flags: string[] = [];
  let weight = OVERRIDE_WEIGHTS[event.type];
  flags.push(`Base weight for "${event.type}": ${OVERRIDE_WEIGHTS[event.type]}`);

  if (!event.independentlyReviewed) {
    weight += NOT_INDEPENDENTLY_REVIEWED_BONUS;
    flags.push(
      `+${NOT_INDEPENDENTLY_REVIEWED_BONUS}: not yet independently reviewed by Internal Audit / Vigilance`
    );
  }

  if (!event.justification || event.justification.trim().length === 0) {
    // FR-1 requires a captured justification field. Its absence is itself
    // a rule violation, not a missing-data problem to be silently skipped.
    weight += WEAK_JUSTIFICATION_BONUS * 2;
    flags.push(`+${WEAK_JUSTIFICATION_BONUS * 2}: justification field missing entirely`);
  } else if (isWeakJustification(event.justification)) {
    weight += WEAK_JUSTIFICATION_BONUS;
    flags.push(`+${WEAK_JUSTIFICATION_BONUS}: justification is weak or unverifiable on its face`);
  }

  return {
    overrideEvent: event,
    flags,
    hit: {
      ruleId: `rule-override-${event.type}`,
      ruleName: `Override captured: ${event.overriddenControl}`,
      weight,
      evidenceId,
    },
  };
}

export interface MandateMatchResult {
  exception: MandateException | null;
  hit: RuleHit | null;
}

// FR-2: match a mandate's captured instruction against what was actually
// booked. Three outcomes are checked, in order — diversion is checked
// before plain non-placement because it carries more specific evidence
// (a same-amount outbound transfer instead of an FD) and a higher weight.
const DIVERSION_WINDOW_HOURS = 48;
const AMOUNT_TOLERANCE = 1; // rupees; treat exact-amount matches only for MVP

export function matchMandateToExecution(
  mandate: Mandate,
  accountTransactions: TransactionEvent[],
  evidenceId: string
): MandateMatchResult {
  const placements = accountTransactions.filter(
    (t) => t.type === "fd-placement" && t.mandateId === mandate.id
  );
  const totalPlaced = placements.reduce((sum, t) => sum + t.amount, 0);

  if (totalPlaced === 0) {
    // Nothing was ever placed against this mandate. Look for a same-amount
    // outbound transfer in the window after the mandate's funding credit —
    // that's the fingerprint of a diversion rather than mere delay.
    const inboundCredit = accountTransactions.find(
      (t) => t.type === "inbound-credit" && t.mandateId === mandate.id
    );
    const windowEnd = inboundCredit
      ? new Date(
          new Date(inboundCredit.timestamp).getTime() + DIVERSION_WINDOW_HOURS * 3600_000
        )
      : null;

    const divertingTransfer = accountTransactions.find((t) => {
      if (t.type !== "outbound-transfer") return false;
      if (Math.abs(t.amount - mandate.amount) > AMOUNT_TOLERANCE) return false;
      if (!inboundCredit || !windowEnd) return false;
      const t_time = new Date(t.timestamp);
      return t_time >= new Date(inboundCredit.timestamp) && t_time <= windowEnd;
    });

    if (divertingTransfer) {
      const exception: MandateException = {
        id: `MEX-${mandate.id}`,
        mandateId: mandate.id,
        accountId: mandate.accountId,
        type: "diversion",
        detail: `Mandate instructed "${mandate.instructionText}" (₹${mandate.amount.toLocaleString(
          "en-IN"
        )}). No FD placement exists against this mandate. Instead, transaction ${
          divertingTransfer.id
        } transferred the same amount out to beneficiary ${
          divertingTransfer.beneficiaryAccountId ?? "unknown"
        } within ${DIVERSION_WINDOW_HOURS} hours of funding.`,
        transactionIds: [inboundCredit!.id, divertingTransfer.id],
        detectedAt: mandate.capturedAt,
      };
      return {
        exception,
        hit: {
          ruleId: "rule-mandate-diversion",
          ruleName: "Mandated funds diverted instead of placed as instructed",
          weight: MANDATE_EXCEPTION_WEIGHTS.diversion,
          evidenceId,
        },
      };
    }

    const exception: MandateException = {
      id: `MEX-${mandate.id}`,
      mandateId: mandate.id,
      accountId: mandate.accountId,
      type: "non-placement",
      detail: `Mandate instructed "${mandate.instructionText}" but no matching FD placement transaction was found.`,
      transactionIds: inboundCredit ? [inboundCredit.id] : [],
      detectedAt: mandate.capturedAt,
    };
    return {
      exception,
      hit: {
        ruleId: "rule-mandate-non-placement",
        ruleName: "Mandated FD placement never executed",
        weight: MANDATE_EXCEPTION_WEIGHTS["non-placement"],
        evidenceId,
      },
    };
  }

  if (Math.abs(totalPlaced - mandate.amount) > AMOUNT_TOLERANCE) {
    const exception: MandateException = {
      id: `MEX-${mandate.id}`,
      mandateId: mandate.id,
      accountId: mandate.accountId,
      type: "amount-mismatch",
      detail: `Mandate instructed ₹${mandate.amount.toLocaleString(
        "en-IN"
      )} placed as FD; ₹${totalPlaced.toLocaleString("en-IN")} was actually placed.`,
      transactionIds: placements.map((t) => t.id),
      detectedAt: mandate.capturedAt,
    };
    return {
      exception,
      hit: {
        ruleId: "rule-mandate-amount-mismatch",
        ruleName: "FD placement amount does not match mandate",
        weight: MANDATE_EXCEPTION_WEIGHTS["amount-mismatch"],
        evidenceId,
      },
    };
  }

  // Mandate fully satisfied — no exception, no rule hit.
  return { exception: null, hit: null };
}
