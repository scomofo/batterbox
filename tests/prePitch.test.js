import { test } from 'node:test'
import assert from 'node:assert/strict'
import { hitterPose } from '../src/hitterPose.js'
import { delivery } from '../src/delivery.js'
import { makePitch } from '../src/physics.js'
import { add, dot, length, sub, unit } from '../src/mesh.js'

const distance=(a,b)=>length(sub(a,b))
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' vs '+b)

test('both batters reset the hands without slipping a cleat or touching the helmet',()=>{
  for(const batter of ['L','R']){
    const game={t:-1,settings:{batter,boxIn:3,boxUp:-5}}
    const first=hitterPose(game).world
    let previous=first,closed=false,dip=0
    for(let now=0;now<=18000;now+=20){
      const p=hitterPose(game,now),w=p.world
      for(const foot of ['leadAnkle','trailHeel'])near(distance(first[foot],w[foot]),0)
      for(const side of ['lead','trail']){
        const elbow=w[side+'Elbow']
        near(distance(w[side+'Shoulder'],elbow),13)
        near(distance(w[side+'Wrist'],elbow),11.5)
      }
      const shaft=unit(sub(w.tip,w.knob))
      const along=Math.max(0,Math.min(33,dot(sub(w.head,w.knob),shaft)))
      assert.ok(distance(w.head,add(w.knob,shaft,along))>7)
      assert.ok(distance(previous.tip,w.tip)<.64,'Barrel jump at '+now)
      near(distance(w.knob,w.tip),33)
      closed||=p.blink>.96
      dip=Math.max(dip,p.tilt)
      previous=w
    }
    assert.ok(closed&&dip>.21)
  }
})

test('the pitcher takes a sign and checks the grip with both hands together',()=>{
  for(const coach of [false,true]){
    const at=idle=>delivery(-Infinity,{idle,coach})
    const stance=at(0)
    let previous=stance,closed=false
    for(let ms=0;ms<=21600;ms+=20){
      const p=at(ms/1000)
      for(const leg of ['lead','drive']){
        for(const joint of ['Ankle','Toe'])near(distance(p[leg+joint],stance[leg+joint]),0)
        near(distance(p[leg+'Hip'],p[leg+'Knee']),17.9)
        near(distance(p[leg+'Knee'],p[leg+'Ankle']),17.7)
      }
      near(distance(p.glove,p.ball),2)
      assert.equal(p.holdingBall,false)
      assert.ok(distance(p.glove,previous.glove)<.32)
      closed||=p.blink>.96
      previous=p
    }
    assert.ok(closed)
    assert.ok(at(1.37).idleLift<-6)
    assert.ok(at(3.65).glove.y>stance.glove.y+2)
  }
})

test('the wall clock cannot change the load, release or live tracking',()=>{
  const settings={batter:'R'}
  const pitch=makePitch({seed:.32,target:{x:-6,y:3}})
  for(const t of [-.51,-.4,-.18,0,.15,.34,pitch.duration]){
    const game={pitch,t,settings}
    const h=hitterPose(game),p=delivery(t)
    for(const idle of [.7,2.304,3.7,4.08,5.57,7.79]){
      const live=hitterPose(game,idle*1000),arm=delivery(t,{idle})
      assert.deepEqual(live.world,h.world)
      for(const part of ['glove','ball','head','wrist','hip'])assert.deepEqual(arm[part],p[part])
      for(const pose of [live,arm]){
        assert.ok(pose.breath===0)
        assert.equal(pose.blink,0)
      }
    }
  }
})
