// In-memory data store for the Sentinel-IC prototype.
//
// Why in-memory rather than a file or database: Vercel serverless functions
// are stateless and don't guarantee a writable, persistent filesystem or
// even a reused process between requests. To stay true to the PRD's "zero
// setup, runs anywhere" prototype constraint without silently losing data
// on every single request, this store lives on `globalThis`, which Next.js
// keeps warm across requests handled by the same server instance (the same
// pattern commonly used to avoid reconnecting to a DB on every request in
// dev). In practice that means: the seeded demo scenario is always present
// immediately, and analyst actions (dispositions, generated narratives,
// audit entries) accumulate for as long as that instance stays warm.
//
// What this is NOT: a durable, multi-instance-consistent, production audit
// store. A cold start or redeploy resets it back to the seed. That's an
// explicit, documented limitation appropriate to a synthetic-data MVP
// prototype (see README) — not a gap to silently work around.

import {
  ACCOUNTS,
  MANDATES,
  TRANSACTIONS,
  OVERRIDE_EVENTS,
  BENEFICIARIES,
  GRAPH_EDGES,
} from "./seedData";
import { assembleCases } from "./caseAssembler";
import { appendAuditEntry } from "./audit";
import { checkSod } from "./sod";
import {
  Account,
  Mandate,
  TransactionEvent,
  OverrideEvent,
  BeneficiaryEntity,
  GraphEdge,
  EvidenceRecord,
  Case,
  AuditEntry,
  Disposition,
  CaseNarrative,
} from "./types";

export interface StoreState {
  accounts: Account[];
  mandates: Mandate[];
  transactions: TransactionEvent[];
  overrides: OverrideEvent[];
  beneficiaries: BeneficiaryEntity[];
  graphEdges: GraphEdge[];
  evidence: EvidenceRecord[];
  cases: Case[];
  auditLog: AuditEntry[];
  seededAt: string;
}

const SEED_TIMESTAMP = "2026-02-10T06:00:00Z"; // fixed, not Date.now(), for reproducibility

function buildInitialState(): StoreState {
  const auditLog: AuditEntry[] = [];

  appendAuditEntry(auditLog, {
    timestamp: SEED_TIMESTAMP,
    action: "seed",
    actorId: "system",
    details: {
      accounts: ACCOUNTS.length,
      mandates: MANDATES.length,
      transactions: TRANSACTIONS.length,
      overrides: OVERRIDE_EVENTS.length,
      note: "Synthetic dataset loaded, modeled on the Chandigarh reference pattern from the PRD. No production systems involved.",
    },
  });

  const { cases, evidence, auditEvents } = assembleCases({
    accounts: ACCOUNTS,
    mandates: MANDATES,
    transactions: TRANSACTIONS,
    overrides: OVERRIDE_EVENTS,
    graphEdges: GRAPH_EDGES,
  });

  for (const event of auditEvents) {
    appendAuditEntry(auditLog, {
      timestamp: SEED_TIMESTAMP,
      action: event.action,
      actorId: "system",
      caseId: event.caseId,
      details: event.details,
    });
  }

  return {
    accounts: ACCOUNTS,
    mandates: MANDATES,
    transactions: TRANSACTIONS,
    overrides: OVERRIDE_EVENTS,
    beneficiaries: BENEFICIARIES,
    graphEdges: GRAPH_EDGES,
    evidence,
    cases,
    auditLog,
    seededAt: SEED_TIMESTAMP,
  };
}

declare global {
  // eslint-disable-next-line no-var
  var __sentinelStore: StoreState | undefined;
}

export function getStore(): StoreState {
  if (!globalThis.__sentinelStore) {
    globalThis.__sentinelStore = buildInitialState();
  }
  return globalThis.__sentinelStore;
}

export function resetStore(): StoreState {
  globalThis.__sentinelStore = buildInitialState();
  return globalThis.__sentinelStore;
}

export function getCase(caseId: string): Case | undefined {
  return getStore().cases.find((c) => c.id === caseId);
}

export interface DispositionRequest {
  caseId: string;
  action: Disposition["action"];
  reason: string;
  requestingActorId: string;
}

export type DispositionOutcome =
  | { ok: true; disposition: Disposition; case: Case }
  | { ok: false; error: string };

// FR-7 + SoD: records a disposition, but only after the deterministic SoD
// check passes. A blocked attempt is itself logged to the audit trail —
// the system watches attempts to bypass its own controls, mirroring the
// maker-checker lesson from the PRD.
export function recordDisposition(req: DispositionRequest): DispositionOutcome {
  const store = getStore();
  const kase = store.cases.find((c) => c.id === req.caseId);
  if (!kase) {
    return { ok: false, error: `Case ${req.caseId} not found.` };
  }

  const sodResult = checkSod(kase, req.requestingActorId);
  const timestamp = new Date().toISOString();

  if (!sodResult.allowed) {
    appendAuditEntry(store.auditLog, {
      timestamp,
      action: "sod-violation-blocked",
      actorId: req.requestingActorId,
      caseId: kase.id,
      details: { attemptedAction: req.action, reason: sodResult.reason },
    });
    return { ok: false, error: sodResult.reason! };
  }

  if (!req.reason || req.reason.trim().length === 0) {
    return { ok: false, error: "A reason is required to record a disposition." };
  }

  const disposition: Disposition = {
    id: `DSP-${kase.dispositions.length + 1}-${kase.id}`,
    action: req.action,
    actorId: req.requestingActorId,
    reason: req.reason.trim(),
    timestamp,
  };
  kase.dispositions.push(disposition);

  const statusByAction: Partial<Record<Disposition["action"], Case["status"]>> = {
    escalate: "escalated",
    clear: "cleared",
    "confirm-fraud": "confirmed-fraud",
  };
  if (statusByAction[req.action]) {
    kase.status = statusByAction[req.action]!;
  } else if (kase.status === "open") {
    kase.status = "investigating";
  }

  appendAuditEntry(store.auditLog, {
    timestamp,
    action: "disposition-recorded",
    actorId: req.requestingActorId,
    caseId: kase.id,
    details: { action: req.action, reason: disposition.reason, newStatus: kase.status },
  });

  return { ok: true, disposition, case: kase };
}

export function attachNarrative(
  caseId: string,
  narrative: CaseNarrative
): void {
  const store = getStore();
  const kase = store.cases.find((c) => c.id === caseId);
  if (!kase) return;
  kase.narrative = narrative;
  appendAuditEntry(store.auditLog, {
    timestamp: narrative.generatedAt,
    action: "narrative-generated",
    actorId: "system",
    caseId,
    modelVersion: narrative.modelVersion,
    details: {
      confidence: narrative.confidence,
      citedClaimCount: narrative.citedClaims.length,
      uncertaintyCount: narrative.uncertainties.length,
    },
  });
}

export function recordNarrativeUnavailable(caseId: string, reason: string): void {
  const store = getStore();
  appendAuditEntry(store.auditLog, {
    timestamp: new Date().toISOString(),
    action: "narrative-unavailable",
    actorId: "system",
    caseId,
    details: { reason },
  });
}
