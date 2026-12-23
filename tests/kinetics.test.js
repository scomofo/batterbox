import { test } from 'node:test'
import assert from 'node:assert/strict'
import { delivery } from '../src/delivery.js'
import { MAJORS } from '../src/roster.js'
import { dot, length, sub, unit } from '../src/mesh.js'

const degrees=180/Math.PI
const angle=(a,b)=>Math.acos(Math.min(1,dot(unit(a),unit(b))))*degrees
const flex=(p,leg)=>angle(sub(p[leg+'Knee'],p[leg+'Hip']),sub(p[leg+'Ankle'],p[leg+'Knee']))
const pelvis=p=>sub(p.leadHip,p.driveHip)
const heading=v=>Math.atan2(v.x,v.z)*degrees
const speed=(a,b)=>length(sub(a,b))*1000/17.6

test('the back leg loads under moving hips, then extends into a heel-first stride',()=>{
  const top=delivery(-.5),drift=delivery(-.37),load=delivery(-.28),drive=delivery(-.21)
  assert.ok(drift.hip.z>top.hip.z+4)
  assert.deepEqual(drive.driveAnkle,top.driveAnkle)
  assert.ok(flex(load,'drive')>flex(top,'drive')+8)
  assert.ok(flex(drive,'drive')<flex(load,'drive')-8)
  assert.ok(Math.abs(load.chest.z-load.hip.z)<1.5)
  assert.ok(drive.leadToe.y>0&&drive.leadAnkle.z>drive.leadKnee.z+5)
  assert.ok(flex(drive,'lead')<40&&flex(delivery(-.11),'lead')>44)
})

test('the stride knee turns with the shoe before foot strike',()=>{
  for(const profile of [{},...MAJORS]){
    for(let ms=-340;ms<=-180;ms+=5){
      const p=delivery(ms/1000,profile)
      const thigh=heading(sub(p.leadKnee,p.leadHip))
      assert.ok(Math.abs(thigh-heading(p.leadToe))<32,profile.name+' at '+ms)
    }
  }
})

test('pelvis, shoulders and grip peak in order while the front knee braces',()=>{
  let last=delivery(-.22),lastGrip=0
  const belt={peak:0},chest={peak:0},hand={peak:0}
  function track(segment,value,ms){
    if(value>segment.peak){
      segment.peak=value
      segment.time=ms
    }
  }
  for(let ms=-219;ms<=60;ms++){
    const p=delivery(ms/1000)
    track(belt,angle(pelvis(p),pelvis(last)),ms)
    track(chest,angle(p.shoulders,last.shoulders),ms)
    const grip=speed(p.ball,last.ball)
    track(hand,grip,ms)
    if(ms>=-42&&ms<=0)assert.ok(grip>lastGrip-.2,'grip stalled at '+ms)
    lastGrip=grip
    last=p
  }
  assert.ok(belt.time< -100&&belt.time> -190)
  assert.ok(chest.time> -75&&chest.time< -20&&chest.peak>belt.peak)
  assert.ok(hand.time>=-5&&hand.time<15&&hand.peak>70)
  assert.ok(flex(delivery(0),'lead')<flex(delivery(-.1),'lead')-12)
})

test('named pitchers stay over the lead foot and shed speed through the cross-body sweep',()=>{
  for(const profile of MAJORS){
    const release=delivery(0,profile)
    let previous=release,early=0,late=0
    for(let ms=1;ms<=200;ms++){
      const p=delivery(ms/1000,profile)
      const grip=speed(p.ball,previous.ball)
      if(ms<=35)early=Math.max(early,grip)
      if(ms>=50&&ms<=100)late=Math.max(late,grip)
      // Permit a deeper crouch, but prevent a second collapse as
      // the trailing leg comes up behind the pitcher.
      if(ms>=100)assert.ok(flex(p,'lead')<flex(release,'lead')+20,profile.name+' at '+ms)
      previous=p
    }
    assert.ok(late<early*.9,profile.name)
  }
})
