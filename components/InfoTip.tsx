"use client";

import { useState } from "react";

// Small inline "what does this mean" explainer, used throughout the
// workbench so a non-technical visitor can understand terms like "override
// event," "mandate exception," or "SoD" without leaving the page.
export default function InfoTip({ label, children }: { label: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="relative inline-block">
      <button
        type="button"
        aria-label={`What is ${label}?`}
        onClick={() => setOpen((o) => !o)}
        onBlur={() => setOpen(false)}
        className="ml-1 inline-flex h-4 w-4 items-center justify-center rounded-full border border-slate-400 text-[10px] font-bold leading-none text-slate-500 hover:bg-slate-100"
      >
        ?
      </button>
      {open && (
        <span className="absolute left-1/2 top-6 z-20 w-64 -translate-x-1/2 rounded-md border border-slate-300 bg-white p-2 text-xs font-normal normal-case text-slate-700 shadow-lg">
          {children}
        </span>
      )}
    </span>
  );
}
