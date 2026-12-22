import { battingSole as sole } from '../src/cleats.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { hitterPose,cleatPose,rearSpike,projectHitter } from '../src/hitterPose.js'
import { solePoint } from '../src/sculptLegs.js'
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

test('both cuffs clear the handle through the load, swing and reset',()=>{
  for(const batter of ['R','L'])for(const [x,y] of [[-8,-11],[0,0],[8,11]]){
    const game=setup(batter,x,y)
    let previous
    for(let ms=-1200;ms<=1050;ms+=2){
      const t=game.t+ms/1000
      const {world:w}=hitterPose({...game,t,swing:ms>=-120?game.swing:null,
        result:ms>=0?game.result:null,resetAt:game.t+.51},t*1000)
      const bat=unit(sub(w.tip,w.knob))
      for(const side of ['lead','trail']){
        const wrist=w[side+'Wrist'],elbow=w[side+'Elbow']
        close(distance(wrist,w[side+'Hand']),3.16)
        // Include the far edge of the cuff and the wider knob at the handle end.
        for(const d of [0,1,2.1]){
          const p=add(wrist,unit(sub(elbow,wrist)),d)
          const along=Math.min(33,Math.max(0,dot(sub(p,w.knob),bat)))
          assert.ok(distance(p,add(w.knob,bat,along))>2,`${side} cuff meets handle at ${ms} ms`)
        }
        if(previous)assert.ok(distance(elbow,previous[side+'Elbow'])<1.65,`${side} elbow jumps at ${ms} ms`)
      }
      previous=w
    }
  }
})

test('the front knee braces through contact and the head stays down on a low outside pitch',()=>{
  for(const batter of ['R','L']){
    const game=setup(batter,0,0)
    const flex=[]
    for(let ms=-10;ms<=75;ms+=5){
      const {leadHip,leadKnee,leadAnkle}=hitterPose({...game,t:game.t+ms/1000}).world
      flex.push(Math.acos(dot(unit(sub(leadKnee,leadHip)),unit(sub(leadAnkle,leadKnee))))*180/Math.PI)
    }
    assert.ok(Math.max(...flex)-Math.min(...flex)<6)
    const low=setup(batter,batter==='R'?8:-8,-10)
    const height=ms=>hitterPose({...low,t:low.t+ms/1000}).world.head.y
    assert.ok(Math.abs(height(90)-height(10))<3)
  }
})

test('the back heel turns with the hips and the shoulders carry the swing past them',()=>{
  for(const batter of ['R','L'])for(const swept of [false,true]){
    const game=setup(batter,0,0)
    game.swing.swept=swept
    const pose=ms=>hitterPose({...game,t:game.t+ms/1000})
    const flex=(hip,knee,ankle)=>Math.acos(dot(unit(sub(knee,hip)),unit(sub(ankle,knee))))*180/Math.PI
    const load=pose(-95),drive=pose(-50),contact=pose(0),finish=pose(160),balanced=pose(380)
    assert.equal(load.pivot,0)
    assert.ok(drive.pivot>.15&&drive.pivot<.5)
    assert.ok(drive.hips-drive.turn>Math.PI/6)
    assert.ok(contact.pivot>.85&&contact.hips>contact.turn)
    const w=contact.world
    const front=flex(w.leadHip,w.leadKnee,w.leadAnkle)
    const rear=flex(w.trailHip,w.pivotKnee,w.trailHeel)
    assert.ok(front>15&&front<35&&rear>front+15)
    assert.ok(w.trailHip.y>w.leadHip.y+.6)
    assert.ok(finish.turn>finish.hips&&finish.hips>contact.hips)
    assert.ok(finish.turn>balanced.turn&&finish.hips>balanced.hips)
    close(distance(w.leadAnkle,balanced.world.leadAnkle),0)
    close(distance(solePoint(balanced,false)(sole.front,sole.depth,0),rearSpike),0)
  }
})

test('the assisted barrel responds to bat speed while meeting the same contact point',()=>{
  for(const batter of ['R','L']){
    const game=setup(batter,0,0)
    let target
    for(const batMph of [45,60,74,90]){
      game.swing.batMph=batMph
      const at=dt=>hitterPose({...game,t:game.t+dt}).world
      const barrel=w=>add(w.knob,unit(sub(w.tip,w.knob)),27)
      const mph=distance(barrel(at(-.0001)),barrel(at(.0001)))/.0002/17.6
      close(mph,batMph,3)
      target??=at(0).sweet
      close(distance(at(0).sweet,target),0)
    }
  }
})

