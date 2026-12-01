export default function DashboardCard({ label, value, subtext = '', accent = 'var(--ck-teal)' }) {
  return (
    <div className="ck-kpi-card">
      <span className="ck-kpi-label">{label}</span>
      <span className="ck-kpi-value">{value}</span>
      {subtext && (
        <span className="ck-kpi-sub" style={{ color: accent }}>
          {subtext}
        </span>
      )}
    </div>
  );
}
