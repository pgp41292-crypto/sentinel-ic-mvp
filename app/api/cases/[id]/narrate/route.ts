import { NextResponse } from "next/server";
import { getCase, getStore, attachNarrative, recordNarrativeUnavailable } from "@/lib/store";
import { generateNarrative } from "@/lib/narrator";

export const runtime = "nodejs";

// FR-6: generate (or regenerate) the GenAI narrative for a case.
//
// This route can only read the case + its evidence bundle and write back a
// narrative string + metadata — it has no path to change riskScore, status,
// dispositions, or anything else. If ANTHROPIC_API_KEY is missing or the
// call fails, the route returns a clear "unavailable" response rather than
// blocking; the rest of the app (queue, evidence, audit trail) is
// unaffected either way, per the PRD's "GenAI never blocks" requirement.
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const kase = getCase(id);
  if (!kase) {
    return NextResponse.json({ error: "Case not found" }, { status: 404 });
  }

  const store = getStore();
  const evidence = store.evidence.filter((e) => kase.evidenceRecordIds.includes(e.id));

  const outcome = await generateNarrative({ kase, evidence });

  if (!outcome.ok || !outcome.narrative) {
    recordNarrativeUnavailable(kase.id, outcome.error ?? "Unknown error");
    return NextResponse.json(
      {
        available: false,
        reason: outcome.error ?? "Narrative unavailable.",
      },
      { status: 200 }
    );
  }

  attachNarrative(kase.id, outcome.narrative);
  return NextResponse.json({ available: true, narrative: outcome.narrative });
}
