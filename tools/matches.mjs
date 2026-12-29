import { readFile, realpath } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'

const project = fileURLToPath(new URL('../', import.meta.url))

export async function readGrid(input) {
  const file = await realpath(input)
  const rel = path.relative(await realpath(project), file)
  if (!rel.startsWith('..' + path.sep))
    throw new Error('A match file must live outside this repository')
  return gridFromText(await readFile(file, 'utf8'))
}

// Parse a data assignment as JSON. Never evaluate code from the input file.
export function gridFromText(source) {
  const match = source.match(
    /^(?:\s*\/\/[^\n]*\n)*\s*const\s+twLocalData\s*=\s*(\{[\s\S]*\})\s*;?\s*$/,
  )
  if (!match) throw new Error('Expected the local course produced by prepare_grid.py')
  const d = JSON.parse(match[1])
  if (d.mode !== undefined && d.mode !== 'grid') throw new Error('Wrong course type')
  for (const name of ['games', 'events', 'source']) {
    if (!Array.isArray(d[name]) || d[name].length !== 10)
      throw new Error('Expected ten verified match events')
  }
  const seen = new Set()
  const rounds = d.events.map((row, i) => {
    const [ms, theta, gap, index, round] = row
    const [series, , team1, team2, map, mapNo] = d.games[index] ?? []
    const { attacker, defender, start, finish } = d.source[i]
    if (
      !Number.isSafeInteger(series) ||
      seen.has(series) ||
      !Number.isInteger(index) ||
      ![round, mapNo].every((x) => Number.isSafeInteger(x) && x > 0) ||
      ![team1, team2, map, start, finish].every(
        (t) => typeof t === 'string' && t.trim().length && t.length < 160,
      ) ||
      ![team1, team2].includes(attacker) ||
      ![team1, team2].includes(defender) ||
      attacker === defender ||
      !start.endsWith('Z') ||
      !finish.endsWith('Z') ||
      Date.parse(finish) - Date.parse(start) !== ms
    )
      throw new Error('Invalid event in round ' + (i + 1))
    seen.add(series)
    return { ms, theta, gap, team1, team2, map, mapNo, round, attacker, defender, start, finish }
  })
  const id = createHash('sha256').update(JSON.stringify(rounds)).digest('hex').slice(0, 20)
  return { mode: 'grid', id, rounds }
}
