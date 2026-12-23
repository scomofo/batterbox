import { test } from 'node:test'
import assert from 'node:assert/strict'
import { swingPose, plateScale } from '../src/swing.js'
import { gripPose, buildGrip } from '../src/grip.js'
import { Mesh, stride, add, sub, dot, unit } from '../src/mesh.js'
import { flightClock, flightEnd, flightPoint, grounder, playDistance } from '../src/flight.js'
import { evaluateSwing, makePitch } from '../src/physics.js'
import { trajectory } from '../src/trajectory.js'
import { PitchView } from '../src/scene.js'
import { barrel } from '../src/practice.js'

function viewport(w=1280,h=720) {
  const portrait=w/h<.95
  return {w,h,center:{x:w/2,y:h*(portrait?.545:.653)},scale:Math.min(h*(portrait?.0094:.0103),w*.018)}
}

const close=(actual,expected,tolerance=.0001)=>assert.ok(Math.abs(actual-expected)<tolerance,actual+' vs '+expected)

test('the first-person load follows the batter and mirrors on the other side',()=>{
  const view=Object.assign(new PitchView(),{w:1280,h:720})
  function load(batter,boxIn,boxUp){
    const settings={batter,boxIn,boxUp,camera:'Eyes'}
    view.configure(settings)
    return swingPose(view,{settings,t:-1},0)
  }
  for(const boxUp of [-12,0,8]){
    const away=load('R',-8,boxUp),near=load('R',8,boxUp)
    assert.ok(near.x>away.x)
    close(near.x+load('L',8,boxUp).x,view.w)
    close(away.x+load('L',-8,boxUp).x,view.w)
  }
  assert.ok(load('R',0,-12).len>load('R',0,8).len)
})

test('first-person hits and misses pass through their own depth with a rigid grip',()=>{
  const view=Object.assign(new PitchView(),{w:1280,h:720})
  for(const batter of ['R','L'])for(const boxIn of [-8,8])for(const boxUp of [-12,8]){
    const settings={batter,boxIn,boxUp,camera:'Eyes'}
    const pitch=makePitch({...settings,id:'curveball',seed:.5})
    const point=pitch.contactPoint
    view.configure(settings,pitch)
    for(const mode of ['Simple','Hard']){
      const aim={x:(batter==='R'?1:-1)*boxIn,y:-18}
      const swing={time:point.time+.02,...barrel(pitch,mode,aim),batter}
      const result=evaluateSwing(pitch,swing)
      assert.equal(result.contact,mode==='Simple')
      const t=result.contact?point.time:swing.time
      const pose=swingPose(view,{settings,pitch,swing,result,t},0)
      const target=result.contact?pitch.position(t):{...aim,z:point.z}
      const marker=view.project(target,pitch)
      close(pose.sweet.x,marker.x)
      close(pose.sweet.units*1.45,marker.r)
      if(result.contact){
        assert.ok(pose.sweet.y>marker.y&&pose.sweet.y<marker.y+marker.r)
        const start=flightPoint(view,pitch,result,0)
        for(const key of ['x','y','r'])close(start[key],marker[key])
      }else close(pose.sweet.y,marker.y)
      for(let ms=-90;ms<=180;ms+=5){
        const p=swingPose(view,{settings,pitch,swing,result,t:t+ms/1000},0)
        const {arms}=gripPose(p,view.w,view.h,batter==='R'?-1:1)
        const gap=sub(arms[1].center,arms[0].center)
        close(Math.hypot(gap.x,gap.y,gap.z),3.41)
        for(const arm of arms)assert.ok(dot(arm.fore,unit(sub(arm.center,arm.wrist)))>Math.cos(.53))
      }
    }
  }
})

