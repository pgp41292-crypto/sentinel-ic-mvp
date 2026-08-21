// Traditional ML anomaly scoring — FR-3.
//
// This is deliberately a simple, fully explainable z-score heuristic rather
// than a black-box model: the PRD requires "top-feature attribution ...
// for every score (no black-box alerts)" and reproducibility on replay. A
// production system would likely use an isolation forest over a much wider
// feature set; the z-score approach here is the same idea in miniature —
// compare an actor's observed behavior to a baseline, in standard
// deviations, per feature — and is easy to audit line by line.

import { AnomalyScoreResult, OverrideEvent, TransactionEvent } from "./types";

interface Baseline {
  mean: number;
  stddev: number;
}

// Synthetic population baselines for institutional-banking ops staff.
// In production these would be learned from historical activity; here
// they're fixed constants so scoring is reproducible, per NFR.
const BASELINES: Record<string, Baseline> = {
  overrideCount: { mean: 0.4, stddev: 0.5 },
  afterHoursOverrideCount: { mean: 0.1, stddev: 0.3 },
  singleTxnAmount: { mean: 8_000_000, stddev: 6_000_000 },
  unreviewedOverrideCount: { mean: 0.2, stddev: 0.4 },
};

function zScore(observed: number, baseline: Baseline): number {
  if (baseline.stddev === 0) return 0;
  return (observed - baseline.mean) / baseline.stddev;
}

// Maps a z-score to a 0-100 contribution. Centered at 50 so a
// perfectly-average actor scores 50; clamps at the edges so one wild
// feature can't single-handedly blow past 100.
function zToContribution(z: number, featureWeight: number): number {
  const scaled = 50 + z * 15;
  const clamped = Math.max(0, Math.min(100, scaled));
  return clamped * featureWeight;
}

const FEATURE_WEIGHTS = {
  overrideCount: 0.3,
  afterHoursOverrideCount: 0.25,
  singleTxnAmount: 0.25,
  unreviewedOverrideCount: 0.2,
};

export function scoreActorAnomaly(
  actorId: string,
  actorOverrides: OverrideEvent[],
  actorTransactions: TransactionEvent[]
): AnomalyScoreResult {
  const observed = {
    overrideCount: actorOverrides.length,
    afterHoursOverrideCount: actorOverrides.filter(
      (o) => o.type === "after-hours-privileged-access"
    ).length,
    singleTxnAmount: actorTransactions.reduce(
      (max, t) => Math.max(max, t.amount),
      0
    ),
    unreviewedOverrideCount: actorOverrides.filter((o) => !o.independentlyReviewed)
      .length,
  };

  const baseline = {
    overrideCount: BASELINES.overrideCount.mean,
    afterHoursOverrideCount: BASELINES.afterHoursOverrideCount.mean,
    singleTxnAmount: BASELINES.singleTxnAmount.mean,
    unreviewedOverrideCount: BASELINES.unreviewedOverrideCount.mean,
  };

  const contributions: Array<{
    feature: keyof typeof observed;
    z: number;
    contribution: number;
    detail: string;
  }> = (Object.keys(observed) as Array<keyof typeof observed>).map((feature) => {
    const z = zScore(observed[feature], BASELINES[feature]);
    const contribution = zToContribution(z, FEATURE_WEIGHTS[feature]);
    return {
      feature,
      z,
      contribution,
      detail: `observed ${observed[feature]} vs baseline mean ${BASELINES[feature].mean} (z=${z.toFixed(
        2
      )})`,
    };
  });

  const totalWeight = Object.values(FEATURE_WEIGHTS).reduce((a, b) => a + b, 0);
  const score = Math.round(
    contributions.reduce((sum, c) => sum + c.contribution, 0) / totalWeight
  );

  const topFeatures = [...contributions]
    .sort((a, b) => b.contribution - a.contribution)
    .slice(0, 3)
    .map((c) => ({
      feature: c.feature,
      contribution: Math.round(c.contribution),
      detail: c.detail,
    }));

  return {
    actorId,
    score: Math.max(0, Math.min(100, score)),
    topFeatures,
    baseline,
    observed,
  };
}
