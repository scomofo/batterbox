import test from 'node:test'
import assert from 'node:assert/strict'
import { delivery, deliveryTime } from '../src/delivery.js'
import { MAJORS } from '../src/roster.js'
import { length, sub } from '../src/mesh.js'
import { pitcherFrame,moundPoint } from '../src/pitcher.js'
import { makePitch } from '../src/physics.js'
import { PitchView } from '../src/scene.js'
import { spinExposure } from '../src/ball.js'
import { pitchExposure } from '../src/pitchExposure.js'

const roster=[...MAJORS,{}, {coach:true}]
const rhythm={tempo:.09,hands:-2.7,lift:-4.4}
const forms=['Windup','Stretch','Signature']
test('all forms meet the original arm, fingers and stride before release and settle back to their own stance',()=>{
  for(const profile of roster){
    const signature=delivery(0,profile)
    for(const form of forms){
      const options={...profile,form,rhythm}
      const start=delivery(-Infinity,options),end=delivery(1.5,options),at=delivery(0,options)
      for(const key of ['ball','wrist','elbow','head','hip','glove','leadAnkle','driveAnkle']){
        assert.deepEqual(at[key],signature[key])
        assert.ok(length(sub(start[key],end[key]))<.35,[profile.motion,form,key].join(' '))
      }
      if(form==='Stretch'){
        assert.ok(start.leadAnkle.z-start.driveAnkle.z>10)
        assert.ok(start.glove.y<start.head.y)
      }
    }
  }
})
test('gather variation preserves a monotonic clock and the entire acceleration and flight interval',()=>{
  for(const profile of roster)for(const form of forms)for(const windup of [1,1.6,2,2.5]){
    const start=delivery(-Infinity,{...profile,form}).t
    for(const tempo of [-.055,.09]){
      const time=t=>deliveryTime(t,windup,profile.motion,form,{tempo})
      let prev=time(-windup)
      assert.ok(Math.abs(prev-start)<1e-8)
      for(let i=1;i<=120;i++){
        const t=time(-windup*(1-i/120))
        assert.ok(t>prev)
        prev=t
      }
      for(const t of [-.2,-.08,-.01,0,.2,.5])assert.equal(time(t),t)
    }
  }
})
test('stretch has a compact forward move, with continuous feet and arms through lift and reset',()=>{
  for(const profile of roster){
    const opt={...profile,form:'Stretch',rhythm}
    let prev=delivery(-Infinity,opt),peak=0
    for(let t=prev.t;t<1.5;t+=.01){
      if(t>-.24&&t<1.2)continue
      const pose=delivery(t,opt)
      if(t<0)peak=Math.max(peak,pose.leadAnkle.y)
      if(t-prev.t<.011)for(const key of ['leadAnkle','driveAnkle','glove','head','hip','elbow','wrist']){
        assert.ok(length(sub(prev[key],pose[key]))<7,[profile.motion,t,key].join(' '))
      }
      prev=pose
    }
    assert.ok(peak<24,profile.motion+' raised the front ankle too far')
    if(profile.coach)assert.ok(peak>4,'coach should lift the stride foot')
  }
})
test('the shutter opens in the throwing hand and continues in flight without sampling future positions',()=>{
  const t=.002
  assert.ok(Math.abs(spinExposure(0,.006)-.004)<1e-10)
  assert.ok(spinExposure(t,.006)>t&&spinExposure(t,.006)<.006)
  assert.equal(spinExposure(.1,.006),.006)
  assert.equal(spinExposure(.2,0),0)
  for(const hand of ['R','L']){
    const pitch=makePitch({id:'four-seam',mph:105,hand,motion:'skenes',stature:1.1})
    const view=Object.assign(new PitchView(),{w:1920,h:1080})
    view.configure({camera:'Calibrated',screenWidth:60,eyeDistance:60},pitch)
    const held=[],air=[]
    const project=t=>{
      held.push(t)
      const {p,lens}=pitcherFrame(view,{pitch,t},0)
      const {x,y,k}=moundPoint(lens,p.ball)
      return {x,y,r:p.radius*k}
    }
    const release=project(0),actual=view.project(pitch.release,pitch)
    assert.ok(Math.hypot(release.x-actual.x,release.y-actual.y,release.r-actual.r)<.001)
    const ctx={globalAlpha:1,save(){},restore(){},beginPath(){},fill(){},arc(x,y,r){assert.ok(Number.isFinite(x+y)&&r>0)}}
    pitchExposure(ctx,view,{...pitch,position:s=>{air.push(s);return pitch.position(s)}},t,-.01,1,false,project)
    assert.deepEqual(held,[0,-.004,-.002])
    assert.ok(air.length&&air.every(s=>s>=0&&s<=t))
  }
})
