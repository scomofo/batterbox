import test from 'node:test'
import assert from 'node:assert/strict'
import { boxPosition, impactTime, positionBatter } from '../src/box.js'
import { makePitch, evaluateSwing, makesContact, PITCHES } from '../src/physics.js'
import { TRACKED } from '../src/statcast.js'
import { Practice, barrel, defaults } from '../src/practice.js'
import { PitchView } from '../src/scene.js'
import { flightPoint } from '../src/flight.js'
import { hitterPose } from '../src/hitterPose.js'

function near(a,b,tolerance=1e-6){
  assert.ok(Math.abs(a-b)<tolerance,`${a} and ${b}`)
}

test('box movement is bounded, mirrored and independent of the blind queue',()=>{
  assert.deepEqual(boxPosition({}),{boxIn:0,boxUp:0})
  assert.deepEqual(boxPosition({boxIn:99,boxUp:-18}),{boxIn:8,boxUp:-12})
  assert.deepEqual(boxPosition({boxIn:-22,boxUp:40}),{boxIn:-8,boxUp:8})
  const p=new Practice()
  p.toggleBlind()
  const planned=structuredClone(p.sequence)
  for(const batter of ['R','L']){
    Object.assign(p.settings,{batter,boxUp:8,boxIn:5})
    const pitch=p.next(),first=planned.shift()
    assert.equal(pitch.seed,first.seed)
    assert.deepEqual(p.sequence,planned)
    assert.equal(pitch.batter,batter)
    assert.equal(pitch.boxIn,5)
    assert.equal(pitch.boxUp,8)
    assert.ok(impactTime(pitch)<pitch.duration)
  }
})

test('box depth changes the hitting time without moving the strike zone or changing the pitch',()=>{
  for(const preset of [...PITCHES,...TRACKED]){
    const original=makePitch({...preset,seed:.5,target:{x:9.85,y:9}})
    const call=evaluateSwing(original).outcome
    for(const boxUp of [-12,8]){
      const pitch=makePitch({...original,boxUp})
      const point=pitch.contactPoint
      assert.equal(pitch.duration,original.duration)
      assert.deepEqual(pitch.target,original.target)
      assert.equal(evaluateSwing(pitch).outcome,call)
      assert.ok((pitch.duration-point.time)*boxUp>0)
      const ball=original.position(point.time)
      near(ball.z*12,boxUp)
      near(point.x,ball.x)
      near(point.y,ball.y)
      const swing={...barrel(pitch,'Simple'),time:point.time}
      assert.equal(evaluateSwing(pitch,swing).timingMs,0)
      const oldTiming=evaluateSwing(pitch,{...swing,time:pitch.duration}).timingMs
      assert.equal(Math.sign(oldTiming),Math.sign(boxUp))
    }
    positionBatter(original,{boxUp:8})
    positionBatter(original,{boxUp:0})
    assert.equal(impactTime(original),original.duration)
  }
})

test('crowding the plate helps cover outside pitches and costs inside reach on both sides',()=>{
  for(const batter of ['R','L'])for(const mode of ['Simple','Hard']){
    const sign=batter==='R'?1:-1
    for(const side of [-1,1]){
      const target={x:sign*side*11,y:0}
      for(const step of [-1,1]){
        const pitch=makePitch({target,batter,boxIn:8*step})
        const swing={...barrel(pitch,mode,target),time:pitch.duration,batter}
        const result=evaluateSwing(pitch,swing)
        assert.equal(makesContact(pitch,swing),side===step)
        assert.equal(result.contact,side===step)
        if(result.contact)near(result.quality,1)
        else assert.match(result.description,side>0?/closer/:/Back off/)
      }
    }
  }
})

test('bat, incoming ball, reticle and fair or foul flight agree at a moved contact plane',()=>{
  for(const camera of ['Plate','Calibrated','Eyes'])for(const boxUp of [-12,8]){
    for(const batter of ['R','L'])for(const late of [0,.075]){
      const settings={...defaults,camera,batter,boxIn:5,boxUp}
      const pitch=makePitch({id:'slider',...settings,target:{x:3,y:-5},seed:.25})
      const view=Object.assign(new PitchView(),{w:1366,h:768})
      view.configure(settings,pitch)
      const t=impactTime(pitch)
      const swing={...barrel(pitch,'Simple'),time:t+late,batter}
      const result=evaluateSwing(pitch,swing)
      assert.ok(result.contact)
      assert.equal(result.fair,!late)
      const hit=result.flight(0)
      const ball=pitch.position(t)
      for(const key of ['x','y','z'])near(ball[key],hit[key])
      const projected=view.project(ball,pitch)
      const out=flightPoint(view,pitch,result,0)
      for(const key of ['x','y','r'])near(projected[key],out[key])
      near(out.d,0)
      const aim=view.fromScreen(projected.x,projected.y)
      near(aim.x,ball.x)
      near(aim.y,ball.y)
      if(view.behind){
        const pose=hitterPose({t,pitch,result,swing,settings})
        const sign=batter==='R'?1:-1
        near(projected.x,view.center.x+sign*view.scale*pose.sweet.x)
        near(projected.y,view.center.y+view.scale*(pose.sweet.y-.65*pose.sweet.k))
      }
      const restored=makePitch(JSON.parse(JSON.stringify(pitch)))
      assert.deepEqual(restored.contactPoint,pitch.contactPoint)
      const replay=evaluateSwing(restored,swing)
      assert.deepEqual(replay.flight(.05),result.flight(.05))
      assert.equal(replay.outcome,result.outcome)
    }
  }
})
