// Synthetic dataset modeled on the Chandigarh reference pattern described in
// the PRD. This is the ONLY source of "ground truth" events in the app —
// nothing here is fetched from a real bank system. Timestamps are hardcoded
// strings (not computed at runtime) so the demo is byte-for-byte
// reproducible on every load and every replay, per the PRD's NFR that
// deterministic components must be fully reproducible.
//
// Contains one clear fraud scenario (Haryana Treasury account, ACC-9001)
// plus three noise accounts of varying benign-ness, so the queue has to
// actually rank things rather than trivially showing one item.

import {
  Account,
  Mandate,
  TransactionEvent,
  OverrideEvent,
  BeneficiaryEntity,
  GraphEdge,
} from "./types";

export const ACCOUNTS: Account[] = [
  {
    id: "ACC-9001",
    name: "Haryana State Treasury — Custodial Deposit A/C 4471",
    type: "institutional-custodial",
    owningEntity: "Government of Haryana, Directorate of Treasuries",
  },
  {
    id: "ACC-9002",
    name: "Punjab Municipal Corporation — Custodial Deposit A/C 2290",
    type: "institutional-custodial",
    owningEntity: "Punjab Municipal Corporation",
  },
  {
    id: "ACC-9003",
    name: "XYZ Renewable Infra Ltd — Deposit A/C 5510",
    type: "institutional-deposit",
    owningEntity: "XYZ Renewable Infra Ltd",
  },
  {
    id: "ACC-9004",
    name: "Coastal Logistics Corp — Custodial A/C 3387",
    type: "institutional-custodial",
    owningEntity: "Coastal Logistics Corp",
  },
];

export const MANDATES: Mandate[] = [
  {
    id: "MND-1001",
    accountId: "ACC-9001",
    instructionText:
      "Place ₹58,00,00,000 as Fixed Deposit, tenor 366 days, per treasury circular TD/2026/014",
    instrumentType: "fixed-deposit",
    amount: 580_000_000,
    tenorDays: 366,
    capturedAt: "2026-02-09T10:15:00Z",
    capturedBy: "actor-suresh-iyer",
  },
  {
    id: "MND-1002",
    accountId: "ACC-9002",
    instructionText: "Place ₹12,00,00,000 as Fixed Deposit, tenor 180 days",
    instrumentType: "fixed-deposit",
    amount: 120_000_000,
    tenorDays: 180,
    capturedAt: "2026-02-05T09:00:00Z",
    capturedBy: "actor-suresh-iyer",
  },
  {
    id: "MND-1003",
    accountId: "ACC-9003",
    instructionText: "Place ₹4,50,00,000 as Fixed Deposit, tenor 90 days",
    instrumentType: "fixed-deposit",
    amount: 45_000_000,
    tenorDays: 90,
    capturedAt: "2026-02-07T14:00:00Z",
    capturedBy: "actor-meera-kulkarni",
  },
  {
    id: "MND-1004",
    accountId: "ACC-9004",
    instructionText: "Place ₹2,00,00,000 as Fixed Deposit, tenor 60 days",
    instrumentType: "fixed-deposit",
    amount: 20_000_000,
    tenorDays: 60,
    capturedAt: "2026-02-08T10:00:00Z",
    capturedBy: "actor-meera-kulkarni",
  },
];

