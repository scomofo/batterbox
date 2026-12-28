import { test } from 'node:test'
import assert from 'node:assert/strict'
import { makePitch, evaluateSwing } from '../src/physics.js'
import { flightEnd, flightPoint, grounder, trackedBall } from '../src/flight.js'
import { PitchView } from '../src/scene.js'
import { runnerTime, fieldingLabel } from '../src/infield.js'
import { initJolt } from '../src/jolt.js'
import { sweepContact } from '../src/sweep.js'
import { trajectory } from '../src/trajectory.js'
import { FRONT, R } from '../src/aero.js'

const pitch = makePitch({seed:.42})
const hit = (ms, options={}, p=pitch) => evaluateSwing(p, {time:p.duration+ms/1000, ...options})
const view = Object.assign(new PitchView(),{w:1280,h:720})
view.configure({camera:'Plate'},pitch)
const near = (a,b) => assert.ok(Math.abs(a-b)<1e-6, a+' vs '+b)
const snapshot = x => JSON.parse(JSON.stringify(x))

test('the pitcher can catch a rising liner, but a drive above the glove gets through', () => {
  const low = hit(0,{y:1.1})
  assert.equal(low.outcome,'Lineout')
  assert.equal(low.battedType,'Line drive')
  assert.equal(low.fielding.position,'P')
  assert.equal(low.distance,129)
  assert.ok(!grounder(low) && !low.roll)
  assert.equal(flightEnd(low),low.fielding.time)
  assert.ok(low.flight(low.catchTime-.01).y < low.fieldPoint.y)
  assert.ok(low.fielding.distance>50 && low.fielding.distance<52)
  const high = hit(0,{y:.75})
  assert.ok(high.flight(.35).y>8*12-30)
  assert.equal(high.outcome,'Single')
  assert.equal(high.fielding.position,'CF')
  assert.ok(high.fielding.time>high.flightTime && high.infieldEnd==null)
})

test('mirrored low liners end at the intercept, preserving carry beyond the glove', () => {
  for(const batter of ['L','R']){
    const r = hit(-15,{batter})
    assert.equal(r.fielding.position,batter==='R'?'SS':'2B')
    assert.equal(r.distance,132)
    assert.equal(r.outcome,'Lineout')
    assert.ok(r.catchTime<r.flightTime && r.fielding.distance<r.distance)
    assert.deepEqual(r.fieldPoint,r.flight(r.catchTime))
    const atGlove = flightPoint(view,pitch,r,flightEnd(r))
    near(atGlove.d,r.fielding.distance)
    assert.deepEqual(atGlove,flightPoint(view,pitch,r,r.flightTime))
    assert.match(trajectory(pitch,r),/Projected carry 132 ft/)
  }
})

test('a fair touch before third can save a roller that would have crossed the chalk', () => {
  const r = hit(-61)
  assert.equal(r.outcome,'Groundout')
  assert.equal(r.fielding.position,'3B')
  const margin = p => (p.z+FRONT-Math.abs(p.x)/12)/Math.SQRT2
  assert.deepEqual(r.fieldPoint,r.roll(r.rollTime))
  assert.ok(margin(r.fieldPoint)>=-R)
  assert.ok(margin(r.roll(3.1)) < -R)
  const foul = hit(-62)
  assert.equal(foul.outcome,'Foul ball')
  assert.ok(!foul.fielding)
  near((foul.fieldPoint.z+FRONT+Math.abs(foul.fieldPoint.x/12))/Math.SQRT2,90)
})

test('a pickup still needs to beat the runner at first and a gap single continues into left field', () => {
  const slow = hit(-59,{batMph:45})
  assert.equal(slow.outcome,'Single')
  assert.equal(slow.fielding.position,'3B')
  assert.ok(slow.fielding.firstTime>runnerTime)
  assert.match(fieldingLabel(slow),/Safe by/)
  const hard = hit(-59)
  assert.equal(hard.outcome,'Groundout')
  assert.ok(hard.fielding.firstTime<runnerTime)
  assert.match(fieldingLabel(hard),/Out by/)
  const gap = hit(-32,{batMph:88})
  assert.equal(gap.outcome,'Single')
  assert.equal(gap.fielding.position,'LF')
  assert.equal(gap.infieldEnd,undefined)
  assert.ok(gap.fielding.distance>165)
  const old = hit(-32,{batMph:88},makePitch({contactModel:5}))
  assert.ok(!old.fielding && !old.outfield)
  const last = old.roll(old.rollTime)
  near(Math.hypot(last.x/12,last.z+FRONT),165)
})

test('players follow the rolling ball, then hold on the pickup', () => {
  const result = hit(-60)
  const game = {pitch,result,flightTime:result.flightTime}
  for(const dt of [0,.15,.46,1,2,3]){
    const t = result.flightTime + dt
    const track = trackedBall({...game,t:pitch.duration+t})
    const ball = flightPoint(view,pitch,result,t)
    near(track.x/12,ball.across)
    near(track.z+FRONT,ball.forward)
    near((track.y+30)/12,ball.high)
  }
})

test('3D ground balls keep their pickup and throw when rebuilt from the saved impact', async () => {
  const cast = await initJolt()
  for(const batter of ['L','R']){
    const p = makePitch({batter,hand:batter,seed:.1})
    const swing = {time:p.duration,batter,batMph:74,swept:true,x:0,y:.5,attack:8}
    swing.impact = sweepContact(p,swing,cast)
    const r = evaluateSwing(p,swing)
    assert.equal(r.fielding.position,batter==='R'?'SS':'2B')
    assert.equal(r.outcome,'Groundout')
    near(r.flightTime+r.rollTime,r.fielding.time)
    const glove = flightPoint(view,p,r,r.fielding.time)
    near(glove.d,r.fielding.distance)
    assert.deepEqual(glove,flightPoint(view,p,r,r.fielding.time+.5))
    const replay = evaluateSwing(makePitch(snapshot(p)),snapshot(swing))
    assert.deepEqual(snapshot(r),snapshot(replay))
    assert.deepEqual(replay.roll(replay.rollTime),r.roll(r.rollTime))
  }
})

test('saved model 4 plays keep the original scoring, timings and roll lengths', () => {
  const old = makePitch({...snapshot(pitch),contactModel:4})
  for(const ms of [-15,-60,-61]){
    const r = hit(ms,{},old)
    assert.equal(r.outcome,ms===-61?'Foul ball':'Groundout')
    assert.ok(!r.fielding && !r.catchTime)
    assert.equal(r.infieldEnd,undefined)
    if(ms!==-61)assert.equal(r.rollTime,.46)
    const fresh = hit(ms)
    near(r.flightTime,fresh.flightTime)
    assert.deepEqual(r.flight(r.flightTime),fresh.flight(fresh.flightTime))
    assert.ok(r.outcome!==fresh.outcome || r.rollTime!==fresh.rollTime)
  }
})

test('the pitch review keeps wide takes and misses inside the strike zone plot', () => {
  for(const x of [-51.64,0,51.64]){
    const p = makePitch({target:{x,y:1}})
    for(const swing of [null,{time:p.duration+.2}]){
      const chart = trajectory(p,evaluateSwing(p,swing))
      const dot = chart.split('translate(426 82)')[1].match(/<circle cx="([^"]+)" cy="([^"]+)" r="8"/)
      assert.equal(Number(dot[1]),Math.sign(x)*62)
      assert.ok(!/Infinity|NaN/.test(chart))
    }
  }
})
