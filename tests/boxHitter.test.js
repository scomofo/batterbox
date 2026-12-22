import { battingSole as sole } from '../src/cleats.js'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {hitterPose,rearSpike} from '../src/hitterPose.js'
import {solePoint} from '../src/sculptLegs.js'
import {PitchView} from '../src/scene.js'

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' vs '+b)
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)

test('the entire load and pivot move in the box before left-right mirroring',()=>{
  for(const batter of ['R','L'])for(const boxUp of [-12,8])for(const boxIn of [-8,8]){
    const sign=batter==='R'?1:-1
    for(const t of [-1,0,.3,.4,.53,1.6]){
      const pose=(x,z)=>hitterPose({
        settings:{batter,boxIn:x,boxUp:z},
        pitch:{duration:.4,target:{x:0,y:0}},t,
        swing:t>=.28?{x:x*sign,y:0,time:.4}:null,connects:false
      })
      const original=pose(0,0),moved=pose(boxIn,boxUp)
      assert.equal(moved.mirror,batter==='L')
      for(const [key,a] of Object.entries(original.world)){
        const b=moved.world[key]
        near(b.x,a.x+boxIn)
        near(b.z,a.z+boxUp)
        near(b.y,a.y)
      }
      const toe=solePoint(moved,false)(sole.front,sole.depth,0)
      near(toe.x,rearSpike.x+boxIn)
      near(toe.z,rearSpike.z+boxUp)
      near(toe.y,rearSpike.y)
    }
  }
})

test('the barrel meets the pitch on the shifted swing plane in both plate cameras',()=>{
  for(const batter of ['R','L'])for(const camera of ['Plate','Calibrated']){
    for(const [boxIn,boxUp] of [[-8,-12],[8,8],[-8,8],[8,-12]]){
      for(const [x,y] of [[-8,11],[8,-11],[0,0]]){
        const settings={batter,camera,boxIn,boxUp,screenWidth:60,eyeDistance:65}
        const time=.4-boxUp/1500,sign=batter==='R'?1:-1
        const contactPoint={x,y,z:boxUp/12,time}
        const pitch={duration:.4,release:{z:54.5},target:{x:x+.35,y:y-.5},contactPoint}
        const swing={x,y,time:time+.022}
        const p=hitterPose({settings,pitch,swing,t:time,connects:true})
        near(p.tau,0)
        near(p.world.sweet.z,boxUp)
        near(p.world.sweet.x*sign,x)
        near(distance(p.world.knob,p.world.tip),33)
        for(const side of ['lead','trail']){
          const span=(a,b)=>distance(p.world[side+a],p.world[side+b])
          near(span('Shoulder','Elbow'),13)
          near(span('Wrist','Elbow'),11.5)
          near(span('Hip','Knee'),17.8)
          near(span('Ankle','Knee'),16.4)
        }
        const view=Object.assign(new PitchView(),{w:1280,h:720})
        view.configure(settings,pitch)
        const ball=view.project(contactPoint,pitch)
        near(view.center.x+sign*p.sweet.x*view.scale,ball.x)
        near(view.center.y+p.sweet.y*view.scale,ball.y+.65*p.sweet.k*view.scale)
      }
    }
  }
})
