import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Scene } from '../src/scene.js'
import { BALL_RADIUS, PITCHES, makePitch, evaluateSwing } from '../src/physics.js'
import { TRACKED } from '../src/statcast.js'
import { releasePoint } from '../src/pitcher.js'
import { plateScale } from '../src/swing.js'
import { flightPoint } from '../src/flight.js'

// Run the real projection without creating a DOM canvas or a WebGL context.
function view(w,h,behind){
  const v=Object.assign(Object.create(Scene.prototype),{w,h})
  v.configure({camera:behind?'Plate':'Eyes'})
  return v
}
const close=(a,b,eps=1e-6)=>assert.ok(Math.abs(a-b)<eps,`${a} vs ${b}`)

test('the ball leaves either set of fingertips at a consistent size regardless of pitcher height',()=>{
  for(const camera of [view(960,540,true),view(1920,1080,false)]){
    for(const hand of ['L','R'])for(const armSlot of [-30,0,55,90])for(const stature of [.9,1,1.12]){
      const pitch=makePitch({hand,armSlot,stature})
      const point=camera.project(pitch.position(0),pitch)
      const finger=releasePoint(hand==='L',armSlot)
      close(point.x,camera.center.x+finger.x*camera.ph*stature)
      close(point.y,camera.ground+finger.y*camera.ph*stature)
      close(point.ground,camera.ground)
      close(point.r,Math.max(2.25,1.45*camera.ph/72))
    }
  }
})

for(const behind of [true,false])test(`all incoming pitches mirror smoothly through contact in the ${behind?'plate':'eyes'} camera`,()=>{
  const camera=view(1280,720,behind)
  for(const {id} of PITCHES)for(const [armSlot,stature,y] of [[-30,.9,-10],[55,1,0],[90,1.12,10]]){
    // Identical seeds mirror even the knuckleball's irregular motion.
    const pair=['R','L'].map(hand=>makePitch({id,hand,stature,armSlot,seed:.375,
      target:{x:hand==='R'?-7:7,y}}))
    const project=(pitch,fraction)=>camera.project(pitch.position(fraction*pitch.duration),pitch)
    const release=project(pair[0],0)
    const radius=1.45*plateScale(camera)
    let previous=release
    for(let frame=1;frame<=60;frame++){
      const [right,left]=pair.map(p=>project(p,frame/60))
      close(right.x+left.x,camera.w)
      close(right.y,left.y)
      close(right.r,left.r)
      assert.ok(right.r>previous.r && right.ground>previous.ground)
      // A regulation radius of break in either axis must move the center
      // by one visible radius, including through the camera transition.
      const p=pair[0],pt=p.position(frame/60*p.duration)
      const edge=camera.project({...pt,x:pt.x+BALL_RADIUS,y:pt.y+BALL_RADIUS},p)
      close(edge.x-right.x,right.r)
      close(right.y-edge.y,right.r)
      if(!behind){
        const depth=pt.z/p.release.z
        close(1/right.r,depth/release.r+(1-depth)/radius)
      }
      previous=right
    }
    for(const pitch of pair){
      const {target,duration}=pitch
      const plate=camera.plate(target.x,target.y)
      const incoming=project(pitch,1)
      close(incoming.x,plate.x)
      close(incoming.y,plate.y)
      close(incoming.r,radius)
      const result=evaluateSwing(pitch,{time:duration,...target,batter:pitch.hand,attack:8})
      assert.ok(result.contact)
      const outgoing=flightPoint(camera,pitch,result,0)
      for(const key of ['x','y','ground','r'])close(outgoing[key],incoming[key])
      // A taken pitch continues toward the catcher without snapping at z=0.
      const after=camera.project(pitch.position(duration+1e-7),pitch)
      assert.ok(after.r>incoming.r)
      for(const key of ['x','y','r'])close(after[key],incoming[key],.002)
    }
  }
})

test('taken pitches arrive at the same mitt depth at their own speeds, including replays',()=>{
  let last=Infinity
  for(const spec of [{mph:45},{mph:75},{mph:105},...TRACKED]){
    const p=makePitch({...spec,seed:.2,boxUp:-12})
    const extra=p.catchTime-p.duration
    assert.ok(p.catchTime>p.contactPoint.time)
    close(p.position(p.catchTime).z,-3.5)
    if(!p.trackId){
      assert.ok(extra<last)
      last=extra
    }
    const saved=JSON.parse(JSON.stringify(p))
    close(makePitch({...saved,catchTime:0}).catchTime,p.catchTime)
  }
})

test('stepping up in the box never changes the approach or the flight past the plate',()=>{
  for(const camera of ['Plate','Eyes','Calibrated']){
    const p=makePitch({id:'slider',target:{x:8,y:-11},seed:.2})
    const views=[0,1,8].map(boxUp=>{
      const v=view(1440,900,true)
      v.configure({camera,boxUp,screenWidth:60,eyeDistance:60},p)
      return v
    })
    for(let i=0;i<=240;i++){
      const pt=p.position(p.catchTime*i/240)
      const reference=views[0].project(pt,p)
      for(const v of views.slice(1))assert.deepEqual(v.project(pt,p),reference)
    }
  }
})

test('visible size increases through the catch and follows the barrel lens throughout the box',()=>{
  for(const h of [420,540,720,1080,2160])for(const boxUp of [-12,0,8]){
    const v=view(h*16/9,h,true)
    const p=makePitch({mph:105,boxUp})
    v.configure({camera:'Plate',boxUp},p)
    let previous=0
    for(let i=0;i<=400;i++){
      const pt=p.position(p.catchTime*i/400)
      const {r}=v.project(pt,p)
      assert.ok(r>previous)
      if(pt.z<=1)close(r,BALL_RADIUS*v.scale*112/(112+pt.z*12))
      previous=r
    }
  }
})

test('slow breaking balls continue to drop and lose speed after crossing the plate',()=>{
  const p=makePitch({id:'curveball',mph:58,seed:.2})
  const a=p.position(p.duration), b=p.position((p.duration+p.catchTime)/2), c=p.position(p.catchTime)
  assert.ok(c.y-b.y<b.y-a.y)
  assert.ok(c.z-b.z>b.z-a.z)
})
