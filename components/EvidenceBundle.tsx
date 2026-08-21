import InfoTip from "./InfoTip";

interface EvidenceRecord {
  id: string;
  kind: string;
  sourceId: string;
  summary: string;
  detail: Record<string, unknown>;
  timestamp: string;
}

const KIND_LABEL: Record<string, string> = {
  "override-event": "Override event",
  "mandate-exception": "Mandate exception",
  transaction: "Transaction",
  "anomaly-score": "Anomaly score",
  "graph-link": "Graph link",
};

const KIND_EXPLAINER: Record<string, string> = {
  "override-event":
    "A staff member bypassed or overrode a standard control (e.g. maker-checker) on a transaction, with a mandatory justification captured.",
  "mandate-exception":
    "What the customer instructed (e.g. 'place as FD') did not match what was actually booked — non-placement, diversion, or amount mismatch.",
  transaction: "A raw booked transaction on the account.",
  "anomaly-score":
    "A statistical comparison of this staff member's activity against a baseline, in standard deviations per feature — not a black box.",
  "graph-link":
    "A structural connection between the staff member, an account, and a beneficiary, found by traversing the linkage graph.",
};

export default function EvidenceBundle({ evidence }: { evidence: EvidenceRecord[] }) {
  return (
    <div className="space-y-3">
      {evidence.map((e) => (
        <div key={e.id} className="card p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center text-xs font-semibold uppercase tracking-wide text-slate-500">
              {KIND_LABEL[e.kind] ?? e.kind}
              <InfoTip label={e.kind}>{KIND_EXPLAINER[e.kind] ?? "Evidence record."}</InfoTip>
            </div>
            <span className="font-mono text-xs text-slate-400">{e.id}</span>
          </div>
          <p className="mt-1 text-sm text-slate-800">{e.summary}</p>
          <details className="mt-2 text-xs text-slate-500">
            <summary className="cursor-pointer select-none">Raw detail</summary>
            <pre className="mt-1 overflow-x-auto rounded bg-slate-50 p-2">
              {JSON.stringify(e.detail, null, 2)}
            </pre>
          </details>
          <p className="mt-1 text-[11px] text-slate-400">{e.timestamp}</p>
        </div>
      ))}
      {evidence.length === 0 && (
        <p className="text-sm text-slate-500">No evidence records for this case.</p>
      )}
    </div>
  );
}
