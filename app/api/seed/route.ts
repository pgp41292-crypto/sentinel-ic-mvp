import { NextResponse } from "next/server";
import { getStore, resetStore } from "@/lib/store";

export const runtime = "nodejs";

// GET: current store summary (also implicitly seeds on first call).
export async function GET() {
  const store = getStore();
  return NextResponse.json({
    seededAt: store.seededAt,
    counts: {
      accounts: store.accounts.length,
      cases: store.cases.length,
      evidence: store.evidence.length,
      auditEntries: store.auditLog.length,
    },
  });
}

// POST: reset the in-memory demo back to its seeded state. Useful after
// dispositioning cases during a walkthrough, to run the scenario again.
export async function POST() {
  const store = resetStore();
  return NextResponse.json({
    seededAt: store.seededAt,
    counts: {
      accounts: store.accounts.length,
      cases: store.cases.length,
      evidence: store.evidence.length,
      auditEntries: store.auditLog.length,
    },
  });
}
