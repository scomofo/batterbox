import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Mesh,stride} from '../src/mesh.js'
import {makePitch} from '../src/physics.js'
import {pitcherFrame,buildPitcher,moundPoint} from '../src/pitcher.js'
import {throwingHand} from '../src/moundArms.js'
import {MAJORS} from '../src/roster.js'
import {PitchView} from '../src/scene.js'

function standardPitch({motion,height,armSlot,hand,pitches,releaseFit}){
  const stock=pitches.find(({id})=>id!=='knuckleball'&&id!=='cutter')
  return makePitch({...stock,motion,hand,armSlot,stature:height/72,
    releaseFit:releaseFit&&{...releaseFit,slot:armSlot},
    seed:.42,target:{x:0,y:0}})
}

test('the leather reaches launch speed in side view without drifting off the grip in plate view',()=>{
  const view=Object.assign(new PitchView(),{w:1600,h:900})
  const dt=1e-7
  for(const profile of MAJORS){
    const pitch=standardPitch(profile)
    view.configure({camera:'Plate'},pitch)
    const at=t=>pitcherFrame(view,{pitch,t},0)
    const {p}=at(-dt)
    assert.ok(p.heldCenter,profile.name)
    // Compare one-sided depth velocities in inches per second. Rig Z
    // increases toward the hitter while flight Z decreases in feet.
    const incoming=(p.releaseZ-p.heldCenter.z)*pitch.stature/dt
    const outgoing=(pitch.release.z-pitch.position(dt).z)*12/dt
    assert.ok(Math.abs(incoming-outgoing)<.01,profile.name+' at release')
    for(const ms of [-8,-5,-2,-.5]){
      const {p,lens}=at(ms/1000)
      const grip=moundPoint(lens,p.ball),leather=moundPoint(lens,p.heldCenter)
      assert.ok(Math.hypot(grip.x-leather.x,grip.y-leather.y)<1e-8,profile.name+' at '+ms+' ms')
      assert.ok(Math.abs(p.ball.z-p.heldCenter.z)<=.4,profile.name)
    }
  }
})

test('the standard grip follows each named delivery through release at both levels of detail',()=>{
  const mesh=new Mesh(),v=mesh.vertices
  for(const profile of MAJORS){
    const pitch=standardPitch(profile),{motion}=profile
    for(const h of [900,3600]){
      const view=Object.assign(new PitchView(),{w:h*16/9,h})
      view.configure({camera:'Plate'},pitch)
      const at=ms=>pitcherFrame(view,{pitch,t:ms/1000},0).p
      const pose=at(-5)
      assert.ok(pose.cover)
      assert.equal(pose.handDetail,h===3600)
      buildPitcher(mesh,pose)
      assert.ok(mesh.count*stride<=v.length&&mesh.elements<=mesh.indices.length)
      for(const ms of [-10,-5,-3,-2,-1,-.5,0,1,3,6,15]){
        const p=at(ms),center=ms<0?(p.heldCenter??p.ball):p.departing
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
