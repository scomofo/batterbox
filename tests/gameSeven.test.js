import { test } from 'node:test'
import assert from 'node:assert/strict'
import { gameSeven } from '../src/gameSeven.js'
import { makePitch, evaluateSwing, BALL_RADIUS, ZONE_HEIGHT } from '../src/physics.js'
import { situationPitch } from '../src/situations.js'
import { defaults } from '../src/practice.js'
import { PitchView } from '../src/scene.js'
import { pitcherFrame, moundPoint } from '../src/pitcher.js'
import { length, sub } from '../src/mesh.js'

const close=(a,b,tolerance=1e-7)=>assert.ok(Math.abs(a-b)<tolerance,`${a} vs ${b}`)

test('Game 7 opens each plate appearance at the correct count and batting side',()=>{
  assert.equal(new Set(gameSeven.map(r=>r.playId)).size,13)
  assert.deepEqual(gameSeven.map(({outs,balls,strikes,batter,call,savant:r})=>
    [outs,batter,balls+'-'+strikes,r.id,r.mph,call]),[
    [0,'L','0-0','cutter',91.5,'Called strike'],
    [0,'L','0-1','splitter',91.3,'Swinging strike'],
    [0,'L','0-2','splitter',92.1,'Groundout'],
    [1,'R','0-0','splitter',90.4,'Ball'],
    [1,'R','1-0','splitter',91.8,'Ball'],
    [1,'R','2-0','curveball',78.8,'Ball'],
    [1,'R','3-0','cutter',90.7,'Called strike'],
    [1,'R','3-1','splitter',90.6,'Called strike'],
    [1,'R','3-2','splitter',91,'Foul'],
    [1,'R','3-2','splitter',92.2,'Strikeout'],
    [2,'R','0-0','four-seam',97.2,'Foul'],
    [2,'R','0-1','splitter',92.1,'Ball'],
    [2,'R','1-1','four-seam',97.1,'Flyout'],
  ])
})

test('all thirteen Game 7 fits reproduce the velocity, acceleration and plate endpoints',()=>{
  const speeds=[83.3,83.5,83.5,82.2,84.1,71.8,83.3,82.7,82.9,84.4,87.7,84.4,87.9]
  const spin=[2465,1332,1472,1183,1524,2946,2625,1387,1358,1386,2209,1465,2273]
  for(const [i,row] of gameSeven.entries()){
    const p=makePitch(row)
    const r=row.savant
    assert.equal(r.game,813024)
    assert.equal(p.hand,'R')
    assert.equal(p.rpm,spin[i])
    assert.equal(p.effectiveAxis,(540-r.spinAxis)%360)
    close(p.release.z,60.5-r.extension-17/12)
    close(p.plateMph,speeds[i],.055)
    close(Math.hypot(r.vx,r.vy,r.vz)*3600/5280,p.mph,.1)
    // Integrate independently of the endpoint-pinned game trajectory.
    for(const fraction of [0,.25,.5,.75,1]){
      const t=p.duration*fraction
      const q=p.position(t)
      close(q.x,12*(r.x+t*(r.vx+r.ax*t/2)),.01)
      close(q.y,12*(r.z+t*(r.vz+r.az*t/2))-ZONE_HEIGHT,.01)
      close(q.z,r.y+t*(r.vy+r.ay*t/2)-17/12)
    }
    const plate=p.position(p.duration)
    close(plate.x,r.px*12)
    close(plate.y,r.pz*12-ZONE_HEIGHT)
    close(plate.z,0)
    const restored=makePitch(JSON.parse(JSON.stringify(p)))
    assert.equal(restored.seed,p.seed)
    assert.ok(Number.isFinite(p.seed))
    assert.deepEqual(restored.position(.21),p.position(.21))
  }
})

test('the low 91.8 mph splitter retains its measured target and bounces before the plate',()=>{
  const dirt=gameSeven.map(situationPitch).filter(p=>p.dirtTime!=null)
  assert.equal(dirt.length,1)
  const [pitch]=dirt
  assert.equal(pitch.mph,91.8)
  close(pitch.target.y+ZONE_HEIGHT,1.35474657)
  assert.ok(pitch.dirtTime<pitch.duration)
  const raw=makePitch(gameSeven[4])
  assert.deepEqual(pitch.position(pitch.dirtTime-.001),raw.position(pitch.dirtTime-.001))
  close(pitch.position(pitch.dirtTime).y+ZONE_HEIGHT,BALL_RADIUS)
  for(const t of [pitch.duration,pitch.catchTime]){
    assert.ok(pitch.position(t).y+ZONE_HEIGHT>=BALL_RADIUS)
    assert.deepEqual(situationPitch(JSON.parse(JSON.stringify(pitch))).position(t),pitch.position(t))
  }
  assert.equal(evaluateSwing(pitch,null).outcome,'Ball')
})

test('the generic Game 7 delivery releases each pitch from the hand in every camera',()=>{
  const view=Object.assign(new PitchView(),{w:1280,h:720})
  for(const row of gameSeven){
    const pitch=makePitch(row)
    for(const camera of ['Plate','Eyes','Calibrated']){
      view.configure({...defaults,camera,batter:row.batter},pitch)
      const {p,lens}=pitcherFrame(view,{pitch,t:0},0)
      const hand=moundPoint(lens,p.ball)
      const release=view.project(pitch.release,pitch)
      close(hand.x,release.x)
      close(hand.y,release.y)
      close(hand.k*p.radius,release.r)
      const previous=pitcherFrame(view,{pitch,t:-.001},0).p.elbow
      assert.ok(length(sub(p.elbow,previous))*pitch.stature*1000/17.6<pitch.mph)
    }
  }
})
