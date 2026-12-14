import test from 'node:test'
import assert from 'node:assert/strict'
import { makePitch, evaluateSwing } from '../src/physics.js'
import { Session, umpireCall } from '../src/stats.js'

function setStorage(descriptor) {
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, ...descriptor })
}

test.beforeEach(t => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const data = new Map()
  setStorage({ value: { getItem: key => data.get(key), setItem: (key, value) => data.set(key, value) } })
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original)
    else delete globalThis.localStorage
  })
})

const empty = { balls: 0, strikes: 0, outs: 0, inning: 1 }
const center = makePitch()
const outside = makePitch({ target: { x: -13, y: 0 } })
const play = (s, pitch, swing) => s.add(pitch, evaluateSwing(pitch, swing), swing)
const takeBall = s => play(s, outside)
const takeStrike = s => play(s, center)
const foul = s => play(s, center, { time: center.duration + 0.07 })
const miss = s => play(s, center, { time: center.duration + 0.15 })
const homer = s => play(s, center, { time: center.duration, y: -1 })
const groundout = s => play(s, center, { time: center.duration, y: 4 })

test('umpire calls use the scored pitch, even after the count resets or a replay loads', () => {
  const session = new Session()
  const calls = [takeBall, takeStrike, foul, foul, miss, takeStrike, takeStrike,
    takeStrike, takeBall, takeBall, takeBall, takeBall, groundout, homer]
  const expected = ['ball','strike',null,null,'strike-three','strike','strike',
    'strike-three','ball','ball','ball','ball-four',null,null]
  assert.deepEqual(calls.map(play => umpireCall(play(session))), expected)
  assert.deepEqual(new Session().records.map(umpireCall), expected)
})

test('two-strike fouls preserve the count, then a miss strikes out', () => {
  const s = new Session()
  assert.deepEqual(s.count, empty)
  assert.equal(s.totals.avg, '.000')
  const first = takeBall(s)
  assert.equal(first.swing, null)
  assert.equal(first.call, '')
  takeStrike(s)
  foul(s)
  const again = foul(s)
  assert.deepEqual(again.count, { ...empty, balls: 1, strikes: 2 })
  assert.equal(again.call, '')
  const third = miss(s)
  assert.equal(third.call, 'Strikeout')
  assert.deepEqual(third.count, { ...empty, outs: 1 })
  assert.deepEqual(first.count, { ...empty, balls: 1 })
  assert.equal(s.totals.strikeouts, 1)
  assert.equal(s.totals.atBats, 1)
  assert.equal(s.totals.contactPct, 67)
})

test('a walk clears the count and keeps the current outs without an at-bat', () => {
  const s = new Session()
  groundout(s)
  takeStrike(s)
  for (let i = 0; i < 3; i++) takeBall(s)
  const walk = takeBall(s)
  assert.equal(walk.call, 'Walk')
  assert.deepEqual(walk.count, { ...empty, outs: 1 })
  assert.equal(s.totals.atBats, 1)
  assert.equal(s.totals.walks, 1)
  assert.equal(s.totals.balls, 4)
})

test('fair contact ends the at-bat, three outs begin a new inning', () => {
  const s = new Session()
  takeBall(s)
  foul(s)
  const hr = homer(s)
  assert.deepEqual(hr.count, empty)
  assert.equal(hr.call, '')
  assert.equal(s.totals.avg, '1.000')
  groundout(s)
  miss(s)
  takeStrike(s)
  assert.equal(takeStrike(s).call, 'Strikeout')
  assert.equal(s.count.outs, 2)
  groundout(s)
  assert.deepEqual(s.count, { ...empty, inning: 2 })
  assert.deepEqual(s.totals, {
    pitches: 8, swings: 5, hits: 1, hr: 1, contact: 4, contactPct: 80,
    atBats: 4, avg: '.250', walks: 0, strikeouts: 1, balls: 1, strikes: 7,
    bestExit: hr.result.exitMph,
  })
})

test('reload restores independent snapshots in order and continues the count', () => {
  const s = new Session()
  const p = makePitch()
  const swing = { x: 0, y: 0, time: p.duration }
  const record = play(s, p, swing)
  p.target.y = 10
  swing.x = 10
  assert.equal(record.pitch.target.y, 0)
  assert.equal(record.swing.x, 0)
  assert.ok(!('position' in record.pitch))
  assert.ok(!('flight' in record.result))
  takeBall(s)
  takeStrike(s)
  takeStrike(s)
  const restored = new Session()
  assert.deepEqual(restored.records, s.records)
  assert.deepEqual(restored.totals, s.totals)
  assert.deepEqual(restored.count, s.count)
  assert.equal(takeStrike(restored).call, 'Strikeout')
})

test('reset archives nonempty sessions newest first across reloads', () => {
  const s = new Session()
  s.reset()
  assert.equal(s.history.length, 0)
  homer(s)
  s.reset()
  groundout(s)
  miss(s)
  s.reset()
  const latest = new Session()
  assert.deepEqual(latest.count, empty)
  assert.equal(latest.records.length, 0)
  assert.equal(latest.totals.pitches, 0)
  assert.deepEqual(latest.history.map(h => h.totals.pitches), [2, 1])
  assert.equal(latest.history[1].totals.hr, 1)
  const date = latest.history[0].date
  assert.equal(date, new Date(date).toISOString())
})

test('blocked storage, corrupted saves, and quota errors allow in-memory play', () => {
  for (const descriptor of [
    { get() { throw new Error('blocked') } },
    { value: { getItem: () => '{', setItem() { throw new Error('full') } } },
  ]) {
    setStorage(descriptor)
    const s = new Session()
    takeStrike(s)
    assert.equal(s.count.strikes, 1)
    s.reset()
    assert.equal(s.history[0].totals.pitches, 1)
  }
})
