// An original level sequence. No telemetry or fitted match statistics.
const sectors = [
  'First light',
  'Blue channel',
  'Comet trail',
  'Skybridge',
  'Drift station',
  'Glass islands',
  'Afterburn',
  'Solar flare',
  'Nightfall',
  'Last orbit',
]

export function arcade() {
  const rounds = sectors.map((sector, i) => ({
    sector,
    ms: 1500 - i * 100,
    theta: Math.PI * (((i * 7) % 10) / 5 - 1),
    gap: 0.2 + ((i * 3) % 5) * 0.08,
  }))
  return { mode: 'arcade', id: 'orbit-1', rounds }
}