test('the contact patch and batted ball meet at the projected plate on both sides',()=>{
  for(const view of [viewport(),viewport(390,844),viewport(844,390)]){
    for(const batter of ['R','L']){
      for(const [x,y] of [[-7,9],[0,0],[8,-9]]){
        const pitch=makePitch({target:{x,y}})
        for(const timing of [-.04,0,.02]){
          const swing={time:pitch.duration+timing,x,y:y-1,attack:8,batter}
          const result=evaluateSwing(pitch,swing)
          assert.ok(result.contact)
          const pose=swingPose(view,{pitch,swing,result,settings:{batter},t:pitch.duration},0)
          const pt=flightPoint(view,pitch,result,0)
          close(pt.x,view.center.x+x*view.scale)
          close(pt.y,view.center.y-y*view.scale)
          close(pose.sweet.x,pt.x)
          assert.ok(pose.sweet.y>=pt.y&&pose.sweet.y-pt.y<pt.r)
          close(pt.r,1.45*plateScale(view))
          assert.ok(pose.width<pt.r*2&&pose.width>pt.r*1.7)
        }
      }
    }
  }
})

test('the bat turns through contact continuously, with both hands on its axis',()=>{
  const pitch=makePitch()
  for(const view of [viewport(),viewport(390,844)]){
    const game={pitch,swing:{time:pitch.duration,x:0,y:0,attack:8},connects:true}
    let prev
    for(let i=-119;i<300;i++){
      game.t=pitch.duration+i/1000
      const [right,left]=['R','L'].map(batter=>swingPose(view,{...game,settings:{batter}},1000+i))
      close(right.x+left.x,view.w)
      close(right.tip.x+left.tip.x,view.w)
      close(right.tip.y,left.tip.y)
      assert.ok(right.len>0&&right.width>0)
      if(prev)assert.ok(Math.hypot(prev.x-right.tip.x,prev.y-right.tip.y)<view.h*.04)
      prev=right.tip
      for(const hand of right.hands){
        const dx=hand.x-right.x,dy=hand.y-right.y
        close(dx*Math.cos(right.a)+dy*Math.sin(right.a),0)
        assert.ok(Math.hypot(dx,dy)<right.len*.30)
      }
    }
  }
})

test('lead hand stays at the knob and the palms oppose each other through contact',()=>{
  for(const view of [viewport(),viewport(390,844)]){
    for(const [x,y] of [[-7,9],[0,0],[8,-9]]){
      for(const delta of [-.35,-.08,-.01,0,.018,.056,.14]){
        const frames=['R','L'].map(batter=>{
          const target={x:batter==='R'?x:-x,y}
          const pitch=makePitch({target,hand:batter})
          const swing={time:pitch.duration,...target,attack:8}
          const pose=swingPose(view,{pitch,swing,connects:true,settings:{batter},t:pitch.duration+delta},0)
          const frame=gripPose(pose,view.w,view.h,batter==='R'?-1:1)
          const [lead,trail]=frame.arms
          assert.equal(trail.hand,batter)
          assert.notEqual(lead.hand,batter)
          assert.equal(lead.palm,1)
          assert.equal(trail.palm,-1)
          if(delta<=.018)close(frame.turn,0)
          else assert.ok(frame.turn>0)
          const normal=arm=>(arm.y-arm.centerY)*Math.cos(frame.angle)-(arm.x-arm.centerX)*Math.sin(frame.angle)
          if(delta===0){
            assert.ok(normal(lead)<0 && normal(trail)>0)
            // In the local camera frame the elbows come from below and
            // bracket the grip. Both sleeves used to point the same way.
            for(const arm of [lead,trail]){
              assert.ok(arm.shoulder.y>view.h)
              assert.ok(arm.elbow.y>arm.y)
            }
            assert.ok(lead.elbow.x<lead.x && trail.elbow.x>trail.x)
            assert.ok(trail.shoulder.x>lead.shoulder.x)
            if(x===0)assert.ok(lead.centerX>0 && trail.centerX<view.w/2)
            const knobX=batter==='R'?pose.x:view.w-pose.x
            const distance=arm=>Math.hypot(arm.centerX-knobX,arm.centerY-pose.y)
            assert.ok(distance(lead)<distance(trail))
          }
          return frame
        })
        // Both poses are in local coordinates before the lefty canvas flip.
        for(const i of [0,1]){
          close(frames[0].arms[i].x,frames[1].arms[i].x)
          close(frames[0].arms[i].y,frames[1].arms[i].y)
          for(const joint of ['elbow','shoulder']){
            close(frames[0].arms[i][joint].x,frames[1].arms[i][joint].x)
            close(frames[0].arms[i][joint].y,frames[1].arms[i][joint].y)
          }
        }
      }
    }
  }
})

