import { test } from 'node:test'
import assert from 'node:assert/strict'
import { makePitch, evaluateSwing } from '../src/physics.js'
import { FRONT, FPS, ZONE_HEIGHT } from '../src/aero.js'
import { playPosition } from '../src/battedFlight.js'
import { flightEnd, flightPoint, playClock, trackedBall } from '../src/flight.js'
import { base } from '../src/infield.js'
import { fielderAt, runnerAt, throwAt } from '../src/outfield.js'
import { PitchView } from '../src/scene.js'
import { initJolt } from '../src/jolt.js'
import { sweepContact } from '../src/sweep.js'

const pitch=makePitch({seed:.3})
const hit=(ms,options={},p=pitch)=>evaluateSwing(p,{time:p.duration+ms/1000,...options})
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} vs ${b}`)
const snapshot=value=>JSON.parse(JSON.stringify(value))
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)

test('a fielder set on the warning track can make a catch before the fence',()=>{
  const swing={batMph:82.5,y:-2}
  const old=hit(4,swing,makePitch({seed:.3,contactModel:5}))
  assert.equal(old.outcome,'Double')
  assert.ok(!old.outfield)
  const fly=hit(4,swing)
  assert.equal(fly.outcome,'Flyout')
  assert.equal(fly.fielding.position,'CF')
  assert.ok(fly.catchTime<old.wallTime && fly.wallTime==null)
  assert.equal(fly.outfield.reboundTime,null)
  assert.deepEqual(fly.outfield.throws,[])
  assert.equal(fly.outfield.endTime,fly.catchTime)
  assert.equal(hit(8.12).outcome,'Home run')
  assert.ok(!hit(8.12).outfield)
})

test('an outfielder meets the actual ball, then transfers it for a direct throw or relay',()=>{
  for(const r of [hit(-32,{batMph:88}),hit(-10),hit(8),hit(24)]){
    const {time}=r.fielding, {start,glove,reaction,throws,reboundTime,tagTime}=r.outfield
    assert.deepEqual(fielderAt(r,reaction),start)
    assert.deepEqual(fielderAt(r,time),glove)
    const p=playPosition(r,time)
    near(p.x/12,glove.x)
    near(p.z+FRONT,glove.z)
    assert.deepEqual(p,playPosition(r,tagTime))
    if(reboundTime!=null)assert.ok(time>=reboundTime+.3)
    if(r.roll){
      assert.equal(reboundTime,null)
      assert.equal(throws.length,1)
      assert.equal(r.outcome,'Single')
      near(r.rollTime+r.flightTime,time)
    }else{
      assert.equal(throws.length,2)
      if(r.wallTime==null)assert.ok(reboundTime>r.flightTime)
      else near(reboundTime,r.wallTime)
    }
    assert.equal(throwAt(r,time-.01),null)
    let received=time
    for(const [i,leg] of throws.entries()){
      near(leg.release-received,i?.75:.65)
      near(gap(leg.from,leg.to)/(leg.arrival-leg.release)/FPS,throws.length===1?82:74)
      assert.deepEqual(throwAt(r,received),leg.from)
      assert.deepEqual(throwAt(r,leg.arrival),leg.to)
      const mid=(leg.release+leg.arrival)/2
      const ball=trackedBall({result:r,flightTime:mid})
      near(ball.x/12,(leg.from.x+leg.to.x)/2)
      near(ball.z+FRONT,(leg.from.z+leg.to.z)/2)
      assert.ok((ball.y+ZONE_HEIGHT)/12>5)
      received=leg.arrival
    }
    near(received+.25,tagTime)
    near(trackedBall({result:r,flightTime:time}).y,p.y)
  }
})

test('the longer throw from right center makes the difference at third',()=>{
  const drive=batter=>hit(18.25,{batMph:65,batter})
  const right=drive('R'),left=drive('L')
  near(right.fielding.time,left.fielding.time)
  near(right.outfield.glove.x,-left.outfield.glove.x)
  assert.deepEqual(right.outfield.throws.map(l=>l.position),['2B','3B'])
  assert.deepEqual(left.outfield.throws.map(l=>l.position),['SS','3B'])
  assert.ok(right.outfield.tagTime>right.outfield.runnerTime)
  assert.ok(left.outfield.tagTime<left.outfield.runnerTime)
  assert.equal(right.outcome,'Triple')
  assert.equal(left.outcome,'Double')
  assert.deepEqual(runnerAt(right,right.outfield.endTime),{x:-base,z:base})
  assert.deepEqual(runnerAt(left,left.outfield.endTime),{x:0,z:base*2})
})

test('live play and replay continue from the last airborne frame to the same final tag',()=>{
  const view=Object.assign(new PitchView(),{w:1280,h:720})
  view.configure({camera:'Plate'},pitch)
  for(const r of [hit(-32,{batMph:88}),hit(-10),hit(8),hit(24)]){
    const end=flightEnd(r),finish=r.outfield.endTime
    const frame=t=>flightPoint(view,pitch,r,t)
    for(const axis of ['x','y','r'])assert.ok(Math.abs(frame(end)[axis]-frame(end+1e-7)[axis])<.1)
    for(const replay of [true,false]){
      const duration=(replay?end:Math.min(end,2.55))+(finish-end)/(replay?1:1.8)
      let prior=-1
      for(let i=0;i<120;i++){
        const elapsed=i*duration/120,clock=playClock(r,elapsed,replay)
        assert.ok(clock.time>prior && !clock.finished)
        if(replay)near(clock.time,elapsed)
        prior=clock.time
      }
      assert.deepEqual(playClock(r,duration+.001,replay),{time:finish,finished:true})
    }
  }
})

test('a saved 3D impact reproduces the carom and both legs of the throw',async()=>{
  const swing={time:pitch.duration,batter:'R',batMph:74,swept:true,x:0,y:-.375,attack:8}
  swing.impact=sweepContact(pitch,swing,await initJolt())
  const r=evaluateSwing(pitch,swing)
  assert.ok(r.outfield.reboundTime>0)
  assert.equal(r.outfield.throws.length,2)
  const replay=evaluateSwing(makePitch(snapshot(pitch)),snapshot(swing))
  assert.deepEqual(replay.outfield,r.outfield)
  for(const t of [r.outfield.reboundTime,r.fielding.time,...r.outfield.throws.map(l=>l.arrival)]){
    assert.deepEqual(trackedBall({result:r,flightTime:t}),trackedBall({result:replay,flightTime:t}))
  }
})
