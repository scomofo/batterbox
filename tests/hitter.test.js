import { test } from 'node:test'
import assert from 'node:assert/strict'
import { hitterPose,cleatPose,rearSpike,projectHitter } from '../src/hitterPose.js'
import { makePitch,evaluateSwing } from '../src/physics.js'
import { flightPoint } from '../src/flight.js'
import { defaults } from '../src/practice.js'
import { swingPose } from '../src/swing.js'
import { gripPose } from '../src/grip.js'
import { add,dot,unit,sub } from '../src/mesh.js'

const view={w:1280,h:720,center:{x:640,y:720*.653},scale:720*.0103,behind:true}
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)
const close=(a,b,eps=.00001)=>assert.ok(Math.abs(a-b)<eps,a+' vs '+b)
function setup(batter,x,y,delay=0,attack=8){
  const pitch=makePitch({target:{x,y}})
  const swing={time:pitch.duration+delay,x,y,attack,batter}
  const result=evaluateSwing(pitch,swing)
  return {settings:{...defaults,batter},pitch,swing,result,connects:result.contact,t:pitch.duration}
}

test('behind home plate is the default and both boxes line up with the ball at impact',()=>{
  assert.equal(defaults.camera,'Plate')
  for(const batter of ['R','L'])for(const delay of [-.038,0,.04]){
    for(const [x,y] of [[-8,-10],[-7,9],[0,0],[8,10],[10,-11]]){
      const game=setup(batter,x,y,delay)
      const p=hitterPose(game),sign=p.mirror?-1:1
      const ball=flightPoint(view,game.pitch,game.result,0)
      assert.ok(game.result.contact)
      assert.equal(p.mirror,batter==='L')
      assert.ok(p.hip.x<-25)
      close(view.center.x+sign*p.sweet.x*view.scale,ball.x)
      assert.ok(Math.abs(view.center.y+p.sweet.y*view.scale-ball.y)<ball.r)
      close(ball.r,view.scale*1.45)
    }
  }
})

test('the loaded bat clears the helmet and stays in frame through the waggle and leg lift',()=>{
  for(const batter of ['R','L']){
    const game=setup(batter,0,0)
    game.swing=game.result=null
    for(const t of [-1,-.42,-.24,0,.2])for(let now=0;now<2200;now+=50){
      const pose=hitterPose({...game,t},now)
      const {tip,knob,head,trailHand,trailShoulder}=pose.world
      const axis=unit(sub(tip,knob))
      const along=Math.max(0,Math.min(33,dot(sub(head,knob),axis)))
      assert.ok(distance(head,add(knob,axis,along))>7,'Bat clips the helmet')
      assert.ok(distance(trailHand,trailShoulder)<17,'Rear hand drifts out of the load')
      assert.ok(tip.z<knob.z,'Barrel should point back toward the catcher')
      // Allow room for the top controls at the default plate-camera scale.
      assert.ok(.622+.0103*(pose.tip.y-1.46*pose.tip.k)>.095)
    }
  }
})

test('grip, arm and leg lengths stay fixed, including low and high targets at maximum reach',()=>{
  for(const batter of ['R','L'])for(const x of [-15,-7,0,8,15])for(const y of [-18,0,18]){
    const game=setup(batter,x,y,0,y>0?35:-19)
    for(let ms=-130;ms<=400;ms+=5){
      const {world:w}=hitterPose({...game,t:game.pitch.duration+ms/1000})
      close(distance(w.knob,w.tip),33)
      close(distance(w.knob,w.leadHand),2.33)
      close(distance(w.knob,w.trailHand),5.77)
      for(const side of ['lead','trail']){
        const length=(a,b)=>distance(w[side+a],w[side+b])
        close(length('Shoulder','Elbow'),13)
        close(length('Wrist','Elbow'),11.5)
        close(length('Hip','Knee'),17.8)
        close(length('Ankle','Knee'),16.4)
      }
    }
  }
})

test('an early or late whiff keeps the pivot toe planted and finishes in the same box',()=>{
  for(const batter of ['R','L'])for(const delay of [-1,-.43,-.14,.13]){
    const game=setup(batter,0,0,delay)
    assert.equal(game.result.contact,false)
    const start=hitterPose({...game,t:-1,swing:null,result:null})
    let last
    for(let ms=-150;ms<=1280;ms+=3){
      const t=game.swing.time+ms/1000
      const p=hitterPose({...game,t,swing:ms>=-120?game.swing:null})
      const {angle,width}=cleatPose(p.pivot)
      const a=p.world.trailAnkle
      const toe={x:a.x+width*(7.6*Math.cos(angle)-2.8*Math.sin(angle)),
        y:a.y+7.6*Math.sin(angle)+2.8*Math.cos(angle),z:a.z}
      close(distance(projectHitter(toe),projectHitter(rearSpike)),0)
      assert.ok(!(p.pivot>1e-6&&p.lift>1e-6))
      assert.ok(Math.abs(p.hip.x-start.hip.x)<6)
      if(last){
        assert.ok(distance(last.world.hip,p.world.hip)<.65)
        if(ms>=300)assert.ok(distance(last.world.leadElbow,p.world.leadElbow)<2)
      }
      last=p
    }
    close(distance(start.world.hip,last.world.hip),0)
    close(distance(start.world.leadAnkle,last.world.leadAnkle),0)
  }
})

test('the hitter holds the finish on a fly, then recovers after the catch',()=>{
  const game=setup('R',0,0,.036)
  const p=t=>hitterPose({...game,t:game.t+t,resetAt:game.t+5.6})
  close(distance(p(.8).world.leadHand,p(5).world.leadHand),0)
  close(p(6.3).drive,0)
})

test('the first-person wrists stay on their sides and both gloves turn continuously',()=>{
  for(const batter of ['R','L']){
    const game=setup(batter,0,0)
    let last
    for(let ms=-120;ms<170;ms++){
      const pose=swingPose({...view,behind:false},{...game,t:game.t+ms/1000},0)
      const {arms}=gripPose(pose,view.w,view.h,batter==='R'?-1:1)
      assert.ok(arms[0].x<arms[1].x)
      arms.forEach((arm,i)=>{
        assert.ok(dot(arm.fore,unit(sub(arm.center,arm.wrist)))>Math.cos(.53))
        if(last){
          assert.ok(dot(arm.back,last[i].back)>Math.cos(.045))
          assert.ok(dot(arm.fore,last[i].fore)>Math.cos(.045))
        }
      })
      last=arms
    }
  }
})