test('wrist release keeps both cuffs clear and each hand closed around the same bat',()=>{
  for(const batter of ['R','L'])for(const swept of [false,true]){
    const sign=batter==='R'?1:-1
    for(const [x,y,attack,batMph] of [[0,0,8,74],[-9,11,15,90],[8,-12,8,60],[-15,-18,35,45]]){
      const game=setup(batter,x*sign,y,0,attack)
      Object.assign(game.swing,{swept,batMph})
      let last
      for(let ms=-120;ms<=260;ms+=2){
        const p=hitterPose({...game,t:game.t+ms/1000}),w=p.world
        const bat=unit(sub(w.tip,w.knob))
        for(const side of ['lead','trail']){
          const elbow=w[side+'Elbow'],wrist=w[side+'Wrist'],hand=w[side+'Hand']
          const fore=unit(sub(wrist,elbow))
          close(distance(hand,wrist),3.16)
          close(distance(hand,w.knob),side==='lead'?2.33:5.77)
          assert.ok(dot(fore,unit(sub(hand,wrist)))>0,side+' wrist folded back at '+ms+' ms')
          const cuff=add(wrist,fore,-2.1)
          const edge=add(w.knob,bat,Math.max(0,dot(bat,sub(cuff,w.knob))))
          assert.ok(distance(cuff,edge)>1.9,side+' cuff clipped the shaft at '+ms+' ms')
          if(last)assert.ok(dot(last[side+'Palm'],p[side+'Palm'])>.96)
        }
        last=p
      }
    }
  }
})

test('the front spikes land before the heel and both feet brace without sliding',()=>{
  for(const batter of ['R','L']){
    const game=setup(batter,0,0)
    let planted,rolled=false
    for(let ms=0;ms<=550;ms+=2){
      const p=hitterPose({...game,t:ms/1000})
      const front=solePoint(p,true),rear=solePoint(p,false)
      const toe=front(sole.front,sole.depth,0),heel=front(sole.heel,sole.depth,0)
      assert.ok(toe.y<=rearSpike.y+1e-6)
      if(toe.y>=rearSpike.y-1e-6&&ms>100){
        planted??=toe
        close(distance(toe,planted),0,.001)
        if(heel.y<rearSpike.y-.5)rolled=true
      }
      close(distance(rear(sole.front,sole.depth,0),rearSpike),0)
      if(p.pivot>.99){
        assert.ok(rear(sole.heel,sole.depth,0).y<rearSpike.y-4)
        assert.ok(rear(sole.ball,sole.depth,0).y>rearSpike.y-.3)
      }
    }
    assert.ok(rolled)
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
      const toe={x:a.x+width*(sole.front*Math.cos(angle)-sole.depth*Math.sin(angle)),
        y:a.y+sole.front*Math.sin(angle)+sole.depth*Math.cos(angle),z:a.z}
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

test('the hitter reads pitch direction after release without moving the head anchor or bat',()=>{
  for(const batter of ['R','L']){
    const settings={...defaults,batter}
    const sign=batter==='R'?1:-1
    const at=(x,y,t)=>{
      const pitch={duration:.4,position:time=>({x:x*sign,y,z:55*(1-time/.4)})}
      return hitterPose({settings,pitch,t})
    }
    assert.deepEqual(at(-11,12,0),at(11,-12,0))
    const inside=at(-11,0,.4),outside=at(11,0,.4)
    const high=at(0,12,.4),low=at(0,-12,.4)
    assert.ok(inside.look>outside.look)
    assert.ok(low.tilt>high.tilt)
    assert.ok(at(0,-12,.25).eyeY>at(0,12,.25).eyeY)
    assert.deepEqual(low.world,high.world)
    assert.deepEqual(inside.world,outside.world)
  }
})

test('a cached stride matches live pitch tracking at every sample on both sides',()=>{
  for(const batter of ['R','L'])for(const id of ['four-seam','slider','knuckleball']){
    const settings={...defaults,batter,boxIn:4,boxUp:-6}
    const pitch=makePitch({...settings,id,target:{x:6,y:-9},seed:.39})
    const duration=pitch.contactPoint.time
    for(let i=0;i<=16;i++){
      const t=duration*i/16
      const live=hitterPose({pitch,settings,t})
      const frame=hitterPose({pitch:{duration},sight:pitch.position(t),settings,t})
      assert.deepEqual(frame,live)
    }
  }
})
