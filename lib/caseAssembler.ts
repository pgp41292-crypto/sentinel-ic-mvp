// Case assembly & ranking — FR-5.
//
// Combines the outputs of the deterministic rules engine (FR-1/FR-2), the
// anomaly scorer (FR-3), and the graph engine (FR-4) into a single ranked
// Case per account, each with a full evidence bundle. This is orchestration
// code, not a new detection method — every number a Case carries traces
// back to one of the three upstream modules, and that traceability is what
// the evidence bundle preserves.
//
// Returns a list of "audit events" alongside the cases/evidence so the
// caller (lib/store.ts) can append them to the immutable audit trail in
// order — this module has no direct audit dependency, keeping it a pure
// function of its inputs.

import {
  Account,
  Mandate,
  TransactionEvent,
  OverrideEvent,
  GraphEdge,
  EvidenceRecord,
  Case,
  RuleHit,
} from "./types";
import { evaluateOverrideEvent, matchMandateToExecution } from "./rulesEngine";
import { scoreActorAnomaly } from "./anomalyScoring";
import { scoreGraphLinkage } from "./graphEngine";

export interface AssemblyAuditEvent {
  action: "rule-evaluated" | "anomaly-scored" | "graph-scored" | "case-assembled";
  caseId?: string;
  details: Record<string, unknown>;
}

export interface AssemblyResult {
  cases: Case[];
  evidence: EvidenceRecord[];
  auditEvents: AssemblyAuditEvent[];
}

// Rule-hit weight contributes 50% of the final risk score, anomaly 25%,
// graph 25%. Deterministic evidence is weighted highest deliberately —
// per the PRD, ML/graph augment but do not replace the deterministic core.
const RULE_WEIGHT = 0.5;
const ANOMALY_WEIGHT = 0.25;
const GRAPH_WEIGHT = 0.25;
const RULE_SCORE_CAP = 100; // rule weights are already designed to land near 0-100

