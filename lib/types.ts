// Shared data model for Sentinel-IC.
//
// Everything downstream (rules engine, anomaly scorer, graph engine, case
// assembler, narrator, audit log) reads and writes these shapes. Keeping
// them in one file makes the deterministic/AI boundary easy to audit: grep
// for `Narrative` and you'll find every place GenAI output touches the
// system, and it's nowhere near the types that drive money movement.

export type ActorRole =
  | "ops-staff"
  | "fraud-analyst"
  | "fraud-investigations-lead"
  | "internal-audit"
  | "reconciliation-officer"
  | "compliance";

export interface Actor {
  id: string;
  name: string;
  role: ActorRole;
  department: string;
}

export interface Account {
  id: string;
  name: string;
  type: "institutional-custodial" | "institutional-deposit";
  owningEntity: string;
}

export interface Mandate {
  id: string;
  accountId: string;
  instructionText: string; // e.g. "Place ₹58,00,00,000 as Fixed Deposit, tenor 366 days"
  instrumentType: "fixed-deposit";
  amount: number;
  tenorDays: number;
  capturedAt: string; // ISO timestamp
  capturedBy: string; // actor id
}

export type TransactionType =
  | "inbound-credit"
  | "fd-placement"
  | "outbound-transfer";

export interface TransactionEvent {
  id: string;
  accountId: string;
  type: TransactionType;
  amount: number;
  timestamp: string;
  executedBy: string; // actor id
  beneficiaryAccountId?: string;
  mandateId?: string; // set when this transaction is claimed to satisfy a mandate
  description: string;
}

export type OverrideType =
  | "maker-checker-bypass"
  | "authorization-limit-override"
  | "dual-control-single-user-completion"
  | "after-hours-privileged-access";

export interface OverrideEvent {
  id: string;
  type: OverrideType;
  relatedTransactionId: string;
  actorId: string;
  justification: string; // FR-1: mandatory justification field
  overriddenControl: string; // plain description of what control was bypassed
  timestamp: string;
  independentlyReviewed: boolean; // whether Internal Audit/Vigilance already signed off
}

export interface BeneficiaryEntity {
  id: string;
  name: string;
  kind: "internal-account" | "external-account" | "shell-like-entity";
}

export type GraphRelationship =
  | "prior-transfer-pattern"
  | "shared-contact-details"
  | "known-associate-of-staff"
  | "linked-beneficiary-cluster";

export interface GraphEdge {
  from: string; // actor id, account id, or beneficiary id
  to: string;
  relationship: GraphRelationship;
  weight: number; // 0-1, strength of the linkage signal
}

export type MandateExceptionType =
  | "non-placement"
  | "diversion"
  | "amount-mismatch";

export interface MandateException {
  id: string;
  mandateId: string;
  accountId: string;
  type: MandateExceptionType;
  detail: string;
  transactionIds: string[];
  detectedAt: string;
}

export type EvidenceKind =
  | "override-event"
  | "mandate-exception"
  | "transaction"
  | "anomaly-score"
  | "graph-link";

// An EvidenceRecord is the atomic, citable unit. FR-6 requires every GenAI
// narrative claim to cite one of these by id ("cite-or-omit"). Nothing else
// in the app is a valid citation target.
export interface EvidenceRecord {
  id: string;
  kind: EvidenceKind;
  sourceId: string; // id of the underlying override/transaction/exception/etc
  summary: string;
  detail: Record<string, unknown>;
  timestamp: string;
}

export interface AnomalyScoreResult {
  actorId: string;
  score: number; // 0-100, higher = more anomalous
  topFeatures: Array<{ feature: string; contribution: number; detail: string }>;
  baseline: Record<string, number>;
  observed: Record<string, number>;
}

export interface GraphScoreResult {
  clusterSuspicionScore: number; // 0-100
  edges: GraphEdge[];
  narrativeHint: string; // plain description of the cluster shape, not AI-generated
}

export type CaseStatus =
  | "open"
  | "investigating"
  | "escalated"
  | "cleared"
  | "confirmed-fraud";

export interface RuleHit {
  ruleId: string;
  ruleName: string;
  weight: number;
  evidenceId: string;
}

export interface Disposition {
  id: string;
  action: "note" | "escalate" | "clear" | "confirm-fraud" | "hold-release";
  actorId: string;
  reason: string;
  timestamp: string;
}

export interface Case {
  id: string;
  accountId: string;
  primaryActorId: string; // the staff member whose action is under review
  title: string;
  status: CaseStatus;
  riskScore: number; // 0-100, drives queue rank
  ruleHits: RuleHit[];
  anomaly?: AnomalyScoreResult;
  graph?: GraphScoreResult;
  evidenceRecordIds: string[];
  dispositions: Disposition[];
  createdAt: string;
  narrative?: CaseNarrative;
}

// Output of the GenAI narrator. Advisory only — see lib/narrator.ts and
// app/api/cases/[id]/narrate/route.ts for the enforcement of "never blocks,
// never approves, never executes."
export interface CaseNarrative {
  summary: string;
  citedClaims: Array<{ claim: string; evidenceIds: string[] }>;
  uncertainties: string[];
  confidence: "low" | "medium" | "high";
  modelVersion: string;
  generatedAt: string;
  promptLogged: true;
}

export type AuditAction =
  | "seed"
  | "rule-evaluated"
  | "anomaly-scored"
  | "graph-scored"
  | "case-assembled"
  | "narrative-generated"
  | "narrative-unavailable"
  | "disposition-recorded"
  | "sod-violation-blocked";

// Append-only, hash-chained audit entry (FR-9). Every entry's `hash` covers
// its own contents plus the previous entry's hash, so any deletion or
// edit of an entry breaks the chain from that point forward and is
// detectable on replay. See lib/audit.ts.
export interface AuditEntry {
  id: string;
  seq: number;
  timestamp: string;
  action: AuditAction;
  actorId: string; // human actor id, or "system" for automated steps
  caseId?: string;
  details: Record<string, unknown>;
  modelVersion?: string;
  prevHash: string;
  hash: string;
}
