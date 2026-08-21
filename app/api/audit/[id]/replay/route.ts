import { NextResponse } from "next/server";
import { getStore, getCase } from "@/lib/store";
import { verifyChain } from "@/lib/audit";
import { getActor } from "@/lib/users";

export const runtime = "nodejs";

// FR-9 audit replay: reconstructs, in order, every input seen, rule
// applied, score computed, narrative generated, and human action taken for
// one case — "prove why a decision was made 6 months later" (PRD Section
// 17). `[id]` is a case id (e.g. CASE-ACC-9001).
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const kase = getCase(id);
  if (!kase) {
    return NextResponse.json({ error: "Case not found" }, { status: 404 });
  }
  const store = getStore();
  const verification = verifyChain(store.auditLog);
  const timeline = store.auditLog
    .filter((e) => e.caseId === id)
    .map((e) => ({
      ...e,
      actorName: e.actorId === "system" ? "System (automated)" : getActor(e.actorId)?.name ?? e.actorId,
    }));

  return NextResponse.json({
    caseId: id,
    chainIntegrity: verification,
    timeline,
  });
}
