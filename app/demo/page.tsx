"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import InfoTip from "@/components/InfoTip";

const FRAUD_CASE_ID = "CASE-ACC-9001";

export default function DemoWalkthroughPage() {
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    fetch(`/api/cases/${FRAUD_CASE_ID}`)
      .then((r) => r.json())
      .then(setData);
  }, []);

  const kase = data?.case;
  const evidence: any[] = data?.evidence ?? [];
  const overrideEv = evidence.find((e) => e.kind === "override-event");
  const exceptionEv = evidence.find((e) => e.kind === "mandate-exception");
  const graphEv = evidence.find((e) => e.kind === "graph-link");
  const anomalyEv = evidence.find((e) => e.kind === "anomaly-score");

  return (
    <div className="space-y-10">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Watch a fraud get caught, step by step</h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-600">
          This walks through the seeded scenario modeled on the PRD&apos;s reference incident, using
          the actual numbers Sentinel-IC computed for it — nothing below is staged separately from
          what the live system produced.
        </p>
      </div>

      <Step n={1} title="A government customer's funds arrive, mandated as a fixed deposit">
        <p>
          The Haryana State Treasury sends ₹58,00,00,000 to its custodial account with a clear
          instruction on file: place it as a fixed deposit, 366-day tenor. This instruction is the{" "}
          <strong>mandate</strong> — captured before the money even arrives.
          <InfoTip label="mandate">
            The mandate is the customer&apos;s recorded instruction. FR-2 continuously checks
            execution against it, instead of waiting for a periodic reconciliation.
          </InfoTip>
        </p>
      </Step>

      <Step n={2} title="An insider bypasses maker-checker">
        <p>
          Instead of the funds going to FD, an operations employee — <strong>Ravi Menon</strong> —
          completes both the maker and checker steps of an outbound transfer himself, something the
          control is specifically designed to prevent for transfers of this size.
        </p>
        {overrideEv && (
          <EvidenceQuote label="Override event captured" text={overrideEv.summary} id={overrideEv.id} />
        )}
        <p className="mt-2 text-sm text-slate-600">
          His justification — &quot;urgent same-day processing per branch manager verbal
          instruction&quot; — is captured (FR-1 requires this), but it&apos;s unverifiable on its
          face. The rules engine flags that as a weak-justification signal, not a human judgment
          call.
        </p>
      </Step>

      <Step n={3} title="Funds are routed to a linked beneficiary instead of an FD">
        <p>
          The ₹58,00,00,000 goes out to &quot;Metro Infra Holdings Pvt Ltd&quot; — no FD is ever
          booked against the mandate.
        </p>
        {exceptionEv && (
          <EvidenceQuote label="Mandate exception raised" text={exceptionEv.summary} id={exceptionEv.id} />
        )}
      </Step>

      <Step n={4} title="Three independent signals fire at once">
        <div className="grid gap-3 sm:grid-cols-3">
          <MiniFact label="Mandate exception" value="diversion" tip="FR-2: deterministic, exact-amount match to the diverting transfer." />
          <MiniFact
            label="Anomaly score"
            value={anomalyEv ? `${(anomalyEv.detail as any).score}/100` : "—"}
            tip="FR-3: Ravi Menon's override frequency and unreviewed-override count vs baseline."
          />
          <MiniFact
            label="Graph cluster"
            value={graphEv ? `${(graphEv.detail as any).clusterSuspicionScore}/100` : "—"}
            tip="FR-4: Ravi Menon → Metro Infra Holdings → Northline Traders → back to Ravi Menon."
          />
        </div>
        <p className="mt-2 text-sm text-slate-600">
          None of these three modules knows about the others. They independently flag the same
          account for different, structurally distinct reasons — which is why the combined case
          ranks where it does.
        </p>
      </Step>

      <Step n={5} title="The case is assembled and ranked to the top of the queue">
        <p>
          Sentinel-IC combines the rule hits, anomaly score, and graph score into one case with risk
          score <strong>{kase ? `${kase.riskScore}/100` : "…"}</strong>.
        </p>
        <Link href={`/cases/${FRAUD_CASE_ID}`} className="btn-secondary mt-2 inline-block">
          Open this case in the workbench →
        </Link>
      </Step>

      <Step n={6} title="The AI narrates it — with citations, not conclusions">
        <p>
          On the case page, click &quot;Generate narrative.&quot; The model reads only the evidence
          bundle above (nothing else) and produces plain-language text where every factual claim
          cites an evidence record id. It cannot change the risk score, the status, or anything
          else — it only explains.
        </p>
      </Step>

      <Step n={7} title="An analyst decides — and segregation of duties is enforced">
        <p>
          On the case page, try switching the &quot;Viewing as&quot; picker (top navigation) to{" "}
          <strong>Ravi Menon</strong> and attempting to clear the case. The server rejects it: he is
          the subject of the case, so he cannot dispose of it, no matter what the UI sends. Switch
          back to Priya Sharma (Fraud Analyst) or Anjali Rao (Investigations Lead) to record a real
          disposition.
        </p>
      </Step>

      <Step n={8} title="Every step is permanently, verifiably logged">
        <p>
          The audit trail records the seed, every rule evaluated, every score computed, the
          narrative (with model version and prompt), every disposition attempt — including the
          blocked one — in a hash-chained, append-only log.
        </p>
        <Link href={`/audit?case=${FRAUD_CASE_ID}`} className="btn-secondary mt-2 inline-block">
          View the full audit replay for this case →
        </Link>
      </Step>

      <div className="card border-slate-300 bg-slate-50 p-5 text-sm text-slate-700">
        For comparison, the queue also has two benign/lower-severity cases (a well-justified,
        independently-reviewed authorization override, and an after-hours access event with no
        mandate impact) so you can see the ranking actually discriminate, not just flag everything.{" "}
        <Link href="/queue" className="font-medium underline">
          See the full ranked queue →
        </Link>
      </div>
    </div>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="flex gap-4">
      <div className="flex h-8 w-8 flex-none items-center justify-center rounded-full bg-slate-900 text-sm font-bold text-white">
        {n}
      </div>
      <div className="space-y-2">
        <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
        <div className="text-sm text-slate-700">{children}</div>
      </div>
    </section>
  );
}

function EvidenceQuote({ label, text, id }: { label: string; text: string; id: string }) {
  return (
    <div className="mt-2 rounded-md border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1">{text}</p>
      <p className="mt-1 font-mono text-[11px] text-slate-400">{id}</p>
    </div>
  );
}

function MiniFact({ label, value, tip }: { label: string; value: string; tip: string }) {
  return (
    <div className="card p-3">
      <p className="flex items-center text-xs font-semibold uppercase tracking-wide text-slate-500">
        {label}
        <InfoTip label={label}>{tip}</InfoTip>
      </p>
      <p className="mt-1 text-lg font-bold text-slate-900">{value}</p>
    </div>
  );
}
