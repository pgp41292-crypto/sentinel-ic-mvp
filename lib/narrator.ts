// GenAI case narrator — FR-6. The ONLY place in the app that calls an LLM.
//
// Hard boundaries enforced here, matching the PRD's Section 5/9 control
// boundary:
//   - Read-only: this module receives an already-assembled evidence bundle
//     and returns text. It has no reference to the store's mutators, no
//     database handle, no tool/function-calling definitions given to the
//     model — there is nothing for the model to call even if it tried.
//   - Cite-or-omit: the model is instructed to attach evidence-record ids
//     to every factual claim, and to put anything it can't ground in
//     `uncertainties` instead of asserting it. `validateNarrative` below
//     then mechanically strips (does not just flag) any claim that cites
//     an id absent from the evidence bundle — the app does not trust the
//     model's citation discipline, it verifies it.
//   - Never blocks/approves: the return type is display text plus
//     metadata. Nothing downstream treats it as a decision.
//   - Full prompt + model version are returned so the caller can log them
//     to the audit trail unchanged (FR-9's requirement to log model
//     version and prompt).

import Anthropic from "@anthropic-ai/sdk";
import { Case, EvidenceRecord, CaseNarrative } from "./types";

const MODEL = process.env.ANTHROPIC_MODEL || "claude-sonnet-5";

export interface NarrationRequest {
  kase: Case;
  evidence: EvidenceRecord[]; // only the records this case actually cites
}

export interface NarrationOutcome {
  ok: boolean;
  narrative?: CaseNarrative;
  promptSent?: string;
  rawModelText?: string;
  error?: string;
}

function buildEvidenceContext(kase: Case, evidence: EvidenceRecord[]): string {
  const lines = evidence.map(
    (e) =>
      `[${e.id}] (${e.kind}, ${e.timestamp}) ${e.summary}\n  detail: ${JSON.stringify(e.detail)}`
  );
  return [
    `Case ${kase.id}: ${kase.title}`,
    `Status: ${kase.status}. Risk score: ${kase.riskScore}/100.`,
    `Rule hits: ${kase.ruleHits.map((h) => `${h.ruleName} (weight ${h.weight}, evidence ${h.evidenceId})`).join("; ") || "none"}`,
    `Anomaly score: ${kase.anomaly?.score ?? "n/a"}/100. Top features: ${
      kase.anomaly?.topFeatures.map((f) => `${f.feature}=${f.contribution}`).join(", ") ?? "n/a"
    }`,
    `Graph cluster suspicion: ${kase.graph?.clusterSuspicionScore ?? "n/a"}/100. ${
      kase.graph?.narrativeHint ?? ""
    }`,
    "",
    "Evidence records available for citation (cite ONLY these ids):",
    ...lines,
  ].join("\n");
}

const SYSTEM_PROMPT = `You are the case-narration layer of Sentinel-IC, a bank fraud-control prototype.

Your ONLY job is to explain an already-assembled case to a human fraud analyst in plain language. You do not detect fraud, you do not decide anything, and nothing you write causes any action to be taken automatically — a human always reviews and decides.

Hard rules:
1. Cite-or-omit: every factual claim about what happened must reference one or more evidence record ids from the context (e.g. "EVD-0002"). If you cannot support a claim with a cited evidence id, do not state it as fact — put it in "uncertainties" instead, phrased as an open question.
2. Never invent amounts, names, dates, or events not present in the evidence context.
3. Do not recommend a specific disposition (e.g. do not say "this should be filed as an STR" or "this account should be frozen") — describe what the evidence shows and let the human decide.
4. Set confidence to "low", "medium", or "high" based on how directly the evidence supports a control-circumvention interpretation.

Respond with ONLY a single JSON object, no markdown fences, matching exactly:
{
  "summary": string,               // 2-4 sentence plain-language overview
  "citedClaims": [ { "claim": string, "evidenceIds": string[] } ],
  "uncertainties": string[],       // open questions / things not confirmable from evidence
  "confidence": "low" | "medium" | "high"
}`;

export async function generateNarrative(req: NarrationRequest): Promise<NarrationOutcome> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return { ok: false, error: "ANTHROPIC_API_KEY is not configured." };
  }

  const evidenceContext = buildEvidenceContext(req.kase, req.evidence);
  const validEvidenceIds = new Set(req.evidence.map((e) => e.id));

  const client = new Anthropic({ apiKey });

  let rawModelText = "";
  try {
    // Deliberately: no `tools` param. This call cannot invoke anything.
    const response = await client.messages.create({
      model: MODEL,
      max_tokens: 1024,
      system: SYSTEM_PROMPT,
      messages: [{ role: "user", content: evidenceContext }],
    });
    rawModelText = response.content
      .filter((block): block is Anthropic.TextBlock => block.type === "text")
      .map((block) => block.text)
      .join("\n")
      .trim();
  } catch (err) {
    return {
      ok: false,
      error: `Model call failed: ${err instanceof Error ? err.message : String(err)}`,
      promptSent: evidenceContext,
    };
  }

  let parsed: {
    summary: string;
    citedClaims: Array<{ claim: string; evidenceIds: string[] }>;
    uncertainties: string[];
    confidence: "low" | "medium" | "high";
  };
  try {
    const jsonText = rawModelText.replace(/^```json\s*|\s*```$/g, "");
    parsed = JSON.parse(jsonText);
  } catch {
    return {
      ok: false,
      error: "Model response was not valid JSON; narrative withheld rather than shown ungrounded.",
      promptSent: evidenceContext,
      rawModelText,
    };
  }

  // Mechanical enforcement of cite-or-omit: drop any claim citing an
  // evidence id that isn't actually in this case's bundle, rather than
  // trusting the model's self-reported citations.
  const validatedClaims = (parsed.citedClaims ?? [])
    .map((c) => ({
      claim: c.claim,
      evidenceIds: (c.evidenceIds ?? []).filter((id) => validEvidenceIds.has(id)),
    }))
    .filter((c) => c.evidenceIds.length > 0);

  const droppedClaimCount = (parsed.citedClaims ?? []).length - validatedClaims.length;
  const uncertainties = [...(parsed.uncertainties ?? [])];
  if (droppedClaimCount > 0) {
    uncertainties.push(
      `${droppedClaimCount} claim(s) from the model were withheld because they cited no valid evidence record.`
    );
  }

  const narrative: CaseNarrative = {
    summary: parsed.summary,
    citedClaims: validatedClaims,
    uncertainties,
    confidence: parsed.confidence,
    modelVersion: MODEL,
    generatedAt: new Date().toISOString(),
    promptLogged: true,
  };

  return { ok: true, narrative, promptSent: evidenceContext, rawModelText };
}
