import test from 'node:test'
import assert from 'node:assert/strict'
import '../src/course.js'

const { judge, rank } = globalThis.TradeCourse

test('pre-flash taps cannot round up into hits', () => {
  assert.deepEqual(judge(1000, -0.01), { status: 'early', points: 0, elapsed: -1, margin: -1 })
  assert.equal(judge(1000, 0).points, 1000)
  assert.equal(judge(1000, 250).points, 750)
  assert.equal(judge(500, 250).points, 500)
})

test('the last fraction of a millisecond scores, the deadline does not', () => {
  assert.deepEqual(judge(500, 499.99), { status: 'hit', elapsed: 499, margin: 1, points: 2 })
  assert.equal(judge(1500, 1499.99).points, 1)
  assert.equal(judge(500, 500).status, 'late')
  assert.deepEqual(judge(500, Infinity), judge(500, 500))
  assert.throws(() => judge(0, 200), RangeError)
  assert.throws(() => judge(600, NaN), TypeError)
})

test('live rank compares only equivalent splits and shares ties', () => {
  const hit = judge(1000, 200),
    late = judge(500, 550)
  const runs = [[hit, late], [hit, hit], [hit], [late, late]]
  assert.equal(rank(runs, [hit]), 1)
  assert.equal(rank(runs, [hit, late]), 2)
  assert.equal(rank(runs, [late, late]), 3)
  assert.throws(() => rank(runs, [hit], 2), RangeError)
})

test('points, then hits, then total successful response time break ties', () => {
  const pair = [judge(1000, 500), judge(500, 250)]
  const moreTime = [judge(1000, 600), judge(500, 200)]
  const oneHit = [judge(1000, 0), judge(500, -50)]
  assert.equal(rank([pair, moreTime], oneHit), 3)
  assert.equal(rank([pair, oneHit], moreTime), 2)
  assert.equal(rank([moreTime, oneHit], pair), 1)
})
