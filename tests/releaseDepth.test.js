import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Practice,barrel} from '../src/practice.js'
import {MAJORS,AA,BP_COACH} from '../src/roster.js'
import {RUBBER_TO_FRONT,makePitch,evaluateSwing} from '../src/physics.js'
import {initJolt} from '../src/jolt.js'
import {sweepContact} from '../src/sweep.js'

const cameras=['Plate','Eyes','Calibrated']
test('every adjustable pitcher keeps one release depth, movement and clock across views',()=>{
  const p=new Practice()
  for(const profile of [null,BP_COACH,...AA,...MAJORS]){
    p.useProfile(profile?.id,{blind:false})
    const depth=profile?.releaseFit?.extension!=null?RUBBER_TO_FRONT-profile.releaseFit.extension:54.5
    for(const {id} of p.repertoire){
      p.pickPitch(id)
      const clocks=cameras.map(camera=>{
        p.settings.camera=camera
        // Fixed target and seed isolate the camera from AA command and knuckleball flutter.
        const pitch=makePitch({...p.pitchOptions,target:{x:2,y:5},seed:.33})
        assert.equal(pitch.release.z,depth)
        return [pitch.duration,pitch.plateMph,pitch.breakX,pitch.breakY,pitch.position(.25)]
      })
      assert.deepEqual(clocks[0],clocks[1])
      assert.deepEqual(clocks[0],clocks[2])
    }
  }
})

test('the same 3D swings against Chapman’s 98 mph four-seam score identically across all cameras',async()=>{
  const cast=await initJolt()
  const p=new Practice()
  p.useProfile('chapman',{blind:false})
  p.pickPitch('four-seam')
  const results=cameras.map(camera=>{
    p.settings.camera=camera
    const pitch=p.next()
    assert.equal(pitch.mph,98)
    assert.equal(pitch.extension,7.2)
    assert.equal(Math.round(pitch.duration*1000),379)
    // 289 ms was a single behind home plate and a foul in Calibrated.
    // Exercise an on-time swing at the new release distance as well.
    return [.259,.289].map(trigger=>{
      const swing={batter:'R',batMph:74,time:trigger+.12,...barrel(pitch,'Simple'),swept:true}
      swing.impact=sweepContact(pitch,swing,cast)
      const r=evaluateSwing(pitch,swing)
      assert.ok(r.contact)
      return [r.outcome,r.timingMs,r.exitMph,r.sprayAngle,r.bendFt,swing.impact]
    })
  })
  assert.deepEqual(results[0],results[1])
  assert.deepEqual(results[0],results[2])
})

test('extension overrides persist by pitcher, migrate old custom settings and leave tracked pitches alone',t=>{
  const prior=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  let storage='{"extension":6.4}'
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:()=>storage,setItem:(_,value)=>{storage=value},
  }})
  t.after(()=>{
    if(prior)Object.defineProperty(globalThis,'localStorage',prior)
    else delete globalThis.localStorage
  })
  assert.equal(new Practice().next().release.z,54.5)
  storage='{"extension":6.9}'
  const p=new Practice()
  assert.equal(p.next().extension,6.9)
  p.useProfile('chapman')
  assert.equal(p.next().extension,7.2)
  p.extension=5.1
  p.prepare()
  assert.ok(p.sequence.every(q=>q.extension===5.1))
  const original=p.next()
  p.save()
  const other=new Practice()
  assert.equal(other.next().extension,6.9)
  other.useProfile('skenes')
  assert.equal(other.next().extension,6.41)
  other.useProfile('chapman')
  assert.equal(other.next().extension,5.1)
  other.useTrack('r-ff')
  assert.equal(other.next().release.z,makePitch({trackId:'r-ff'}).release.z)
  other.useSeason('chapman')
  const recorded=other.next()
  assert.equal(recorded.release.z,recorded.savant.y-17/12)
  other.useProfile('chapman')
  other.extension=other.defaultExtension
  other.save()
  const restored=new Practice()
  restored.useProfile('chapman')
  assert.equal(restored.next().extension,7.2)
  const replay=makePitch(JSON.parse(JSON.stringify(original)))
  assert.equal(replay.duration,original.duration)
  assert.deepEqual(replay.position(.22),original.position(.22))
})

test('old unmeasured recordings stay on the original 54.5 ft flight',()=>{
  const p=new Practice()
  p.useProfile('chapman',{blind:false})
  const {extension,...options}=p.pitchOptions
  const legacy=makePitch({...options,contactModel:3,releaseFit:{...options.releaseFit,extension:undefined}})
  const replay=makePitch(JSON.parse(JSON.stringify(legacy)))
  assert.equal(replay.contactModel,3)
  assert.equal(replay.release.z,54.5)
  assert.equal(Math.round(replay.duration*1000),399)
  assert.deepEqual(replay.position(.33),legacy.position(.33))
})
