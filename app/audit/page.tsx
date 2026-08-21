"use client";

import { useEffect, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import InfoTip from "@/components/InfoTip";

interface AuditEntry {
  id: string;
  seq: number;
  timestamp: string;
  action: string;
  actorId: string;
  actorName: string;
  caseId?: string;
  details: Record<string, unknown>;
  modelVersion?: string;
  prevHash: string;
  hash: string;
}

const ACTION_LABEL: Record<string, string> = {
  seed: "Synthetic dataset loaded",
  "rule-evaluated": "Deterministic rule evaluated",
  "anomaly-scored": "Anomaly score computed",
  "graph-scored": "Graph linkage scored",
  "case-assembled": "Case assembled & ranked",
  "narrative-generated": "AI narrative generated",
  "narrative-unavailable": "AI narrative unavailable",
  "disposition-recorded": "Analyst disposition recorded",
  "sod-violation-blocked": "Blocked: segregation-of-duties violation",
};

function AuditPageInner() {
  const searchParams = useSearchParams();
  const caseFilter = searchParams.get("case");
  const [entries, setEntries] = useState<AuditEntry[] | null>(null);
  const [verification, setVerification] = useState<{ valid: boolean; brokenAtSeq: number | null } | null>(
    null
  );

  useEffect(() => {
    fetch("/api/audit")
      .then((r) => r.json())
      .then((data) => {
        setEntries(data.entries);
        setVerification(data.verification);
      });
  }, []);

  const visible = caseFilter ? entries?.filter((e) => e.caseId === caseFilter) : entries;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Immutable audit trail</h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-600">
          Every input seen, rule applied, score computed, narrative generated, and human action
          taken is appended here — never edited, never deleted. Each entry&apos;s hash covers its
          own content plus the previous entry&apos;s hash, forming a chain: altering any past entry
          would break every hash after it.
          <InfoTip label="hash chain">
            This is what &quot;tamper-evident&quot; means in practice: the app recomputes every
            hash below on each page load and reports whether the chain still matches. It doesn&apos;t
            just claim integrity — it demonstrates it.
          </InfoTip>
        </p>
      </div>

      {caseFilter && (
        <div className="rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-700">
          Filtered to case <strong>{caseFilter}</strong>. <a href="/audit" className="underline">Clear filter</a>
        </div>
      )}

      {verification && (
        <div
          className={`rounded-md border p-3 text-sm ${
            verification.valid
              ? "border-emerald-300 bg-emerald-50 text-emerald-800"
              : "border-red-300 bg-red-50 text-red-800"
          }`}
        >
          {verification.valid
            ? "Chain integrity verified: no entry has been altered."
            : `Chain integrity BROKEN at sequence ${verification.brokenAtSeq}.`}
        </div>
      )}

      {!entries && <p className="text-sm text-slate-500">Loading audit trail…</p>}

      {visible && (
        <div className="space-y-2">
          {visible.map((e) => (
            <div key={e.id} className="card p-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium text-slate-900">
                  #{e.seq} · {ACTION_LABEL[e.action] ?? e.action}
                </span>
                <span className="text-xs text-slate-400">{e.timestamp}</span>
              </div>
              <p className="mt-1 text-xs text-slate-600">
                Actor: {e.actorName}
                {e.caseId && (
                  <>
                    {" "}
                    · Case:{" "}
                    <a href={`/cases/${e.caseId}`} className="underline">
                      {e.caseId}
                    </a>
                  </>
                )}
                {e.modelVersion && <> · Model: {e.modelVersion}</>}
              </p>
              <details className="mt-1 text-xs text-slate-500">
                <summary className="cursor-pointer select-none">Details &amp; hash</summary>
                <pre className="mt-1 overflow-x-auto rounded bg-slate-50 p-2">
                  {JSON.stringify(e.details, null, 2)}
                </pre>
                <p className="mt-1 font-mono text-[10px] text-slate-400">hash: {e.hash}</p>
                <p className="font-mono text-[10px] text-slate-400">prev: {e.prevHash}</p>
              </details>
            </div>
          ))}
          {visible.length === 0 && (
            <p className="text-sm text-slate-500">No audit entries match this filter.</p>
          )}
        </div>
      )}
    </div>
  );
}

export default function AuditPage() {
  return (
    <Suspense fallback={<p className="text-sm text-slate-500">Loading audit trail…</p>}>
      <AuditPageInner />
    </Suspense>
  );
}
