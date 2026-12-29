import test from 'node:test'
import assert from 'node:assert/strict'
import { Script } from 'node:vm'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { arcade } from '../tools/arcade.mjs'
import { render, validate } from '../tools/render.mjs'
import { readGrid, gridFromText } from '../tools/matches.mjs'

// These fixtures come entirely from the invented arcade course.
function fictional() {
  const { rounds } = arcade()
  const t = Date.UTC(2099, 0, 1)
  return {
    games: rounds.map((_, i) => [i, '', 'Melon', 'Lemon', 'Fictional </script>', 1]),
    events: rounds.map(({ ms, theta, gap }, i) => [ms, theta, gap, i, 1]),
    source: rounds.map(({ ms }) => ({
      attacker: 'Melon',
      defender: 'Lemon',
      start: new Date(t).toISOString(),
      finish: new Date(t + ms).toISOString(),
    })),
  }
}

const assignment = (d) => 'const twLocalData=' + JSON.stringify(d) + ';'

test('the public course is always ten invented levels with progressively shorter windows', () => {
  const data = arcade()
  validate(data)
  assert.equal(data.mode, 'arcade')
  assert.deepEqual(
    data.rounds.map((r) => r.ms),
    [1500, 1400, 1300, 1200, 1100, 1000, 900, 800, 700, 600],
  )
  assert.equal(new Set(data.rounds.map((r) => r.sector)).size, 10)
  data.rounds[0].start = 'sentinel'
  assert.throws(() => validate(data), /public/)
  delete data.rounds[0].start
  data.rounds[0].ms = 800
  assert.throws(() => validate(data), /window/)
})

test('standalone page inlines only the public course and the local assets', async () => {
  const html = await render(arcade())
  const script = html.split('<script>')[1].split('</script>')[0]
  assert.deepEqual(JSON.parse(script.split(';\n', 1)[0].split('=')[1]), arcade())
  assert.equal(html.includes('twLocalData'), false)
  assert.equal(/<(?:script|img|audio|source)\b[^>]*\bsrc\s*=/i.test(html), false)
  assert.equal(html.includes('art/'), false)
  assert.equal(html.includes('data:image/png;base64,'), true)
  assert.equal((html.match(/data:font\/woff2;base64,/g) ?? []).length, 2)
  assert.equal(html.includes('SIL OPEN FONT LICENSE'), true)
  new Script(script)
})

test('the public build cannot accept a match file', () => {
  const result = spawnSync(process.execPath, ['tools/build.mjs', '--grid', 'ignored.js'], {
    encoding: 'utf8',
  })
  assert.equal(result.status, 1)
  assert.match(result.stderr, /accepts no data/)
})

test('the local loader rejects paths inside the repository', async () => {
  await assert.rejects(readGrid(fileURLToPath(import.meta.url)), /outside/)
})

test('match context stays inside the data literal and is never executed', async () => {
  const text = assignment(fictional())
  const parsed = gridFromText(text)
  assert.equal(parsed.mode, 'grid')
  assert.equal(parsed.rounds.length, 10)
  assert.equal('series' in parsed.rounds[0], false)
  const html = await render(parsed)
  assert.equal(html.includes('Fictional </script>'), false)
  assert.equal(html.split('</script>').length, 2)
  assert.throws(() => gridFromText(text + 'throw new Error()'), /Expected/)
})

test('reject duplicate series and conflicting timings before rendering', () => {
  const data = fictional()
  data.events[0][3] = 1
  assert.throws(() => gridFromText(assignment(data)), /Invalid event/)
  data.events[0][3] = 0
  data.events[0][0]++
  assert.throws(() => gridFromText(assignment(data)), /Invalid event/)
})
