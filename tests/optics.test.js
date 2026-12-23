import test from 'node:test'
import assert from 'node:assert/strict'
import { Practice, defaults, barrel } from '../src/practice.js'
import { PITCHES, RUBBER_TO_FRONT, makePitch, evaluateSwing } from '../src/physics.js'
import { Scene } from '../src/scene.js'
import { flightPoint } from '../src/flight.js'
import { TRACKED } from '../src/statcast.js'

const near=(a,b,eps=1e-6)=>assert.ok(Math.abs(a-b)<eps,a+' vs '+b)
const camera=(width=1280,eyeDistance=60,screenWidth=60)=>{
  const v=Object.assign(Object.create(Scene.prototype),{w:width,h:width*9/16})
  v.configure({...defaults,camera:'Calibrated',screenWidth,eyeDistance})
  return v
}

test('ball size subtends the regulation diameter at the configured viewing distance with no minimum boost',()=>{
  const p=makePitch({trackId:'r-ff'})
  for(const [width,eyeDistance,screenWidth] of [[720,45,70],[1280,60,60],[1920,64,59],[3840,90,110]]){
    const v=camera(width,eyeDistance,screenWidth)
    let prev=0
    for(let i=0;i<=80;i++){
      const world=p.position(i/80*p.duration),ball=v.project(world,p)
      const depth=112+12*world.z
      const cmPerPixel=screenWidth/width
      near((ball.r*2*cmPerPixel)/eyeDistance,2.9/depth)
      near((ball.x-v.w/2)*cmPerPixel/eyeDistance,world.x/depth)
      near((ball.y-v.lens.horizon)*cmPerPixel/eyeDistance,(39-30-world.y)/depth)
      assert.ok(ball.r>prev)
      prev=ball.r
    }
  }
  near(camera().project(p.release,p).r*2,5.0158,.001)
  near(camera().project(p.position(p.duration),p).r*2,33.142857,.001)
  assert.ok(camera(720,45,70).project(p.release,p).r<1)
})

test('the calibrated strike plane, barrel and exit share a contact frame on every tracked delivery',()=>{
  const v=camera(1680,67,62)
  for(const t of TRACKED){
    const pitch=makePitch(t)
    const pt=v.project(pitch.position(pitch.duration),pitch)
    const r=evaluateSwing(pitch,{...pitch.target,time:pitch.duration,batter:'L',attack:8})
    const hit=flightPoint(v,pitch,r,0)
    for(const key of ['x','y','r','ground'])near(pt[key],hit[key])
    const aim=v.fromScreen(pt.x,pt.y)
    near(aim.x,pitch.target.x)
    near(aim.y,pitch.target.y)
    assert.ok(v.project(pitch.position(pitch.duration+.001),pitch).r>pt.r)
  }
  v.configure(defaults)
  assert.equal(v.lens,null)
  near(v.scale,v.h*.0103)
  v.configure({...defaults,camera:'Eyes'})
  assert.equal(v.behind,false)
})

test('extension changes simulated flight for all pitch types and survives saved replays',()=>{
  const p=new Practice()
  assert.equal(p.next().release.z,54.5)
  p.settings.camera='Calibrated'
  for(const {id} of PITCHES){
    p.pickPitch(id)
    p.extension=4
    const back=p.next()
    p.extension=8
    const front=p.next()
    assert.ok(front.duration<back.duration)
    near(front.release.z,RUBBER_TO_FRONT-8)
    near(back.release.z-front.release.z,4)
    const replay=makePitch(JSON.parse(JSON.stringify(front)))
    near(replay.duration,front.duration)
    assert.deepEqual(replay.position(.25),front.position(.25))
  }
  p.toggleBlind()
  assert.ok(p.sequence.every(plan=>plan.extension===8))
  p.settings.camera='Plate'
  assert.equal(p.next().extension,8)
  p.prepare()
  assert.equal(p.next().release.z,RUBBER_TO_FRONT-8)
})

test('tracked practice repeats the actual throw and returns to synthetic pitching explicitly',()=>{
  const p=new Practice()
  p.settings.speed=.25
  p.toggleBlind()
  p.useTrack('r-ff')
  assert.equal(p.settings.speed,1)
  assert.equal(p.settings.camera,'Calibrated')
  assert.ok(!p.blind&&!p.sequence.length)
  const a=p.next(),b=p.next()
  assert.deepEqual(a.position(.31),b.position(.31))
  const r=evaluateSwing(b,{...barrel(b,'Simple'),time:b.duration,batter:'R'})
  assert.ok(r.contact)
  p.settings.speed=.5
  p.useTrack('l-ff',false)
  assert.equal(p.settings.speed,.5)
  assert.equal(p.next().hand,'L')
  p.pickPitch('slider')
  assert.ok(!p.next().trackId)
  p.useTrack('l-ch')
  p.toggleBlind()
  assert.ok(!p.tracked&&p.blind&&p.sequence.length===24)
  assert.ok(p.sequence.every(plan=>!plan.trackId))
  p.useTrack('r-ff')
  p.useProfile('bp-coach')
  assert.ok(!p.tracked&&!p.next().trackId)
})