test('the shoulders stay under the viewer and neither arm stretches on a hit or miss',()=>{
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)
  for(const view of [viewport(),viewport(1680,1050),viewport(2520,1080),viewport(1024,768)]){
    for(const batter of ['R','L']){
      const side=batter==='R'?-1:1
      for(const [x,y,attack] of [[-10,12,35],[0,0,8],[10,-13,-19],[15,18,35],[-15,-18,-19]]){
        const aim={x:x*side,y}
        const pitch=makePitch({target:Math.abs(x)>10?{x:0,y:0}:aim})
        const swing={time:pitch.duration,...aim,attack,batter}
        const result=evaluateSwing(pitch,swing)
        assert.equal(result.contact,Math.abs(x)<=10)
        for(let ms=-124;ms<=300;ms+=4){
          const t=pitch.duration+ms/1000
          const pose=swingPose(view,{pitch,swing,result,t,settings:{batter}},1000+ms)
          const {arms,axis,lens}=gripPose(pose,view.w,view.h,side)
          assert.ok(arms[0].joints.shoulder.x<0 && arms[1].joints.shoulder.x>0)
          close(distance(arms[0].center,arms[1].center),3.41)
          assert.ok(dot(arms[0].back,arms[1].back)<-.94)
          // The hands define the same shaft the game draws, even when
          // the barrel points away and the hands overlap on screen.
          const knob=add(arms[0].center,axis,-2.35)
          for(const [p,screen] of [[knob,pose],[add(knob,axis,33),pose.tip]]){
            if(!screen)continue
            close(lens.x-side*p.x*lens.f/p.z,screen.x)
            close(lens.y+p.y*lens.f/p.z,screen.y)
          }
          for(const arm of arms){
            close(distance(arm.center,arm.wrist),2.72)
            close(dot(axis,arm.back),0)
            assert.ok(dot(arm.fore,unit(sub(arm.center,arm.wrist)))>Math.cos(.53))
            const {shoulder,elbow,wrist}=arm.joints
            close(distance(shoulder,elbow),12.75)
            close(distance(elbow,wrist),11)
            assert.ok(Number.isFinite(arm.theta) && wrist.z>0)
          }
          if(ms===0 && x===0){
            const y=(arms[0].centerY+arms[1].centerY)/2
            assert.ok(y>view.h*.82 && y<view.h)
            assert.ok(arms.every(arm=>arm.elbow.y>view.h))
          }
        }
      }
    }
  }
})

test('both sleeves extend below the picture through high inside swings',()=>{
  const view=viewport(),mesh=new Mesh()
  for(const [x,y] of [[-10,13],[-15,18]]){
    const pitch=makePitch({target:{x,y}})
    const swing={time:pitch.duration,x,y,attack:35}
    for(const ms of [-10,0,20,45,76]){
      const pose=swingPose(view,{pitch,swing,connects:true,t:pitch.duration+ms/1000,settings:{batter:'R'}},0)
      const frame=gripPose(pose,view.w,view.h,-1)
      const {vertices:v,count}=buildGrip(mesh,frame)
      const sleeves=[]
      for(let i=0;i<count*stride;i+=stride){
        assert.ok(Number.isFinite(v[i]+v[i+1]+v[i+2])&&v[i+2]>0)
        if(v[i+9]!==0)continue // cloth
        if(!i||v[i-stride+9]!==0)sleeves.push(-Infinity)
        const y=frame.lens.y+v[i+1]*frame.lens.f/v[i+2]
        sleeves[sleeves.length-1]=Math.max(sleeves.at(-1),y)
      }
      assert.equal(sleeves.length,2)
      assert.ok(sleeves.every(y=>y>view.h))
    }
  }
})

