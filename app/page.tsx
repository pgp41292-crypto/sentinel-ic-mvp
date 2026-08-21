import Link from "next/link";

export default function HomePage() {
  return (
    <div className="space-y-16">
      <section className="space-y-5">
        <p className="text-sm font-semibold uppercase tracking-wide text-slate-500">
          Fraud Risk / Financial Crime Unit — MVP prototype
        </p>
        <h1 className="max-w-3xl text-4xl font-bold tracking-tight text-slate-900">
          Catch the override, not just the aftermath.
        </h1>
        <p className="max-w-2xl text-lg text-slate-600">
          Sentinel-IC watches the moments where a bank employee bypasses or overrides an internal
          control — a maker-checker approval skipped, a customer&apos;s instruction not followed —
          and turns each one into a monitored, justified, independently reviewed, and permanently
          logged event. It does not wait for the customer to complain.
        </p>
        <div className="flex flex-wrap gap-3 pt-2">
          <Link href="/demo" className="btn-primary">
            Run the guided demo →
          </Link>
          <Link href="/queue" className="btn-secondary">
            Jump to the case queue
          </Link>
        </div>
      </section>

      <section className="card space-y-4 p-6">
        <h2 className="text-xl font-semibold text-slate-900">The real problem this solves</h2>
        <p className="text-slate-700">
          In February 2026, a government customer&apos;s funds at a Chandigarh branch were supposed
          to be placed as a fixed deposit. Instead, an employee bypassed the maker-checker control
          and diverted the money to a linked account. The bank did not find out from its own
          systems — it found out when the customer asked to close the account. By then roughly
          <strong> ₹556–590 crore</strong> had to be made good, alongside regulatory action and loss of
          the government&apos;s banking mandate.
        </p>
        <p className="text-slate-700">
          The control that was bypassed — maker-checker — already existed. What was missing was
          surveillance <em>of the override itself</em>: nobody was watching the exception path, so
          nothing forced a justification, an independent review, or a reconciliation check before
          the money was gone.
        </p>
      </section>

      <section className="grid gap-6 md:grid-cols-3">
        <div className="card p-5">
          <h3 className="font-semibold text-slate-900">1. Capture every override</h3>
          <p className="mt-2 text-sm text-slate-600">
            Maker-checker bypasses, authorization overrides, and after-hours privileged access are
            treated as first-class monitored events, each requiring a captured justification.
          </p>
        </div>
        <div className="card p-5">
          <h3 className="font-semibold text-slate-900">2. Match instruction to execution</h3>
          <p className="mt-2 text-sm text-slate-600">
            For institutional accounts, what the customer asked for (&quot;place as FD&quot;) is
            checked continuously against what actually happened — not on a periodic reconciliation
            cycle.
          </p>
        </div>
        <div className="card p-5">
          <h3 className="font-semibold text-slate-900">3. Rank, explain, review</h3>
          <p className="mt-2 text-sm text-slate-600">
            Rule hits, a behavioral anomaly score, and beneficiary network links combine into a
            ranked case. An AI narrator explains it in plain language — citing evidence, never
            deciding.
          </p>
        </div>
      </section>

      <section className="card space-y-4 border-slate-300 bg-slate-50 p-6">
        <h2 className="text-xl font-semibold text-slate-900">The design boundary, plainly stated</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <p className="font-semibold text-emerald-800">What decides and holds:</p>
            <p className="mt-1 text-sm text-slate-700">
              Deterministic rules (mandate matching, override capture), traditional statistical
              anomaly scoring, and graph linkage. Every number these produce is reproducible and
              traceable to a line of code.
            </p>
          </div>
          <div>
            <p className="font-semibold text-slate-800">What only narrates:</p>
            <p className="mt-1 text-sm text-slate-700">
              One GenAI call, made after a case is fully assembled. It explains what the evidence
              shows and cites the record for every claim it makes — or leaves the claim out. It has
              no ability to approve, block, or move anything, and the app works fully without it.
            </p>
          </div>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-slate-900">How to use this demo</h2>
        <ol className="list-decimal space-y-2 pl-5 text-slate-700">
          <li>
            Open <Link href="/demo" className="font-medium text-slate-900 underline">Run the demo</Link>{" "}
            for a step-by-step walkthrough of one synthetic fraud being caught, from the override to
            the ranked case to the analyst&apos;s decision.
          </li>
          <li>
            Or go straight to the{" "}
            <Link href="/queue" className="font-medium text-slate-900 underline">case queue</Link> to
            see the ranked cases as a fraud analyst would, including the benign noise cases the
            system correctly ranks lower.
          </li>
          <li>
            Check the <Link href="/audit" className="font-medium text-slate-900 underline">audit
            trail</Link> to see every input, rule, score, narrative, and human decision logged in an
            append-only, hash-chained record — and verify it hasn&apos;t been tampered with.
          </li>
        </ol>
      </section>
    </div>
  );
}
