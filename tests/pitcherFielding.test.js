import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PitchView } from '../src/scene.js'
import { defaults } from '../src/practice.js'
import { makePitch,evaluateSwing } from '../src/physics.js'
import { flightClock } from '../src/flight.js'
import { pitcherFrame,buildPitcher } from '../src/pitcher.js'
import { length,sub,Mesh,stride } from '../src/mesh.js'

const distance=(a,b)=>length(sub(a,b))
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' vs '+b)
function drive(hand,mph,delay){
  const pitch=makePitch({hand,mph,seed:.24,target:{x:0,y:0}})
  const result=evaluateSwing(pitch,{batter:'R',x:0,y:-1,attack:15,time:pitch.duration+delay})
  assert.ok(result.fair&&result.distance>90)
  const view=Object.assign(new PitchView(),{w:1600,h:900})
  view.configure(defaults,pitch)
  const pose=(elapsed,options={})=>pitcherFrame(view,{pitch,result,
    t:pitch.duration+elapsed,flightTime:flightClock(result,elapsed,false).time,...options},0).p
  return {pitch,result,pose}
}

test('the pitcher watches the actual ball from a planted fielding stance on either side',()=>{
  const mesh=new Mesh()
  for(const hand of ['L','R'])for(const delay of [-.017,.018]){
    const {pose,result}=drive(hand,95,delay)
    const watch=pose(1),later=pose(2)
    const side=hand==='R'?1:-1
    assert.ok(watch.play.gaze*side*result.sprayAngle<0)
    assert.ok(Math.abs(watch.play.gaze)>120)
    assert.ok(watch.play.lift>pose(1,{flightTime:result.flightTime}).play.lift+12)
    assert.ok(Math.abs(watch.driveAnkle.z-watch.leadAnkle.z)>20)
    for(const foot of ['driveAnkle','leadAnkle']){
      near(distance(watch[foot],later[foot]),0)
      near(watch[foot].y+.07*watch[foot].z,3)
    }
    assert.ok(distance(watch.glove,later.glove)>.25)
    buildPitcher(mesh,watch)
    assert.ok(mesh.vertices.subarray(0,mesh.count*stride).every(Number.isFinite))
  }
})

test('a drive up the middle preserves the delivery and returns smoothly to the set even at 45 mph',()=>{
  const joints=['hip','head','driveAnkle','leadAnkle','glove','wrist']
  for(const mph of [45,50,95,105]){
    const {pitch,pose}=drive('R',mph,0)
    const resetAt=pitch.duration+3
    let previous=pose(0,{result:null})
    for(let ms=0;ms<=4600;ms+=10){
      const p=pose(ms/1000,{resetAt:ms>=3000?resetAt:null})
      for(const key of joints){
        const movement=distance(previous[key],p[key])
        if(ms===0)near(movement,0)
        assert.ok(movement<3.5,`${mph} mph at ${ms} ms, ${key} moved ${movement} inches`)
      }
      for(const leg of ['lead','drive']){
        near(distance(p[leg+'Hip'],p[leg+'Knee']),17.9)
        near(distance(p[leg+'Knee'],p[leg+'Ankle']),17.7)
      }
      near(distance(p.shoulder,p.elbow),13.8)
      near(distance(p.gloveShoulder,p.gloveElbow),13.8)
      near(distance(p.chest,p.head),9.75)
      assert.ok(Math.abs((p.play?.gaze??0)-(previous.play?.gaze??0))<8)
      previous=p
    }
    const ready=pose(4.6,{result:null})
    for(const key of joints)near(distance(ready[key],previous[key]),0)
  }
})
