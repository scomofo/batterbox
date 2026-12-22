import { test } from 'node:test'
import assert from 'node:assert/strict'
import { initJolt } from '../src/jolt.js'
import { makePitch, evaluateSwing, makesContact, BALL_RADIUS } from '../src/physics.js'
import { crossingTime, impactTime } from '../src/box.js'
import { TRACKED } from '../src/statcast.js'
import { SEASONS } from '../src/seasons.js'
import { barrel, defaults } from '../src/practice.js'
import { barrelPath, SWEEP_WINDOW } from '../src/barrelPath.js'
import { batRadius } from '../src/batProfile.js'
import { hitterPose } from '../src/hitterPose.js'
import { swingPose } from '../src/swing.js'
import { PitchView } from '../src/scene.js'
import { add, length, pt, sub } from '../src/mesh.js'
import { sweepContact } from '../src/sweep.js'

const cast=await initJolt()
const near=(x,y,tol=1e-6)=>assert.ok(Math.abs(x-y)<tol,`${x} vs ${y}`)
const distance=(x,y)=>length(sub(x,y))
const inches=p=>pt(p.x,p.y,p.z*12)
function cut(pitch,ms=0,aim={}){
  const swing={...barrel(pitch,'Simple'),time:crossingTime(pitch)+ms/1000,
    batMph:74,batter:pitch.batter,swept:true,...aim}
  swing.impact=sweepContact(pitch,swing,cast)
  return {swing,result:evaluateSwing(pitch,swing)}
}

test('physical misses override assisted contact, and the height of the cut changes the launch',()=>{
  const p=makePitch({batter:'R'})
  const {swing,result}=cut(p,0,{y:5})
  assert.ok(makesContact(p,{...swing,swept:false}))
  assert.equal(makesContact(p,swing),false)
  assert.equal(result.outcome,'Swing and miss')
  assert.equal(cut(p,45).result.contact,false)
  assert.equal(evaluateSwing(p,null).outcome,'Called strike')
  const level=cut(p).result
  assert.ok(level.exitMph>105&&level.exitMph<111)
  assert.ok(cut(p,0,{y:1}).result.launchAngle<0)
  assert.ok(cut(p,0,{y:-1}).result.launchAngle>25)
  assert.ok(cut(p,0,{batMph:50}).result.exitMph<level.exitMph)
  assert.ok(cut(p,0,{attack:35}).result.launchAngle>cut(p,0,{attack:-19}).result.launchAngle)
})

test('opposite-handed cuts mirror pull, opposite field and backward fouls',()=>{
  for(const batter of ['R','L']){
    const p=makePitch({hand:batter,batter})
    const sign=batter==='R'?1:-1
    assert.ok(cut(p,-20).result.sprayAngle*sign < -45)
    assert.ok(cut(p,20).result.sprayAngle*sign > 45)
    const back=cut(p,-28).result
    assert.equal(back.outcome,'Foul ball')
    assert.ok(back.flight(.01).z<back.impact.origin.z)
    for(const x of [-8,8]){
      const q=makePitch({batter,hand:batter,target:{x,y:0}})
      assert.ok(cut(q).result.sprayAngle*x>0)
    }
  }
})

test('first touch matches the moving bat, ball and launch in both boxes, with no pre-impact snap',()=>{
  for(const batter of ['R','L'])for(const boxUp of [-12,0,8])for(const ms of [-16,0,16]){
    const settings={...defaults,batter,boxUp}
    const pitch=makePitch({batter,boxUp,mph:105})
    const {swing,result}=cut(pitch,ms)
    const hit=result.impact
    assert.ok(hit&&hit.time<pitch.catchTime)
    near(hit.origin.z,pitch.position(hit.time).z)
    near(result.timingMs,ms)
    assert.deepEqual(result.flight(0),hit.origin)
    const bat=barrelPath(pitch,swing)(hit.time)
    const axisPoint=add(bat.knob,bat.dir,hit.along)
    const surface=add(inches(hit.origin),hit.normal,-BALL_RADIUS)
    near(distance(axisPoint,surface),batRadius(hit.along),.01)
    const game={settings,pitch,swing,result,t:hit.time}
    const {world,mirror}=hitterPose(game)
    const point=p=>pt(mirror?-p.x:p.x,-p.y,p.z)
    near(distance(point(world.knob),bat.knob),0)
    near(distance(point(world.tip),add(bat.knob,bat.dir,33)),0)
    const t=hit.time-.006
    const loaded=hitterPose({...game,t,result:null,swing:{...swing,impact:null}}).world
    const live=hitterPose({...game,t,result:null,connects:true}).world
    near(distance(live.tip,loaded.tip),0)
    const eyes=Object.assign(new PitchView(),{w:1440,h:900})
    eyes.configure({...settings,camera:'Eyes'},pitch)
    const eyePose=swingPose(eyes,game,0)
    near(eyePose.sweet.x,eyes.project(hit.origin,pitch).x)
    near(eyePose.sweet.units,eyes.project(hit.origin,pitch).r/BALL_RADIUS)
  }
})

