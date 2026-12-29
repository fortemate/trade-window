// Shared arcade and private scoring, with no network or data loading.
;(() => {
  'use strict'
  const size = 10
  const isPositiveInt = (x) => Number.isSafeInteger(x) && x > 0

  function judge(ms, raw) {
    if (!isPositiveInt(ms)) throw new RangeError('Expected a positive window in milliseconds')
    if (raw === Infinity) raw = ms // No input. Store a finite, JSON-safe timeout.
    if (!Number.isFinite(raw)) throw new TypeError('Invalid elapsed time')
    if (raw < 0) {
      const elapsed = Math.min(-1, Math.round(raw))
      return { status: 'early', points: 0, elapsed, margin: elapsed }
    }
    if (raw >= ms) {
      const elapsed = Math.round(raw)
      return { status: 'late', points: 0, elapsed, margin: ms - elapsed }
    }
    // Judge the raw edge first. A hit 0.2 ms before the deadline must still show a lead.
    const elapsed = Math.min(ms - 1, Math.round(raw))
    const margin = ms - elapsed
    const points = Math.max(1, Math.round((1000 * margin) / ms))
    return { status: 'hit', points, elapsed, margin }
  }

  function totals(run, through) {
    let points = 0,
      hits = 0,
      time = 0
    for (let i = 0; i < through; i++) {
      const result = run[i]
      if (result.status === 'hit') {
        points += result.points
        hits++
        time += result.elapsed
      }
    }
    return { points, hits, time }
  }

  function rank(runs, candidate, through = candidate.length) {
    if (!isPositiveInt(through) || through > size || through > candidate.length) {
      throw new RangeError('Missing or invalid candidate round')
    }
    const me = totals(candidate, through)
    let place = 1
    for (const run of runs) {
      if (run.length < through) continue // No comparable split.
      const other = totals(run, through)
      const lead = other.points - me.points || other.hits - me.hits || me.time - other.time
      if (lead > 0) place++
    }
    return place
  }

  globalThis.TradeCourse = Object.freeze({ judge, rank })
})()
