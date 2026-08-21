"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import RiskPill from "@/components/RiskPill";
import InfoTip from "@/components/InfoTip";

interface CaseSummary {
  id: string;
  title: string;
  accountName?: string;
  status: string;
  riskScore: number;
  primaryActorName?: string;
  ruleHitCount: number;
  anomalyScore?: number;
  graphScore?: number;
  hasNarrative: boolean;
}

export default function QueuePage() {
  const [cases, setCases] = useState<CaseSummary[] | null>(null);
  const [resetting, setResetting] = useState(false);

  const load = async () => {
    const res = await fetch("/api/cases");
    const data = await res.json();
    setCases(data.cases);
  };

  useEffect(() => {
    load();
  }, []);

  const handleReset = async () => {
    setResetting(true);
    await fetch("/api/seed", { method: "POST" });
    await load();
    setResetting(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Fraud analyst workbench — case queue</h1>
          <p className="mt-1 text-sm text-slate-600">
            Ranked by risk score, highest first. Cases only appear here when a monitored
            circumvention event (an override, or a mandate mismatch) actually fired — clean
            accounts never show up.
          </p>
        </div>
        <button className="btn-secondary" onClick={handleReset} disabled={resetting}>
          {resetting ? "Resetting…" : "Reset demo data"}
        </button>
      </div>

      {!cases && <p className="text-sm text-slate-500">Loading cases…</p>}

      {cases && cases.length === 0 && (
        <p className="text-sm text-slate-500">No cases in the queue. Try resetting the demo data.</p>
      )}

      {cases && cases.length > 0 && (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Case</th>
                <th className="px-4 py-3">
                  Risk
                  <InfoTip label="risk score">
                    Blend of deterministic rule weight (50%), behavioral anomaly score (25%), and
                    beneficiary graph linkage (25%). See the case detail page for the full
                    breakdown.
                  </InfoTip>
                </th>
                <th className="px-4 py-3">Subject</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Signals</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {cases.map((c) => (
                <tr key={c.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">{c.accountName ?? c.title}</div>
                    <div className="text-xs text-slate-500">{c.id}</div>
                  </td>
                  <td className="px-4 py-3">
                    <RiskPill score={c.riskScore} />
                  </td>
                  <td className="px-4 py-3 text-slate-700">{c.primaryActorName ?? "—"}</td>
                  <td className="px-4 py-3">
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium capitalize text-slate-700">
                      {c.status.replace("-", " ")}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500">
                    {c.ruleHitCount} rule hit{c.ruleHitCount === 1 ? "" : "s"} · anomaly{" "}
                    {c.anomalyScore ?? "—"} · graph {c.graphScore ?? "—"}
                    {c.hasNarrative && <span className="ml-2 text-slate-400">· narrated</span>}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link href={`/cases/${c.id}`} className="btn-secondary">
                      Open
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
