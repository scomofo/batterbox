import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Scene } from '../src/scene.js'
import { makePitch } from '../src/physics.js'
import { defaults, Practice } from '../src/practice.js'
import { ROSTER } from '../src/roster.js'
import { TRACKED } from '../src/statcast.js'
import { Mesh, length, sub, dot, unit, stride } from '../src/mesh.js'
import { delivery } from '../src/delivery.js'
import { buildPitcher, pitcherFrame, moundPoint } from '../src/pitcher.js'

const dist=(a,b)=>length(sub(a,b))
const near=(a,b,eps=1e-6)=>assert.ok(Math.abs(a-b)<eps,a+' vs '+b)
const view=Object.assign(Object.create(Scene.prototype),{w:1280,h:720})

test('leg lift, hip lead, brace and kick occur in sequence, with a shorter stride in BP',()=>{
  for(const armSlot of [-30,0,55,90]){
    const at=t=>delivery(t,{armSlot})
    const set=at(-1),top=at(-.5),plant=at(-.124),launch=at(0),finish=at(.2)
    near(dist(set.driveAnkle,top.driveAnkle),0)
    assert.ok(top.leadKnee.y>31&&top.leadKnee.y>set.leadKnee.y+10)
    assert.ok(dist(top.ball,top.glove)<3)
    const pelvis=unit(sub(plant.leadHip,plant.driveHip))
    assert.ok(pelvis.x>plant.shoulders.x+.25)
    assert.ok(plant.glove.z>plant.chest.z+20&&plant.ball.z<plant.elbow.z)
    assert.ok(launch.chest.z>launch.hip.z+7)
    assert.ok(finish.head.z>finish.leadAnkle.z)
    assert.ok(finish.driveAnkle.y>finish.hip.y)
    for(let ms=-124;ms<=510;ms+=2){
      const p=at(ms/1000)
      near(dist(plant.leadAnkle,p.leadAnkle),0)
      near(dist(plant.leadToe,p.leadToe),0)
    }
    assert.ok(delivery(0,{armSlot,coach:true}).leadAnkle.z<launch.leadAnkle.z-10)
    assert.ok(delivery(-.5,{armSlot,coach:true}).leadKnee.y<top.leadKnee.y)
    near(dist(set.chest,at(1.5).chest),0)
  }
})

test('no changing bone lengths, floating neck or buried cleats from set to recovery',()=>{
  for(const armSlot of [-30,0,22,55,90])for(const coach of [false,true]){
    for(let ms=-1000;ms<=1500;ms+=5){
      const p=delivery(ms/1000,{armSlot,coach})
      near(dist(p.hip,p.chest),20.65)
      near(dist(p.chest,p.head),9.75)
      near(dist(p.shoulder,p.gloveShoulder),16.1)
      near(dist(p.elbow,p.shoulder),13.8)
      near(dist(p.elbow,p.wrist),12.6)
      near(dist(p.ball,p.wrist),4.5)
      near(dist(p.gloveElbow,p.gloveShoulder),13.8)
      near(dist(p.gloveElbow,p.gloveWrist),12.6)
      near(dist(p.glove,p.gloveWrist),4.5)
      for(const leg of ['drive','lead']){
        const knee=p[leg+'Knee'],ankle=p[leg+'Ankle'],toe=p[leg+'Toe']
        near(dist(p[leg+'Hip'],knee),17.9)
        near(dist(knee,ankle),17.7)
        const ground=-.07*ankle.z
        const top=Math.hypot(toe.x,toe.z)
        assert.ok(ankle.y+8.12*toe.y-2.8*top>=ground-.02)
        assert.ok(ankle.y+9.35*toe.y-1.67*top>=ground-.02)
      }
    }
  }
})

test('the elbow rotates continuously even as a low arm passes end-on',()=>{
  for(let armSlot=-30;armSlot<=90;armSlot++){
    let prev
    for(let ms=-38;ms<=38;ms++){
      const p=delivery(ms/1000,{armSlot})
      const upper=unit(sub(p.elbow,p.shoulder))
      if(prev)assert.ok(dot(upper,prev)>Math.cos(.155),armSlot+'° at '+ms+'ms')
      prev=upper
    }
  }
})

test('the last in-hand position, radius and projected tangent agree with live ball flight',()=>{
  const pitches=TRACKED.map(row=>makePitch(row))
  const practice=new Practice()
  for(const profile of ROSTER){
    practice.useProfile(profile.id)
    for(const {id} of profile.pitches){
      pitches.push(makePitch({...practice.options(id),extension:6.4}))
    }
  }
  for(const hand of ['R','L'])for(const armSlot of [-30,-15,0,30,55,90]){
    for(const stature of [.9,1.12])pitches.push(makePitch({hand,armSlot,stature,mph:105,target:{x:9,y:11}}))
  }
  for(const camera of ['Eyes','Plate','Calibrated']){
    for(const pitch of pitches){
      view.configure({...defaults,camera},pitch)
      const release=view.project(pitch.position(0),pitch)
      const next=view.project(pitch.position(.001),pitch)
      const at=t=>{
        const {p,lens}=pitcherFrame(view,{pitch,t},100)
        const pos=moundPoint(lens,p.ball)
        return {...pos,r:p.radius*pos.k}
      }
      const hand=at(0),prior=at(-1e-7)
      for(const k of ['x','y','r'])near(hand[k],release[k])
      for(const k of ['x','y'])near((hand[k]-prior[k])*1e7,(next[k]-release[k])*1000,.1)
    }
  }
})

test('listed heights and release estimates keep the rubber fixed and the arm in reach',()=>{
  const practice=new Practice()
  for(const {id} of ROSTER){
    practice.useProfile(id)
    for(const camera of ['Eyes','Plate','Calibrated']){
      practice.settings.camera=camera
      const options=practice.pitchOptions
      view.configure(practice.settings,options)
      const idle=pitcherFrame(view,{pitchOptions:options},0)
      const active=pitcherFrame(view,{pitch:makePitch(options),t:0},0)
      near(idle.lens.y,view.h*.552)
      near(active.lens.y,idle.lens.y)
      near(active.lens.scale,idle.lens.scale)
      near(dist(active.aim,idle.aim),0)
    }
    for(let armSlot=-30;armSlot<=90;armSlot++){
      const pitch=makePitch({...practice.pitchOptions,armSlot})
      const {p}=pitcherFrame(view,{pitch,t:0},0)
      near(dist(p.shoulder,p.ball),30.25)
      near(dist(p.shoulder,p.elbow),13.8)
      near(dist(p.elbow,p.wrist),12.6)
      near(dist(p.wrist,p.ball),4.5)
    }
  }
})

test('the renderer includes the held ball only between hand break and release',()=>{
  const mesh=new Mesh()
  for(const armSlot of [-30,55,90])for(const t of [-.51,-.32,-.13,-.001,0,.09,.22,.67]){
    const p=delivery(t,{armSlot})
    buildPitcher(mesh,p)
    assert.ok(mesh.vertices.subarray(0,mesh.count*stride).every(Number.isFinite))
    let pearl=0
    for(let i=0;i<mesh.count*stride;i+=stride){
      if(mesh.vertices[i+9]===7&&mesh.vertices[i+6]>.95)pearl++
    }
    assert.equal(pearl>0,t>=-.35&&t<0)
  }
})