test('the loaded bat enters and leaves the exact swept path without a second whip',()=>{
  for(const batter of ['R','L']){
    const pitch=makePitch({batter,boxUp:6,boxIn:2})
    const {swing,result}=cut(pitch)
    const settings={...defaults,batter,boxIn:2,boxUp:6}
    const at=dt=>hitterPose({pitch,swing,result,settings,t:swing.time+dt}).world
    const point=p=>pt(batter==='L'?-p.x:p.x,-p.y,p.z)
    const physics=barrelPath(pitch,swing)
    for(let ms=-48;ms<=48;ms+=2){
      const dt=ms*.001,w=at(dt),bat=physics(swing.time+dt)
      near(distance(point(w.knob),bat.knob),0)
      near(distance(point(w.tip),add(bat.knob,bat.dir,33)),0)
    }
    for(const time of [-SWEEP_WINDOW,SWEEP_WINDOW]){
      const h=.0001
      for(const part of ['tip','knob']){
        const prev=sub(at(time)[part],at(time-h)[part])
        const next=sub(at(time+h)[part],at(time)[part])
        assert.ok(distance(prev,next)/h<15,part+' velocity jumped at '+time)
      }
    }
    // An earlier crossfade accelerated the barrel back to near its
    // contact speed as it passed the front shoulder on a 74 mph cut.
    for(let ms=51;ms<=175;ms++){
      const speed=distance(at(ms/1000).tip,at((ms-1)/1000).tip)*1000/17.6
      assert.ok(speed<49,'second whip at '+ms+' ms')
    }
  }
})

test('saved impacts replay from first touch while timing remains relative to stance',()=>{
  const pitch=makePitch({boxUp:-8,batter:'R'})
  const {swing,result}=cut(pitch,-14)
  const hit=result.impact
  pitch.hitTime=hit.time
  assert.notEqual(impactTime(pitch),crossingTime(pitch))
  const saved=JSON.parse(JSON.stringify({pitch,swing}))
  const replay=evaluateSwing(makePitch(saved.pitch),saved.swing)
  for(const key of ['timingMs','exitMph','launchAngle','sprayAngle','outcome','spin','distance']){
    assert.equal(replay[key],result[key])
  }
  for(const t of [0,.01,.1,result.flightTime])assert.deepEqual(replay.flight(t),result.flight(t))
  assert.deepEqual(sweepContact(pitch,swing,cast),hit)
})

test('collision queries leave measured release-to-mitt paths unchanged, including 105.5 mph',()=>{
  const samples=[...TRACKED.map(row=>({trackId:row.key})),
    ...SEASONS.map(s=>({savant:s.rows[0]})),{id:'knuckleball',seed:.44}]
  let hits=0
  for(const options of samples){
    const pitch=makePitch({...options,batter:'R'})
    const trace=()=>[0,pitch.duration/2,pitch.duration,pitch.catchTime].map(pitch.position)
    const before=trace()
    const {result}=cut(pitch)
    assert.deepEqual(trace(),before)
    if(result.contact){
      hits++
      for(const n of [result.exitMph,result.launchAngle,result.sprayAngle,result.spin,result.flightTime,result.distance]){
        assert.ok(Number.isFinite(n))
      }
      assert.ok(result.distance>=0)
    }
  }
  assert.ok(hits>samples.length/2)
})

test('steep popups retain nonnegative carry even at high backspin',()=>{
  const p=makePitch()
  const {swing}=cut(p)
  const impact={...swing.impact,exitVelocity:93.6,launchAngle:86.5,sprayAngle:0,
    spinAxis:pt(-1,0,0),spinRpm:3370}
  const r=evaluateSwing(p,{...swing,impact})
  assert.ok(r.distance>0)
  assert.ok(r.flight(r.flightTime).z>impact.origin.z)
})

test('high and low cuts keep the arms connected and the 33-inch bat clear of the dirt',()=>{
  for(const x of [-15,-8,0,8,15])for(const y of [-18,0,18])for(const attack of [-19,8,35]){
    const pitch=makePitch({target:{x,y}})
    const {swing,result}=cut(pitch,0,{x,y,attack})
    for(let i=-94;i<=94;i+=2){
      const {world:w}=hitterPose({pitch,swing,result,t:swing.time+i/1000,settings:defaults})
      near(distance(w.knob,w.tip),33)
      assert.ok(w.tip.y<=28.65)
      for(const side of ['lead','trail']){
        near(distance(w[side+'Shoulder'],w[side+'Elbow']),13)
        near(distance(w[side+'Elbow'],w[side+'Wrist']),11.5)
      }
    }
  }
})
