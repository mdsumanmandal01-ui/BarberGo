export interface BarSegment {
  label: string;
  value: number;
  color: string;
}

export function MetricBar({ segments }: { segments: BarSegment[] }) {
  const total = segments.reduce((sum, s) => sum + s.value, 0);

  return (
    <div className="stack" style={{ gap: 10 }}>
      <div
        style={{
          height: 12,
          borderRadius: 6,
          background: 'var(--bg-muted)',
          overflow: 'hidden',
          display: 'flex',
        }}
      >
        {total === 0 ? null : (
          segments.map((seg) => (
            <div
              key={seg.label}
              title={`${seg.label}: ${seg.value}`}
              style={{
                width: `${(seg.value / total) * 100}%`,
                background: seg.color,
              }}
            />
          ))
        )}
      </div>
      <div className="row" style={{ gap: 16 }}>
        {segments.map((seg) => (
          <div key={seg.label} className="row" style={{ gap: 6, fontSize: 12.5 }}>
            <span
              style={{
                width: 10,
                height: 10,
                borderRadius: 2,
                background: seg.color,
                display: 'inline-block',
              }}
            />
            <span style={{ color: 'var(--text-secondary)' }}>{seg.label}:</span>
            <strong>{seg.value}</strong>
          </div>
        ))}
      </div>
    </div>
  );
}
