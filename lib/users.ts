// Synthetic actor directory for the demo. Includes the "current user"
// switcher used by the UI to demonstrate segregation-of-duties (SoD)
// enforcement: pick "Ravi Menon" (the insider in the seeded scenario) and
// try to clear the case built from his own override — the API blocks it.

import { Actor } from "./types";

export const ACTORS: Actor[] = [
  {
    id: "actor-priya-sharma",
    name: "Priya Sharma",
    role: "fraud-analyst",
    department: "Fraud Risk / Financial Crime Unit",
  },
  {
    id: "actor-anjali-rao",
    name: "Anjali Rao",
    role: "fraud-investigations-lead",
    department: "Fraud Risk / Financial Crime Unit",
  },
  {
    id: "actor-vikram-nair",
    name: "Vikram Nair",
    role: "internal-audit",
    department: "Internal Audit & Vigilance",
  },
  {
    id: "actor-ravi-menon",
    name: "Ravi Menon",
    role: "ops-staff",
    department: "Institutional Banking Operations",
  },
  {
    id: "actor-suresh-iyer",
    name: "Suresh Iyer",
    role: "ops-staff",
    department: "Institutional Banking Operations",
  },
  {
    id: "actor-meera-kulkarni",
    name: "Meera Kulkarni",
    role: "reconciliation-officer",
    department: "Operations",
  },
];

export function getActor(id: string): Actor | undefined {
  return ACTORS.find((a) => a.id === id);
}

// Analyst-facing roles are the only ones allowed to dispose/escalate cases
// from the workbench. Ops staff show up as *subjects* of cases, not users
// of the disposition workflow.
export const WORKBENCH_ROLES: Actor["role"][] = [
  "fraud-analyst",
  "fraud-investigations-lead",
  "internal-audit",
];
