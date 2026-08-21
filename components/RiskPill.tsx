export default function RiskPill({ score }: { score: number }) {
  const level = score >= 70 ? "high" : score >= 40 ? "medium" : "low";
  const cls = level === "high" ? "risk-high" : level === "medium" ? "risk-medium" : "risk-low";
  return (
    <span className={`risk-pill ${cls}`}>
      {score}/100 · {level}
    </span>
  );
}
