import { NextResponse } from "next/server";
import { getStore } from "@/lib/store";
import { getActor } from "@/lib/users";
import { ACCOUNTS } from "@/lib/seedData";

export const runtime = "nodejs";

// FR-7: ranked case queue for the analyst workbench. Already sorted by
// riskScore descending at assembly time; re-sorted here defensively in
// case dispositions ever reorder the underlying array.
export async function GET() {
  const store = getStore();
  const cases = [...store.cases]
    .sort((a, b) => b.riskScore - a.riskScore)
    .map((c) => {
      const actor = getActor(c.primaryActorId);
      const account = ACCOUNTS.find((a) => a.id === c.accountId);
      return {
        id: c.id,
        title: c.title,
        accountId: c.accountId,
        accountName: account?.name,
        status: c.status,
        riskScore: c.riskScore,
        primaryActorId: c.primaryActorId,
        primaryActorName: actor?.name,
        ruleHitCount: c.ruleHits.length,
        anomalyScore: c.anomaly?.score,
        graphScore: c.graph?.clusterSuspicionScore,
        hasNarrative: Boolean(c.narrative),
        createdAt: c.createdAt,
      };
    });
  return NextResponse.json({ cases });
}
