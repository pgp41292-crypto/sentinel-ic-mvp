import { NextResponse } from "next/server";
import { getStore } from "@/lib/store";
import { verifyChain } from "@/lib/audit";
import { getActor } from "@/lib/users";

export const runtime = "nodejs";

// FR-9: the full immutable audit trail, plus a live chain-integrity check
// so the /audit view can show, not just claim, that the log is unaltered.
export async function GET() {
  const store = getStore();
  const verification = verifyChain(store.auditLog);
  const entries = store.auditLog.map((e) => ({
    ...e,
    actorName: e.actorId === "system" ? "System (automated)" : getActor(e.actorId)?.name ?? e.actorId,
  }));
  return NextResponse.json({ entries, verification });
}