export const TRANSACTIONS: TransactionEvent[] = [
  // --- ACC-9001: the fraud scenario -------------------------------------
  {
    id: "TXN-1001",
    accountId: "ACC-9001",
    type: "inbound-credit",
    amount: 580_000_000,
    timestamp: "2026-02-09T10:20:00Z",
    executedBy: "actor-suresh-iyer",
    mandateId: "MND-1001",
    description: "Inbound RTGS credit from Haryana Treasury per MND-1001",
  },
  {
    id: "TXN-1002",
    accountId: "ACC-9001",
    type: "outbound-transfer",
    amount: 580_000_000,
    timestamp: "2026-02-09T11:05:00Z",
    executedBy: "actor-ravi-menon",
    beneficiaryAccountId: "BEN-2201",
    description:
      "Outbound transfer to Metro Infra Holdings Pvt Ltd, marked 'urgent — branch manager approved'. Not linked to any mandate.",
  },

  // --- ACC-9002: clean, no case ------------------------------------------
  {
    id: "TXN-2001",
    accountId: "ACC-9002",
    type: "inbound-credit",
    amount: 120_000_000,
    timestamp: "2026-02-05T09:10:00Z",
    executedBy: "actor-suresh-iyer",
    mandateId: "MND-1002",
    description: "Inbound RTGS credit from Punjab Municipal Corporation per MND-1002",
  },
  {
    id: "TXN-2002",
    accountId: "ACC-9002",
    type: "fd-placement",
    amount: 120_000_000,
    timestamp: "2026-02-05T09:40:00Z",
    executedBy: "actor-suresh-iyer",
    mandateId: "MND-1002",
    description: "FD booked per MND-1002; normal maker-checker completed.",
  },

  // --- ACC-9003: override present but well-justified & reviewed ----------
  {
    id: "TXN-3001",
    accountId: "ACC-9003",
    type: "inbound-credit",
    amount: 45_000_000,
    timestamp: "2026-02-07T14:05:00Z",
    executedBy: "actor-meera-kulkarni",
    mandateId: "MND-1003",
    description: "Inbound credit from XYZ Renewable Infra Ltd per MND-1003",
  },
  {
    id: "TXN-3002",
    accountId: "ACC-9003",
    type: "fd-placement",
    amount: 45_000_000,
    timestamp: "2026-02-07T16:30:00Z",
    executedBy: "actor-suresh-iyer",
    mandateId: "MND-1003",
    description: "FD booked per MND-1003, slightly delayed same-day.",
  },

  // --- ACC-9004: mandate honored, but after-hours access flagged ---------
  {
    id: "TXN-4001",
    accountId: "ACC-9004",
    type: "inbound-credit",
    amount: 20_000_000,
    timestamp: "2026-02-08T10:05:00Z",
    executedBy: "actor-meera-kulkarni",
    mandateId: "MND-1004",
    description: "Inbound credit from Coastal Logistics Corp per MND-1004",
  },
  {
    id: "TXN-4002",
    accountId: "ACC-9004",
    type: "fd-placement",
    amount: 20_000_000,
    timestamp: "2026-02-08T10:45:00Z",
    executedBy: "actor-meera-kulkarni",
    mandateId: "MND-1004",
    description: "FD booked per MND-1004; normal maker-checker completed.",
  },
];

export const OVERRIDE_EVENTS: OverrideEvent[] = [
  {
    id: "OVR-1001",
    type: "maker-checker-bypass",
    relatedTransactionId: "TXN-1002",
    actorId: "actor-ravi-menon",
    justification:
      "Urgent same-day processing per branch manager verbal instruction; checker unavailable.",
    overriddenControl:
      "Dual maker-checker approval required for outbound transfers above ₹1,00,00,000 on institutional custodial accounts.",
    timestamp: "2026-02-09T11:04:30Z",
    independentlyReviewed: false,
  },
  {
    id: "OVR-1003",
    type: "authorization-limit-override",
    relatedTransactionId: "TXN-3002",
    actorId: "actor-suresh-iyer",
    justification:
      "Booking amount marginally exceeded my per-transaction authorization limit due to a rounding true-up on accrued interest; escalated to supervisor Anjali Rao same day, written approval on file.",
    overriddenControl:
      "Single-officer authorization limit of ₹4,00,00,000 for FD booking.",
    timestamp: "2026-02-07T16:28:00Z",
    independentlyReviewed: true,
  },
  {
    id: "OVR-1004",
    type: "after-hours-privileged-access",
    relatedTransactionId: "TXN-4002",
    actorId: "actor-ravi-menon",
    justification: "Reviewing account statement for a customer service query.",
    overriddenControl:
      "After-hours privileged access to institutional custodial account records requires logged business justification.",
    timestamp: "2026-02-08T23:40:00Z",
    independentlyReviewed: false,
  },
];

export const BENEFICIARIES: BeneficiaryEntity[] = [
  { id: "BEN-2201", name: "Metro Infra Holdings Pvt Ltd", kind: "external-account" },
  { id: "BEN-2202", name: "Northline Traders", kind: "shell-like-entity" },
];

export const GRAPH_EDGES: GraphEdge[] = [
  {
    from: "actor-ravi-menon",
    to: "BEN-2201",
    relationship: "known-associate-of-staff",
    weight: 0.9,
  },
  {
    from: "BEN-2201",
    to: "BEN-2202",
    relationship: "linked-beneficiary-cluster",
    weight: 0.8,
  },
  {
    from: "BEN-2202",
    to: "actor-ravi-menon",
    relationship: "shared-contact-details",
    weight: 0.6,
  },
];
