"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import RiskPill from "@/components/RiskPill";
import EvidenceBundle from "@/components/EvidenceBundle";
import NarrativePanel from "@/components/NarrativePanel";
import DispositionForm from "@/components/DispositionForm";
import InfoTip from "@/components/InfoTip";

export default function CaseDetailPage() {
  const params = useParams<{ id: string }>();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const res = await fetch(`/api/cases/${params.id}`);
    const json = await res.json();
    setData(json);
    setLoading(false);
  }, [params.id]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <p className="text-sm text-slate-500">Loading case…</p>;
  if (!data || data.error) return <p className="text-sm text-red-600">{data?.error ?? "Case not found."}</p>;

  const { case: kase, account, mandates, evidence } = data;

  return (
    <div className="space-y-6">
      <div>
        <Link href="/queue" className="text-sm text-slate-500 hover:text-slate-800">
          ← Back to case queue
        </Link>
      </div>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{account?.name ?? kase.title}</h1>
          <p className="mt-1 text-sm text-slate-500">
            {kase.id} · {account?.owningEntity} · {account?.type}
          </p>
        </div>
        <div className="text-right">
          <RiskPill score={kase.riskScore} />
          <p className="mt-1 text-xs uppercase tracking-wide text-slate-500">{kase.status}</p>
        </div>
      </div>

      {mandates?.length > 0 && (
        <div className="card p-4 text-sm text-slate-700">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Customer mandate
            <InfoTip label="mandate">
              The customer&apos;s captured instruction for these funds (e.g. &quot;place as fixed
              deposit&quot;). FR-2 continuously matches this against what actually executed.
            </InfoTip>
          </p>
          {mandates.map((m: any) => (
            <p key={m.id} className="mt-1">
              {m.instructionText}
            </p>
          ))}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <ScoreCard
          label="Rule hits"
          value={kase.ruleHits.length}
          detail={kase.ruleHits.map((h: any) => `${h.ruleName} (+${h.weight})`).join("; ")}
          tip="Deterministic, weighted, and traceable to a specific rule in the rules engine — see README for the weight table."
        />
        <ScoreCard
          label="Anomaly score"
          value={`${kase.anomaly?.score ?? "—"}/100`}
          detail={kase.anomaly?.topFeatures
            ?.map((f: any) => `${f.feature}: ${f.detail}`)
            .join(" · ")}
          tip="Z-score comparison of this actor's behavior vs a synthetic baseline, per feature. Top contributing features are shown so the score is never a black box."
        />
        <ScoreCard
          label="Graph cluster suspicion"
          value={`${kase.graph?.clusterSuspicionScore ?? "—"}/100`}
          detail={kase.graph?.narrativeHint}
          tip="Structural linkage between the actor, accounts, and beneficiaries, found by traversing the beneficiary/entity graph up to 3 hops."
        />
      </div>

      <section>
        <h2 className="mb-2 text-lg font-semibold text-slate-900">Evidence bundle</h2>
        <EvidenceBundle evidence={evidence} />
      </section>

      <section>
        <NarrativePanel caseId={kase.id} initialNarrative={kase.narrative} />
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <DispositionForm caseId={kase.id} onRecorded={load} />
        <div className="card p-5">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
            Disposition history
          </h2>
          <ul className="mt-2 space-y-2">
            {kase.dispositions.length === 0 && (
              <li className="text-sm text-slate-500">No dispositions recorded yet.</li>
            )}
            {kase.dispositions.map((d: any) => (
              <li key={d.id} className="border-b border-slate-100 pb-2 text-sm last:border-0">
                <span className="font-medium text-slate-800">{d.action}</span> by{" "}
                <span className="text-slate-600">{d.actorName}</span>
                <p className="text-xs text-slate-500">{d.reason}</p>
                <p className="text-[11px] text-slate-400">{d.timestamp}</p>
              </li>
            ))}
          </ul>
          <Link
            href={`/audit?case=${kase.id}`}
            className="mt-3 inline-block text-sm font-medium text-slate-700 underline"
          >
            View full audit replay for this case →
          </Link>
        </div>
      </section>
    </div>
  );
}

function ScoreCard({
  label,
  value,
  detail,
  tip,
}: {
  label: string;
  value: string | number;
  detail?: string;
  tip: string;
}) {
  return (
    <div className="card p-4">
      <p className="flex items-center text-xs font-semibold uppercase tracking-wide text-slate-500">
        {label}
        <InfoTip label={label}>{tip}</InfoTip>
      </p>
      <p className="mt-1 text-2xl font-bold text-slate-900">{value}</p>
      {detail && <p className="mt-1 text-xs text-slate-500">{detail}</p>}
    </div>
  );
}
