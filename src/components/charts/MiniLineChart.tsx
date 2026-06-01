function points(values: number[], width: number, height: number): string {
  if (values.length === 0) return "";
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  return values
    .map((value, index) => {
      const x = (index / Math.max(1, values.length - 1)) * width;
      const y = height - ((value - min) / span) * height;
      return `${x.toFixed(2)},${y.toFixed(2)}`;
    })
    .join(" ");
}

export function MiniLineChart({ values }: { values: number[] }) {
  const width = 720;
  const height = 220;
  const line = points(values, width, height);
  const area = line ? `0,${height} ${line} ${width},${height}` : "";
  return (
    <svg className="chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="equity curve">
      <polyline className="area" points={area} />
      <polyline points={line} />
    </svg>
  );
}
