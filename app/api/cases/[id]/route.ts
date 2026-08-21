import { NextResponse } from "next/server";
import { getCase, getStore } from "@/lib/store";
import { getActor } from "@/lib/users";
import { ACCOUNTS, MANDATES } from "@/lib/seedData";

export const runtime = "nodejs";

// FR-7 case drill-down: full evidence bundle, scores with lineage, and
// disposition history for one case.
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const kase = getCase(id);
  if (!kase) {
    return NextResponse.json({ error: "Case not found" }, { status: 404 });
  }
  const store = getStore();
  const evidence = store.evidence.filter((e) => kase.evidenceRecordIds.includes(e.id));
  const account = ACCOUNTS.find((a) => a.id === kase.accountId);
  const mandates = MANDATES.filter((m) => m.accountId === kase.accountId);
  const primaryActor = getActor(kase.primaryActorId);
  const dispositions = kase.dispositions.map((d) => ({
    ...d,
    actorName: getActor(d.actorId)?.name ?? d.actorId,
  }));

  return NextResponse.json({
    case: { ...kase, dispositions },
    account,
    mandates,
    primaryActor,
    evidence,
  });
}