export function assembleCases(input: {
  accounts: Account[];
  mandates: Mandate[];
  transactions: TransactionEvent[];
  overrides: OverrideEvent[];
  graphEdges: GraphEdge[];
}): AssemblyResult {
  const { accounts, mandates, transactions, overrides, graphEdges } = input;
  const evidence: EvidenceRecord[] = [];
  const auditEvents: AssemblyAuditEvent[] = [];
  const cases: Case[] = [];
  let evidenceSeq = 0;
  const nextEvidenceId = () => `EVD-${(++evidenceSeq).toString().padStart(4, "0")}`;

  for (const account of accounts) {
    const accountTransactions = transactions.filter((t) => t.accountId === account.id);
    const accountOverrides = overrides.filter((o) =>
      accountTransactions.some((t) => t.id === o.relatedTransactionId)
    );
    const accountMandates = mandates.filter((m) => m.accountId === account.id);

    const ruleHits: RuleHit[] = [];
    const evidenceIds: string[] = [];

    // --- FR-1: override events -------------------------------------------
    for (const override of accountOverrides) {
      const evId = nextEvidenceId();
      const result = evaluateOverrideEvent(override, evId);
      evidence.push({
        id: evId,
        kind: "override-event",
        sourceId: override.id,
        summary: `${override.type} on ${override.relatedTransactionId} by ${override.actorId}`,
        detail: { ...override, flags: result.flags },
        timestamp: override.timestamp,
      });
      evidenceIds.push(evId);
      ruleHits.push(result.hit);
      auditEvents.push({
        action: "rule-evaluated",
        details: {
          rule: result.hit.ruleId,
          overrideId: override.id,
          weight: result.hit.weight,
          flags: result.flags,
        },
      });
    }

    // --- FR-2: mandate-to-execution matching ------------------------------
    for (const mandate of accountMandates) {
      const evId = nextEvidenceId();
      const match = matchMandateToExecution(mandate, accountTransactions, evId);
      if (match.exception && match.hit) {
        evidence.push({
          id: evId,
          kind: "mandate-exception",
          sourceId: match.exception.id,
          summary: `${match.exception.type} on mandate ${mandate.id}`,
          detail: { ...match.exception, mandate },
          timestamp: match.exception.detectedAt,
        });
        evidenceIds.push(evId);
        ruleHits.push(match.hit);
        auditEvents.push({
          action: "rule-evaluated",
          details: {
            rule: match.hit.ruleId,
            mandateId: mandate.id,
            weight: match.hit.weight,
            exceptionType: match.exception.type,
          },
        });
      }
    }

    // No monitored event at all for this account -> no case. This is the
    // system staying quiet on the happy path, not a gap: FR-1's scope is
    // control-circumvention events, and this account had none.
    if (ruleHits.length === 0) continue;

    // Primary actor: whoever appears most often among this account's
    // override events (falls back to the transaction executor if somehow
    // there's a mandate exception with no override, e.g. a future rule).
    const actorCounts = new Map<string, number>();
    for (const o of accountOverrides) {
      actorCounts.set(o.actorId, (actorCounts.get(o.actorId) ?? 0) + 1);
    }
    const primaryActorId =
      [...actorCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ??
      accountTransactions[0]?.executedBy ??
      "unknown";

    // --- FR-3: anomaly scoring, evaluated across ALL of this actor's
    // activity (not just this account) — insider risk is a behavioral
    // pattern, not an account-scoped fact.
    const actorOverridesAllAccounts = overrides.filter((o) => o.actorId === primaryActorId);
    const actorTransactionsAllAccounts = transactions.filter(
      (t) => t.executedBy === primaryActorId
    );
    const anomaly = scoreActorAnomaly(
      primaryActorId,
      actorOverridesAllAccounts,
      actorTransactionsAllAccounts
    );
    const anomalyEvId = nextEvidenceId();
    evidence.push({
      id: anomalyEvId,
      kind: "anomaly-score",
      sourceId: primaryActorId,
      summary: `Behavioral anomaly score ${anomaly.score}/100 for ${primaryActorId}`,
      detail: { ...anomaly },
      timestamp: accountOverrides[accountOverrides.length - 1]?.timestamp ?? new Date(0).toISOString(),
    });
    evidenceIds.push(anomalyEvId);
    auditEvents.push({
      action: "anomaly-scored",
      details: { actorId: primaryActorId, score: anomaly.score, topFeatures: anomaly.topFeatures },
    });

    // --- FR-4: graph linkage, centered on the primary actor -------------
    const graph = scoreGraphLinkage(primaryActorId, graphEdges);
    const graphEvId = nextEvidenceId();
    evidence.push({
      id: graphEvId,
      kind: "graph-link",
      sourceId: primaryActorId,
      summary: `Graph cluster suspicion ${graph.clusterSuspicionScore}/100 around ${primaryActorId}`,
      detail: { ...graph },
      timestamp: accountOverrides[accountOverrides.length - 1]?.timestamp ?? new Date(0).toISOString(),
    });
    evidenceIds.push(graphEvId);
    auditEvents.push({
      action: "graph-scored",
      details: {
        actorId: primaryActorId,
        clusterSuspicionScore: graph.clusterSuspicionScore,
        edgeCount: graph.edges.length,
      },
    });

    // --- Blend into a single, explainable risk score ----------------------
    const ruleScore = Math.min(
      RULE_SCORE_CAP,
      ruleHits.reduce((sum, h) => sum + h.weight, 0)
    );
    const riskScore = Math.round(
      ruleScore * RULE_WEIGHT + anomaly.score * ANOMALY_WEIGHT + graph.clusterSuspicionScore * GRAPH_WEIGHT
    );

    const caseId = `CASE-${account.id}`;
    const kase: Case = {
      id: caseId,
      accountId: account.id,
      primaryActorId,
      title: `${account.name} — control-circumvention review`,
      status: "open",
      riskScore: Math.max(0, Math.min(100, riskScore)),
      ruleHits,
      anomaly,
      graph,
      evidenceRecordIds: evidenceIds,
      dispositions: [],
      createdAt: accountOverrides[0]?.timestamp ?? new Date(0).toISOString(),
    };
    cases.push(kase);
    auditEvents.push({
      action: "case-assembled",
      caseId,
      details: {
        riskScore: kase.riskScore,
        ruleScore,
        anomalyScore: anomaly.score,
        graphScore: graph.clusterSuspicionScore,
        evidenceCount: evidenceIds.length,
      },
    });
  }

  cases.sort((a, b) => b.riskScore - a.riskScore);

  return { cases, evidence, auditEvents };
}
