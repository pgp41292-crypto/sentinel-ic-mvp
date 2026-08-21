import { NextResponse } from "next/server";
import { recordDisposition } from "@/lib/store";
import { Disposition } from "@/lib/types";

export const runtime = "nodejs";

const VALID_ACTIONS: Disposition["action"][] = [
  "note",
  "escalate",
  "clear",
  "confirm-fraud",
  "hold-release",
];

// FR-7 disposition endpoint. This is where segregation-of-duties is
// enforced server-side (lib/sod.ts, called inside recordDisposition) — the
// requesting actor is never trusted to have already checked this
// client-side, since a workbench UI is not a security boundary.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const { action, reason, requestingActorId } = body as Record<string, unknown>;

  if (typeof action !== "string" || !VALID_ACTIONS.includes(action as Disposition["action"])) {
    return NextResponse.json(
      { error: `action must be one of: ${VALID_ACTIONS.join(", ")}` },
      { status: 400 }
    );
  }
  if (typeof requestingActorId !== "string" || requestingActorId.length === 0) {
    return NextResponse.json({ error: "requestingActorId is required." }, { status: 400 });
  }
  if (typeof reason !== "string" || reason.trim().length === 0) {
    return NextResponse.json({ error: "reason is required." }, { status: 400 });
  }

  const outcome = recordDisposition({
    caseId: id,
    action: action as Disposition["action"],
    reason,
    requestingActorId,
  });

  if (!outcome.ok) {
    // 403: the request was well-formed but blocked by a control (SoD, or
    // case not found reported as 404 instead).
    const status = outcome.error.includes("not found") ? 404 : 403;
    return NextResponse.json({ error: outcome.error }, { status });
  }

  return NextResponse.json({ disposition: outcome.disposition, case: outcome.case });
}
