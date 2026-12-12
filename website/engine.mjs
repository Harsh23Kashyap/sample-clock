export const armNames = [
  "Released sampler",
  "Endpoint correction",
  "Analytic reference",
];
export const select = (data, n, frequency, speed, phase_id, mode) =>
  data.records.find(
    (r) =>
      r.n === Number(n) &&
      r.frequency === Number(frequency) &&
      r.speed === Number(speed) &&
      r.phase_id === Number(phase_id) &&
      r.mode === mode,
  );
export function wave(buffer, r, arm) {
  const d = new DataView(buffer);
  return Array.from({ length: r.steps }, (_, i) =>
    d.getFloat64(r.wave_offset + 8 * (arm * r.steps + i), true),
  );
}
export function position(r, arm, i) {
  const length =
    r.speed > 1 ? Math.floor(Math.fround(r.n) / Math.fround(r.speed)) : r.n;
  const idx = (r.arms[arm].offset + i) % length;
  const p = Math.fround(Math.fround(idx) * Math.fround(r.speed));
  return arm === 0
    ? Math.min((p * (r.n - 1)) / r.n, r.n - 1)
    : Math.min(p, r.n - 1);
}
export function seams(r, arm) {
  const length =
    r.speed > 1 ? Math.floor(Math.fround(r.n) / Math.fround(r.speed)) : r.n;
  const out = [];
  for (let i = 1; i < r.steps; i++)
    if ((r.arms[arm].offset + i) % length === 0) out.push(i);
  return out;
}
export function csv(buffer, r) {
  const w = [0, 1, 2].map((a) => wave(buffer, r, a));
  return (
    "sample,time_seconds,released,endpoint_corrected,analytic_reference\n" +
    w[0]
      .map((_, i) => [i, i / 30, w[0][i], w[1][i], w[2][i]].join(","))
      .join("\n") +
    "\n"
  );
}
