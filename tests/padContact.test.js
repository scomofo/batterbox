import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Mesh,stride} from '../src/mesh.js'
import {makePitch} from '../src/physics.js'
import {pitcherFrame,buildPitcher} from '../src/pitcher.js'
import {throwingHand} from '../src/moundArms.js'
import {MAJORS} from '../src/roster.js'
import {PitchView} from '../src/scene.js'

test('the standard grip follows each named delivery through release at both levels of detail',()=>{
  const mesh=new Mesh(),v=mesh.vertices
  for(const {motion,height,armSlot,hand,pitches,releaseFit} of MAJORS){
    const stock=pitches.find(({id})=>id!=='knuckleball'&&id!=='cutter')
    const pitch=makePitch({...stock,motion,hand,armSlot,stature:height/72,
      releaseFit:releaseFit&&{...releaseFit,slot:armSlot},
      seed:.42,target:{x:0,y:0}})
    for(const h of [900,3600]){
      const view=Object.assign(new PitchView(),{w:h*16/9,h})
      view.configure({camera:'Plate'},pitch)
      const at=ms=>pitcherFrame(view,{pitch,t:ms/1000},0).p
      const pose=at(-5)
      assert.ok(pose.cover)
      assert.equal(pose.handDetail,h===3600)
      buildPitcher(mesh,pose)
      assert.ok(mesh.count*stride<=v.length&&mesh.elements<=mesh.indices.length)
      for(const ms of [-10,-1,0,1,3,6,15]){
        const p=at(ms),center=ms<0?p.ball:p.departing
        mesh.clear()
        throwingHand(mesh,p)
        let gap=Infinity
        for(let i=0;i<mesh.count*stride;i+=stride){
          if(v[i+9]!==1)continue
          const d=Math.hypot(v[i]-center.x,v[i+1]-center.y,v[i+2]-center.z)
          gap=Math.min(gap,d-p.radius)
        }
        const label=motion+' '+h+'p at '+ms+' ms, gap '+gap
        assert.ok(gap>-.03,label)
        if(ms<=0)assert.ok(gap<.06,label)
        if(ms===15)assert.ok(gap>.08,label)
      }
    }
  }
})
