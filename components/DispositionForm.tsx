"use client";

import { useState } from "react";
import { useCurrentUser } from "./CurrentUserContext";
import { ACTORS } from "@/lib/users";
import InfoTip from "./InfoTip";

const ACTIONS: Array<{ value: string; label: string }> = [
  { value: "note", label: "Add note" },
  { value: "escalate", label: "Escalate to Fraud Investigations Lead" },
  { value: "clear", label: "Clear — no fraud found" },
  { value: "confirm-fraud", label: "Confirm fraud" },
  { value: "hold-release", label: "Release held transaction" },
];

export default function DispositionForm({
  caseId,
  onRecorded,
}: {
  caseId: string;
  onRecorded: () => void;
}) {
  const { actorId } = useCurrentUser();
  const actor = ACTORS.find((a) => a.id === actorId);
  const [action, setAction] = useState(ACTIONS[0].value);
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch(`/api/cases/${caseId}/disposition`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, reason, requestingActorId: actorId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Request failed.");
        return;
      }
      setSuccess("Disposition recorded.");
      setReason("");
      onRecorded();
    } catch {
      setError("Request failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={submit} className="card space-y-3 p-5">
      <h2 className="flex items-center text-sm font-semibold uppercase tracking-wide text-slate-500">
        Disposition
        <InfoTip label="segregation of duties">
          <strong>Segregation of duties (SoD):</strong> a user cannot review, clear, or dispose of a
          case built from their own actions. Try submitting as the case&apos;s subject actor to see
          this enforced by the server, not just hidden in the UI.
        </InfoTip>
      </h2>
      <p className="text-xs text-slate-500">
        Acting as <strong>{actor?.name ?? actorId}</strong> ({actor?.role}). Switch persona in the
        top navigation.
      </p>

      <div>
        <label className="block text-xs font-medium text-slate-600">Action</label>
        <select
          className="mt-1 w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm"
          value={action}
          onChange={(e) => setAction(e.target.value)}
        >
          {ACTIONS.map((a) => (
            <option key={a.value} value={a.value}>
              {a.label}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-xs font-medium text-slate-600">Reason (required)</label>
        <textarea
          className="mt-1 w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm"
          rows={3}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Record why you're taking this action — this is written to the immutable audit trail."
        />
      </div>

      {error && (
        <div className="rounded-md border border-red-300 bg-red-50 p-2 text-sm text-red-800">
          {error}
        </div>
      )}
      {success && (
        <div className="rounded-md border border-emerald-300 bg-emerald-50 p-2 text-sm text-emerald-800">
          {success}
        </div>
      )}

      <button type="submit" className="btn-primary" disabled={submitting}>
        {submitting ? "Submitting…" : "Submit disposition"}
      </button>
    </form>
  );
}
