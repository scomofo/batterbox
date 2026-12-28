import {test} from 'node:test'
import assert from 'node:assert/strict'
import {hitterPose,rearSpike} from '../src/hitterPose.js'
import {stances} from '../src/presentation.js'
import {add,dot,length,sub,unit} from '../src/mesh.js'
import {makePitch} from '../src/physics.js'
import {swingPose} from '../src/swing.js'
import {solePoint} from '../src/sculptLegs.js'
import {battingSole} from '../src/cleats.js'

const distance=(a,b)=>length(sub(a,b))
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' vs '+b)
const pitch=makePitch({target:{x:0,y:0},seed:.5})
const at=(stance,t,batter='R',now=0)=>hitterPose({settings:{stance,batter},pitch,t},now)

test('the open hitter steps toward the plate and high hands has a short kick',()=>{
  for(const side of ['R','L']){
    const balanced=at('Balanced',-1,side),open=at('Open',-1,side),high=at('High hands',-1,side)
    assert.deepEqual(at(undefined,-1,side),balanced)
    assert.ok(open.world.leadAnkle.x<balanced.world.leadAnkle.x-6)
    assert.ok(open.hips>balanced.hips+.2&&open.frontYaw>balanced.frontYaw+.25)
    assert.ok(high.world.leadHand.y<balanced.world.leadHand.y-3)
    assert.ok(high.world.leadHand.y<open.world.leadHand.y-5)
    assert.ok(at('High hands',.03,side).lift<at('Balanced',.03,side).lift-.25)
  }
})

test('each stance plants without sliding and clears the helmet throughout the load',()=>{
  for(const stance of stances){
    const idle=at(stance,-1)
    let toe
    for(let ms=-900;ms<430;ms+=5){
      const p=at(stance,ms/1000,'R',ms+900),w=p.world
      const axis=unit(sub(w.tip,w.knob))
      const along=Math.max(0,Math.min(33,dot(sub(w.head,w.knob),axis)))
      assert.ok(distance(w.head,add(w.knob,axis,along))>7)
      close(distance(w.knob,w.tip),33)
      if(ms<-310)close(distance(w.leadAnkle,idle.world.leadAnkle),0)
      for(const side of ['lead','trail']){
        const span=(a,b)=>distance(w[side+a],w[side+b])
        close(span('Elbow','Shoulder'),13)
        close(span('Elbow','Wrist'),11.5)
        close(span('Hip','Knee'),17.8)
        close(span('Knee','Ankle'),16.4)
      }
      const spike=lead=>solePoint(p,lead)(battingSole.front,battingSole.depth,0)
      close(distance(spike(false),rearSpike),0)
      const front=spike(true)
      if(ms>=100&&front.y>=rearSpike.y-1e-7)toe??=front
      if(toe)close(distance(toe,front),0)
    }
    assert.ok(toe)
    close(distance(at(stance,1.2).world.leadAnkle,idle.world.leadAnkle),0)
  }
})

test('all setups arrive at the same impact pose in both camera rigs and contact modes',()=>{
  const view={w:1366,h:768,scale:7.91,center:{x:683,y:502},behind:false}
  for(const batter of ['R','L'])for(const swept of [false,true]){
    const swing={time:pitch.duration,x:0,y:0,batter,swept,attack:8,batMph:74}
    let body,bat
    for(const stance of stances){
      const game={pitch,swing,t:swing.time,settings:{stance,batter}}
      const world=hitterPose(game).world,closeup=swingPose(view,game,0)
      body??=world
      bat??=closeup
      assert.deepEqual(world,body)
      assert.deepEqual(closeup,bat)
    }
  }
})

test('the follow-through carries the hands higher on a steeper attack',()=>{
  function finish(attack){
    const swing={time:pitch.duration,x:0,y:0,batter:'R',attack}
    return hitterPose({pitch,t:swing.time+.222,swing,settings:{batter:'R'}}).world
  }
  const upper=finish(28),lower=finish(-12)
  assert.ok(upper.leadHand.y<lower.leadHand.y-2)
  close(distance(upper.leadAnkle,lower.leadAnkle),0)
  close(distance(upper.trailHeel,lower.trailHeel),0)
})
