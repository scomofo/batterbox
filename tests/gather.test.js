import {test} from 'node:test'
import assert from 'node:assert/strict'
import {delivery} from '../src/delivery.js'
import {add,cross,dot,length,lerp,sub,unit} from '../src/mesh.js'
import {MAJORS} from '../src/roster.js'
import {pitchingSole as sole} from '../src/cleats.js'

const profiles=[{},{coach:true},...MAJORS.filter(p=>p.motion)]
const ryan=MAJORS.find(p=>p.motion==='ryan')

test('each knee bends along its own cleat from the sign through the reset',()=>{
  for(const profile of profiles)for(const t of [-Infinity,1.5]){
    const p=delivery(t,profile)
    for(const leg of ['drive','lead']){
      const a=sub(p[leg+'Knee'],p[leg+'Hip']),b=sub(p[leg+'Ankle'],p[leg+'Knee'])
      const plane=unit(cross(a,b))
      const label=(p.motion??'stock')+' '+leg
      // A side-on set and a square stance need different bend planes.
      assert.ok(dot(plane,p[leg+'Right'])>Math.cos(16*Math.PI/180),label+' knee twists out')
      const bend=dot(unit(a),unit(b))
      assert.ok(bend>Math.cos(42*Math.PI/180)&&bend<.99,label+' squat or locked knee')
    }
  }
})

test('the rocker and pivot always leave a set of spikes on the mound',()=>{
  function height(p,leg){
    const foot=p[leg+'Ankle'],toe=p[leg+'Toe'],up=cross(toe,p[leg+'Right'])
    return foot.y+.07*foot.z+Math.min(sole.ball*toe.y-3*up.y,
      sole.front*toe.y-sole.frontDepth*up.y,sole.tip*toe.y-sole.tipDepth*up.y)
  }
  for(const profile of profiles){
    const first=Math.round(delivery(-Infinity,profile).t*1000)
    for(let ms=first;ms<=-300;ms+=5){
      const p=delivery(ms/1000,profile)
      assert.ok(Math.min(height(p,'drive'),height(p,'lead'))<.1,p.motion+' airborne at '+ms)
    }
  }
})

test('Ryan rocks back over a narrow base, gathers tall, then reaches low down the slope',()=>{
  const at=t=>delivery(t,ryan)
  for(let ms=-2160;ms<=-1200;ms+=5){
    const p=at(ms/1000)
    assert.ok(Math.abs(p.driveKnee.x-p.driveAnkle.x)<2)
    assert.ok(Math.abs(p.leadKnee.x-p.leadAnkle.x)<2)
  }
  const loop=at(-1.32)
  assert.ok(at(-1.61).glove.y>loop.head.y+10)
  assert.ok(loop.glove.z<loop.head.z-9&&loop.glove.y<loop.head.y)
  assert.ok(loop.gloveElbow.y>loop.head.y&&loop.elbow.y>loop.head.y)
  assert.ok(Math.abs(length(sub(loop.glove,loop.ball))-2)<1e-6)
  const rock=at(-1.18),gather=at(-.78),tuck=at(-.675),reach=at(-.31)
  assert.ok(rock.leadAnkle.z<rock.driveAnkle.z)
  assert.ok(Math.abs(gather.hip.x-gather.driveAnkle.x)<2)
  assert.ok(Math.abs(gather.hip.z-gather.driveAnkle.z)<2)
  assert.ok(tuck.leadKnee.y>tuck.hip.y+13&&tuck.leadAnkle.x>gather.leadAnkle.x+4)
  assert.ok(tuck.leadKnee.z>tuck.glove.z+6)
  assert.ok(reach.leadAnkle.y<7&&reach.leadAnkle.z>33&&Math.abs(reach.leadToe.y)<.1)
  assert.ok(reach.driveAnkle.x-reach.driveKnee.x<6)
})

test('the lifted thigh clears the glove arm between joints, including the peak of the kick',()=>{
  for(const profile of profiles)for(let ms=-1350;ms<=-275;ms+=5){
    const p=delivery(ms/1000,profile)
    if(p.leadKnee.y<p.hip.y-6)continue
    for(const [a,b] of [[p.gloveShoulder,p.gloveElbow],[p.gloveElbow,p.gloveWrist],[p.gloveWrist,p.glove]]){
      const axis=sub(b,a)
      for(let i=2;i<=10;i++){
        const thigh=lerp(p.leadHip,p.leadKnee,i/10)
        const u=Math.max(0,Math.min(1,dot(sub(thigh,a),axis)/dot(axis,axis)))
        assert.ok(length(sub(thigh,add(a,axis,u)))>5,p.motion+' at '+ms)
      }
    }
  }
})

test('the throwing arm stays on its side of the chest during the gather',()=>{
  for(const profile of profiles){
    const start=Math.round(delivery(-Infinity,profile).t*1000)
    for(let ms=start;ms<0;ms+=5){
      const p=delivery(ms/1000,profile)
      if(p.holdingBall)break
      const at=(profile.motion??'stock')+' at '+ms+' ms'
      const pocket=sub(p.glove,p.chest),front=cross(p.shoulders,p.spine)
      assert.ok(dot(sub(p.elbow,p.chest),p.shoulders)<0,'elbow crossed the sternum '+at)
      if(p.pullover){
        // During a pullover, check the entire forearm against the head.
        for(const [elbow,hand] of [[p.elbow,p.ball],[p.gloveElbow,p.glove]]){
          const axis=sub(hand,elbow)
          const u=Math.max(0,Math.min(1,dot(sub(p.head,elbow),axis)/dot(axis,axis)))
          assert.ok(length(sub(p.head,add(elbow,axis,u)))>7,'arm hit the cap '+at)
        }
      }else assert.ok(dot(pocket,front)>6,'glove behind the torso '+at)
      assert.ok(length(sub(p.gloveWrist,p.leadKnee))>4.5,'glove cuff hit the knee '+at)
      assert.ok(length(sub(p.gloveElbow,p.leadKnee))>5,'elbow hit the knee '+at)
    }
  }
})

test('the overhead pump clears the brim without pushing both hands out',()=>{
  for(const [motion,t] of [['ryan',-1.14],['maddux',-1.45]]){
    const p=delivery(t,profiles.find(q=>q.motion===motion))
    assert.ok(p.glove.y>p.head.y+6)
    assert.ok(dot(sub(p.glove,p.chest),cross(p.shoulders,p.spine))<10)
    assert.ok(Math.abs(length(sub(p.glove,p.ball))-2)<1e-6)
  }
})

test('the ball comes out on the pocket side at the hand break',()=>{
  for(const profile of profiles){
    const start=Math.round(delivery(-Infinity,profile).t*1000)
    for(let ms=start;ms<0;ms+=5){
      const p=delivery(ms/1000,profile)
      if(!p.holdingBall)continue
      const offset=sub(p.glove,p.ball)
      if(length(offset)>5)break
      assert.ok(length(offset)>2&&dot(offset,p.gloveBack)>0,profile.motion+' at '+ms+' ms')
    }
  }
})
