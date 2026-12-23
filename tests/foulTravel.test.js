import { test } from 'node:test'
import assert from 'node:assert/strict'
import { evaluateSwing, makePitch, PITCHES } from '../src/physics.js'
import { flightPoint, flightEnd, foulReplaySeconds } from '../src/flight.js'

const pitch=makePitch({seed:.3})
const view={w:1280,h:720,scale:7.416,center:{x:640,y:447.84},behind:true}
const hit=(p,ms,batter='R')=>evaluateSwing(p,{...p.target,time:p.duration+ms/1000,batter})
const close=(x,y,tolerance=1e-6)=>assert.ok(Math.abs(x-y)<tolerance,x+' vs '+y)

test('a grazing swing can deflect to the side and behind home without crossing back into fair territory',()=>{
  for(const batter of ['R','L']){
    const sign=batter==='R'?1:-1
    for(const ms of [61,65,70,75,79,82,86,88]){
      const r=hit(pitch,ms,batter)
      assert.ok(r.contact&&r.strike&&!r.fair&&!r.hit)
      assert.equal(r.bases,0)
      assert.ok(r.sprayAngle*sign>45)
      if(ms===79)assert.ok(Math.abs(Math.abs(r.sprayAngle)-90)<5)
      if(ms>=82)assert.ok(r.flight(r.flightTime).z<0)
      const p=r.flight(1/120)
      const speed=Math.hypot(p.x/12,p.z,p.y/12)*120/1.46666667
      close(speed,r.exitMph,.3)
      // Even the first 1/120 s of the flight includes sidespin.
      close(Math.atan2(p.x/12,p.z)*180/Math.PI,r.sprayAngle,.02)
    }
  }
})

test('back fouls grow toward both cameras, pass the lens once and never reappear',()=>{
  for(const behind of [true,false]){
    const camera={...view,behind}
    const r=hit(pitch,86)
    const track=t=>flightPoint(camera,pitch,r,t)
    const start=track(0)
    assert.ok(!start.behindCamera)
    close(start.x,view.center.x)
    close(start.y,view.center.y)
    let previous=start,passed=false
    for(let i=1;i<=120;i++){
      const p=track(r.flightTime*i/120)
      assert.ok([p.x,p.y,p.r,p.ground].every(Number.isFinite))
      if(p.behindCamera)passed=true
      else {
        assert.ok(!passed)
        assert.ok(p.r>previous.r&&p.x>previous.x)
      }
      previous=p
    }
    assert.ok(passed)
  }
})

test('saved model 3 chops skip and preserve their original line and carry',()=>{
  const pitch=makePitch({seed:.3,contactModel:3})
  for(const batter of ['L','R']){
    for(const ms of [-60,-65]){
      const r=hit(pitch,ms,batter)
      const end=flightEnd(r)
      const point=t=>flightPoint(view,pitch,r,end+t)
      const bounce=point(0),land=point(.46)
      close(bounce.y+bounce.r,bounce.ground)
      assert.equal(Math.round(bounce.d),r.distance)
      assert.ok(land.d>bounce.d+10)
      assert.ok(point(.16).high>.4)
      close(land.y+land.r,land.ground)
      for(const t of [.18,.25,.35,.46]){
        const p=point(t)
        const chalk=405.5+.596*Math.min(p.x,1280-p.x)
        if(ms===-60)close(p.ground,chalk,2)
        else assert.ok(p.ground>chalk+19)
      }
    }
  }
})

test('old near-vertical fouls keep their original carry but visibly climb over home plate',()=>{
  const old=makePitch({contactModel:2})
  const r=hit(old,88)
  assert.equal(r.sprayAngle,66)
  assert.equal(r.launchAngle,87)
  assert.equal(r.distance,4)
  const point=t=>flightPoint(view,old,r,t)
  assert.ok(point(.1).y<point(0).y-35)
  assert.ok(point(1).y<point(0).y-200)
  const saved=JSON.parse(JSON.stringify(old))
  assert.deepEqual(hit(makePitch(saved),88).flight(1),r.flight(1))
})

test('model 3 preserves model 2 fair outcomes, the foul boundary and replay across all pitch types',()=>{
  for(const {id} of PITCHES){
    const p=makePitch({id,seed:.7,contactModel:3})
    const previous=makePitch({...p,contactModel:2})
    const saved=makePitch(JSON.parse(JSON.stringify(p)))
    for(const ms of [-85,-65,-48,-24,0,15,42,64,77,85]){
      const r=hit(p,ms),prior=hit(previous,ms)
      assert.equal(r.outcome,prior.outcome)
      if(!r.contact)continue
      const replay=hit(saved,ms)
      assert.deepEqual(r.flight(r.flightTime/2),replay.flight(r.flightTime/2))
      if(r.fair)assert.deepEqual(r.flight(r.flightTime),prior.flight(prior.flightTime))
    }
  }
})

test('quarter-speed foul replay transitions smoothly back to real time',()=>{
  close(foulReplaySeconds(.6),.15)
  close(foulReplaySeconds(2)-foulReplaySeconds(1),1)
  const dt=.0001
  for(const t of [.6,.92]){
    close((foulReplaySeconds(t)-foulReplaySeconds(t-dt))/dt,
      (foulReplaySeconds(t+dt)-foulReplaySeconds(t))/dt,.001)
  }
})
