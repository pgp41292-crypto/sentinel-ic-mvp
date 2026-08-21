// Segregation-of-duties (SoD) enforcement — the "load-bearing rule" called
// out explicitly in the PRD (Section 6): no user may review, dispose, or
// suppress an alert relating to their own transactions, their own access,
// or accounts they operate. Enforced deterministically, server-side, in
// the disposition API route — never only in the UI, since a client-side
// check can always be bypassed by calling the API directly.

import { Case } from "./types";
import { WORKBENCH_ROLES, getActor } from "./users";

export interface SodCheckResult {
  allowed: boolean;
  reason?: string;
}

// Returns the set of actor ids who are "the subject" of a case — i.e. whose
// own conduct is under review — and therefore barred from dispositioning it.
export function subjectActorIds(kase: Case): Set<string> {
  return new Set([kase.primaryActorId]);
}

export function checkSod(kase: Case, requestingActorId: string): SodCheckResult {
  const actor = getActor(requestingActorId);
  if (!actor) {
    return { allowed: false, reason: `Unknown actor id "${requestingActorId}".` };
  }

  if (!WORKBENCH_ROLES.includes(actor.role)) {
    return {
      allowed: false,
      reason: `${actor.name} (${actor.role}) does not hold a role authorized to disposition cases from the analyst workbench.`,
    };
  }

  const subjects = subjectActorIds(kase);
  if (subjects.has(requestingActorId)) {
    return {
      allowed: false,
      reason: `Segregation-of-duties violation: ${actor.name} is the subject of this case (their own action triggered it) and cannot review, disposition, or suppress it. Escalate to an independent reviewer.`,
    };
  }

  return { allowed: true };
}
