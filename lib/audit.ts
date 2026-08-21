// Immutable audit trail — FR-9.
//
// Append-only, hash-chained log. Each entry's hash is computed over its own
// contents plus the previous entry's hash, so the log forms a tamper-evident
// chain: editing or deleting any past entry changes its hash, which breaks
// every hash after it. `verifyChain` recomputes the chain and reports
// exactly where it breaks, which is what the /audit replay view uses to
// prove (or disprove) integrity.
//
// This is a demo-appropriate implementation of "tamper-evident," not a
// production one — see the README for what a real deployment would need
// (WORM storage, external anchoring, etc).

import { createHash } from "crypto";
import { AuditAction, AuditEntry } from "./types";

const GENESIS_HASH = "0".repeat(64);

function computeHash(entry: Omit<AuditEntry, "hash">): string {
  const payload = JSON.stringify({
    id: entry.id,
    seq: entry.seq,
    timestamp: entry.timestamp,
    action: entry.action,
    actorId: entry.actorId,
    caseId: entry.caseId ?? null,
    details: entry.details,
    modelVersion: entry.modelVersion ?? null,
    prevHash: entry.prevHash,
  });
  return createHash("sha256").update(payload).digest("hex");
}

export function appendAuditEntry(
  log: AuditEntry[],
  input: {
    timestamp: string;
    action: AuditAction;
    actorId: string;
    caseId?: string;
    details: Record<string, unknown>;
    modelVersion?: string;
  }
): AuditEntry {
  const prevHash = log.length > 0 ? log[log.length - 1].hash : GENESIS_HASH;
  const seq = log.length;
  const withoutHash: Omit<AuditEntry, "hash"> = {
    id: `AUD-${seq.toString().padStart(6, "0")}`,
    seq,
    prevHash,
    ...input,
  };
  const hash = computeHash(withoutHash);
  const entry: AuditEntry = { ...withoutHash, hash };
  log.push(entry);
  return entry;
}

export interface ChainVerification {
  valid: boolean;
  brokenAtSeq: number | null;
}

// Recomputes every entry's hash from its stored contents and compares it
// against the stored hash and chain linkage. Used by the audit replay view
// to demonstrate — not just assert — that the log hasn't been altered.
export function verifyChain(log: AuditEntry[]): ChainVerification {
  let expectedPrev = GENESIS_HASH;
  for (const entry of log) {
    if (entry.prevHash !== expectedPrev) {
      return { valid: false, brokenAtSeq: entry.seq };
    }
    const { hash: _hash, ...withoutHash } = entry;
    const recomputed = computeHash(withoutHash);
    if (recomputed !== entry.hash) {
      return { valid: false, brokenAtSeq: entry.seq };
    }
    expectedPrev = entry.hash;
  }
  return { valid: true, brokenAtSeq: null };
}
