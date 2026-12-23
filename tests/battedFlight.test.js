import {test} from 'node:test'
import assert from 'node:assert/strict'
import {makePitch,evaluateSwing,PITCHES} from '../src/physics.js'
import {SEASONS} from '../src/seasons.js'
import {barrel} from '../src/practice.js'
import {initJolt} from '../src/jolt.js'
import {sweepContact} from '../src/sweep.js'
import {flightEnd} from '../src/flight.js'

const close=(a,b,tol=1e-6)=>assert.ok(Math.abs(a-b)<tol,`${a} vs ${b}`)
const copy=x=>JSON.parse(JSON.stringify(x))
const angle=p=>Math.atan2(p.x/12,p.z+17/12)*180/Math.PI
const range=p=>Math.hypot(p.x/12,p.z+17/12)
const apply=(pitch,impact)=>evaluateSwing(pitch,{time:pitch.duration,swept:true,impact})

// Test the fence and poles with a known spin vector and a ray from
// home, independent of where a particular barrel swing makes contact.
function drive(sprayAngle,side,back=1800,exitVelocity=104,launchAngle=26){
  const a=sprayAngle*Math.PI/180
  const spinRpm=Math.hypot(side,back)
  const spinAxis=spinRpm?{x:-Math.cos(a)*back/spinRpm,y:side/spinRpm,z:Math.sin(a)*back/spinRpm}:{x:0,y:0,z:1}
  return apply(makePitch(),{origin:{x:0,y:0,z:-17/12},exitVelocity,launchAngle,sprayAngle,spinAxis,spinRpm,quality:1})
}

test('sidespin bends opposite ways while pure backspin keeps its original bearing',()=>{
  const straight=drive(0,0),left=drive(0,-1200),right=drive(0,1200)
  close(straight.bendFt,0)
  close(left.bendFt,-right.bendFt)
  assert.ok(right.bendFt>20)
  for(const t of [.1,.5,1,2]){
    const a=left.flight(t),b=right.flight(t)
    close(a.x,-b.x)
    close(a.y,b.y)
    close(a.z,b.z)
    assert.ok(a.x<0)
  }
  assert.ok(right.flight(1).x>3*right.flight(.5).x)
  assert.ok(straight.distance>drive(0,0,0).distance)
})

test('the foul pole is fair, but a ball entirely beyond it cannot clear the wall',()=>{
  for(const sign of [-1,1]){
    const line=drive(sign*45,0,2300,108,28)
    close(line.wallDistance,330)
    close(range(line.flight(line.wallTime)),330)
    assert.equal(line.outcome,'Home run')
    const wide=drive(sign*45.05,0,2300,108,28)
    assert.ok(wide.distance>330)
    assert.equal(wide.outcome,'Foul ball')
    assert.equal(wide.wallTime,null)
    assert.ok(!wide.clearsWall&&!wide.hit)
  }
})

test('a curving drive is ruled at the fence, even if it crosses the line beyond the wall',()=>{
  const inside=drive(39,1200),outside=drive(40,1200)
  assert.ok(inside.fieldAngle<45&&angle(inside.flight(inside.flightTime))>45)
  close(range(inside.fieldPoint),inside.wallDistance)
  assert.equal(inside.outcome,'Home run')
  assert.ok(outside.fieldAngle>45&&outside.sprayAngle<45)
  assert.equal(outside.outcome,'Foul ball')
  assert.equal(outside.bases,0)
  const backIn=drive(48,-2200)
  assert.ok(backIn.fieldAngle<45)
  assert.equal(backIn.outcome,'Home run')
})

test('a foul start can bend into a fair catch before the projected landing',()=>{
  const r=drive(48,-2200,0,96,25)
  assert.equal(r.outcome,'Flyout')
  assert.ok(angle(r.flight(.1))>45&&r.fieldAngle<45)
  assert.ok(r.catchTime<r.flightTime)
  assert.deepEqual(r.fieldPoint,r.flight(flightEnd(r)))
  close((r.fieldPoint.y+30)/12,5.5)
})

test('bounding balls can roll foul before either base, with a fair first bounce',()=>{
  const pitch=makePitch({seed:.3})
  for(const batter of ['L','R']){
    const hit=ms=>evaluateSwing(pitch,{batter,time:pitch.duration+ms/1000})
    const r=hit(-65),line=hit(-60)
    assert.equal(r.outcome,'Foul ball')
    assert.equal(line.fair,true)
    assert.ok(Math.abs(angle(r.flight(r.flightTime)))<45)
    assert.ok(Math.abs(angle(r.roll(r.rollTime)))>45)
    assert.deepEqual(r.fieldPoint,r.roll(r.rollTime))
    close((r.fieldPoint.z+17/12+Math.abs(r.fieldPoint.x/12))/Math.SQRT2,90)
    assert.ok(r.roll(.16).y>-30)
    close(r.roll(.46).y,-30)
    assert.ok(range(r.roll(.46))>r.distance+10)
    assert.ok(Math.sign(r.fieldAngle)===(batter==='L'?1:-1))
  }
})

test('a real 3D slice and hook cross the chalk and retain their old straight outcomes on model 3',async()=>{
  const cast=await initJolt()
  for(const batter of ['R','L']){
    const pitch=makePitch({batter,hand:batter,seed:.4})
    for(const ms of [19,-18]){
      const swing={...barrel(pitch,'Simple'),time:pitch.duration+ms/1000,batMph:74,batter}
      const impact=sweepContact(pitch,swing,cast)
      const r=apply(pitch,impact)
      assert.ok(Math.abs(r.sprayAngle)<45&&Math.abs(r.fieldAngle)>45)
      assert.ok(Math.abs(r.bendFt)>7)
      assert.equal(Math.sign(r.bendFt),Math.sign(ms)*(batter==='R'?1:-1))
      assert.deepEqual(r.spinAxis,impact.spinAxis)
      assert.equal(r.spin,impact.spinRpm)
      assert.equal(r.outcome,'Foul ball')
      const old=apply(makePitch({...copy(pitch),contactModel:3}),copy(impact))
      assert.ok(old.fair)
      assert.equal(old.bendFt,undefined)
      assert.equal(old.sprayAngle,r.sprayAngle)
      const replay=apply(makePitch(copy(pitch)),copy(impact))
      assert.equal(replay.outcome,r.outcome)
      assert.deepEqual(replay.fieldPoint,r.fieldPoint)
    }
  }
})

test('fresh and saved curves agree across manual, tracked and season pitches',()=>{
  for(const options of [...PITCHES,{trackId:'r-ff'},{savant:SEASONS[0].rows[0]}]){
    const p=makePitch({...options,seed:.15})
    assert.equal(p.contactModel,4)
    const replay=makePitch(copy(p))
    assert.equal(makePitch({...copy(p),contactModel:3}).contactModel,3)
    for(const ms of [-65,-24,0,15,42,64,77,85]){
      const swing={...p.target,time:p.duration+ms/1000}
      const r=evaluateSwing(p,swing),saved=evaluateSwing(replay,swing)
      assert.equal(r.outcome,saved.outcome)
      if(!r.contact)continue
      assert.ok(Number.isFinite(r.bendFt))
      assert.deepEqual(r.fieldPoint,saved.fieldPoint)
      assert.deepEqual(r.flight(r.flightTime/2),saved.flight(r.flightTime/2))
    }
  }
})