test('the grip stays stacked and leads a low extension before the barrel wraps',()=>{
  const view=viewport(1920,1080)
  const pitch=makePitch()
  for(const batter of ['R','L']){
    const swing={time:pitch.duration,x:0,y:0,attack:8,batter}
    const poseAt=ms=>swingPose(view,{pitch,swing,connects:true,t:pitch.duration+ms/1000,settings:{batter}},0)
    const impact=poseAt(0), extension=poseAt(65)
    for(let ms=-120;ms<=150;ms++){
      const pose=poseAt(ms)
      const [a,b]=pose.hands
      assert.ok(Math.hypot(a.x-b.x,a.y-b.y)<2*(a.units+b.units))
      if(ms<42)close(pose.wristRoll,0)
    }
    const direction=batter==='R'?1:-1
    assert.ok(direction*(extension.tip.x-extension.x)<0)
    assert.ok(direction*(extension.x-impact.x)>0)
    assert.ok(Math.abs(extension.tip.y-impact.tip.y)<view.h*.06)
    assert.ok(extension.len<impact.len*.65)
    assert.ok(poseAt(115).tip.y<extension.tip.y)
  }
})

test('model 3 replays keep the straight 45 degree ray on the third-base line',()=>{
  const view=viewport()
  const pitch=makePitch({contactModel:3})
  for(const angle of [-52,-45,-25,0,25,45,52]){
    const result=evaluateSwing(pitch,{time:pitch.duration+angle/750})
    close(result.sprayAngle,angle)
    assert.equal(result.fair,Math.abs(angle)<=45)
    for(const fraction of [.2,.6,1]){
      const t=fraction*result.flightTime
      const world=result.flight(t)
      close(Math.atan2(world.x/12,world.z)*180/Math.PI,angle)
      if(grounder(result)){
        // For a chop, follow the ground shadow through the painted part
        // of the line, beyond the batter's box. Measure against the park
        // image itself: at x=10, 120, 250 the chalk is at y=412,476,555.
        const pt=flightPoint(view,pitch,result,result.flightTime+.15*fraction)
        const delta=pt.ground-(405.5+.596*pt.x)
        if(angle===-45)close(delta,0,2)
        else assert.equal(delta<0,result.fair)
        continue
      }
      const p=flightPoint(view,pitch,result,t)
      const chalk=(.987-p.ground/view.h)*view.w*.566/.482
      const lateral=Math.abs(p.x-view.w/2)
      if(Math.abs(angle)===45)close(lateral,chalk)
      else assert.equal(lateral<chalk,result.fair)
    }
  }
})

test('on-field, replay and chart agree on a lineout, a wall strike and a home run',()=>{
  const pitch=makePitch()
  const hit=(time,y=0)=>evaluateSwing(pitch,{time:pitch.duration+time,x:0,y,attack:8})
  const liner=hit(.001), wall=hit(.008), homer=hit(0,-1)
  assert.equal(liner.outcome,'Lineout')
  assert.equal(wall.outcome,'Double')
  assert.equal(homer.outcome,'Home run')
  assert.equal(playDistance(wall),Math.round(wall.wallDistance))
  assert.ok(playDistance(wall)<wall.distance)
  const view=viewport()
  for(const r of [liner,wall,homer]){
    const end=flightEnd(r)
    for(const replay of [true,false]){
      let prev=-1, atWall=0
      for(let i=0;i<1000;i++){
        const {time,finished}=flightClock(r,i*.02,replay)
        assert.ok(time>=prev&&time<=end)
        if(time===r.wallTime)atWall++
        prev=time
        if(finished)break
      }
      close(prev,end)
      if(r.clearsWall)assert.ok(atWall>=20)
    }
    if(r.wallTime){
      const point=flightPoint(view,pitch,r,r.wallTime)
      close(point.high,r.heightAtWall)
      close(point.d,r.wallCarry)
      assert.equal(point.y<view.h*.48,r.clearsWall)
    }
    const chart=trajectory(pitch,r)
    assert.ok(!/Infinity|NaN/.test(chart))
    assert.ok(chart.includes(playDistance(r)+' ft in '+end.toFixed(2)+' s'))
  }
})
