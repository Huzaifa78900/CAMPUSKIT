export function CardGridSkeleton({ count = 6 }) {
  return (
    <div className="ck-grid-3">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="ck-card" style={{ padding: 16 }}>
          <div className="ck-skeleton" style={{ aspectRatio: '4 / 3', marginBottom: 14 }} />
          <div className="ck-skeleton" style={{ height: 14, width: '45%', marginBottom: 10 }} />
          <div className="ck-skeleton" style={{ height: 20, width: '85%', marginBottom: 10 }} />
          <div className="ck-skeleton" style={{ height: 14, width: '65%' }} />
        </div>
      ))}
    </div>
  );
}

export function TableSkeleton({ rows = 5 }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {Array.from({ length: rows }).map((_, idx) => (
        <div key={idx} className="ck-skeleton" style={{ height: 42, width: '100%' }} />
      ))}
    </div>
  );
}
