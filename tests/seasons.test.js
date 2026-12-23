import { test } from 'node:test'
import assert from 'node:assert/strict'
import { SEASONS, seasonByKey, tunnelStarts } from '../src/seasons.js'
import { Practice, defaults } from '../src/practice.js'
import { makePitch, evaluateSwing } from '../src/physics.js'
import { PitchView } from '../src/scene.js'
import { pitcherFrame, moundPoint } from '../src/pitcher.js'
import { sub, length } from '../src/mesh.js'
import { pitchPair } from '../src/tunnel.js'

const close=(a,b,tolerance=1e-6)=>assert.ok(Math.abs(a-b)<tolerance,`${a} vs ${b}`)
const key=r=>[r.game,r.ab,r.no].join('/')

test('each pitch follows the original velocity and acceleration fit throughout flight',()=>{
  let historical=0,modern=0,measuredSpin=0
  const seen=new Set()
  for(const s of SEASONS)for(const r of s.rows){
    const id=key(r)
    assert.ok(!seen.has(id),id)
    seen.add(id)
    assert.equal(r.hand,s.hand)
    assert.equal(r.season,s.key)
    assert.equal(Number(r.date.slice(0,4)),s.year)
    const p=makePitch({savant:r})
    assert.equal(p.id,r.id)
    assert.equal(p.mph,r.mph)
    assert.equal(p.breakX,12*r.moveX)
    assert.equal(p.breakY,12*r.moveZ)
    let start=0
    if(s.year===2008){
      historical++
      assert.equal(r.y,54.5)
      for(const field of ['spin','spinAxis','arm','extension','effective'])assert.equal(r[field],null)
    }else{
      modern++
      assert.ok([2020,2021,2023,2024].includes(s.year))
      // Time at release relative to the 50 ft velocity measurement.
      start=2*(r.y-50)/(r.vy-Math.sqrt(r.vy**2+2*r.ay*(r.y-50)))
      if(r.spin!=null){
        measuredSpin++
        assert.equal(p.rpm,r.spin)
      }
      if(r.arm!=null)assert.equal(p.armSlot,r.arm)
    }
    // Independently integrate the three velocity components. Do not use
    // plate_x or plate_z as constraints for this comparison.
    for(const fraction of [0,.25,.5,.75,1]){
      const t=p.duration*fraction
      const at=p.position(t)
      const offset=start+t/2
      const x=12*(r.x+t*(r.vx+r.ax*offset))
      const y=12*(r.z+t*(r.vz+r.az*offset))-30
      close(Math.hypot(at.x-x,at.y-y),0,.20)
      close(at.z,r.y-17/12+t*(r.vy+r.ay*offset))
    }
    const end=p.position(p.duration)
    close(end.x,12*r.px)
    close(end.y,12*r.pz-30)
    close(end.z,0)
    const dt=.00001,a=p.position(dt)
    const mph=Math.hypot(a.x-p.release.x,a.y-p.release.y,12*(a.z-p.release.z))/dt/17.6
    close(mph,r.mph,.5)
    const mitt=p.position(p.catchTime)
    close(mitt.z,-3.5)
    assert.ok(mitt.y+30>1.45)
  }
  assert.deepEqual({historical,modern,measuredSpin},{historical:12669,modern:13579,measuredSpin:13552})
})

test('the ball leaves the throwing hand at the same position and scale as the tracked release',()=>{
  const view=Object.assign(new PitchView(),{w:1280,h:720})
  for(const season of SEASONS)for(const savant of season.rows){
    const pitch=makePitch({savant})
    for(const camera of ['Plate','Eyes','Calibrated']){
      view.configure({...defaults,camera},pitch)
      const release=view.project(pitch.release,pitch)
      const {p,lens}=pitcherFrame(view,{pitch,t:0},0)
      const hand=moundPoint(lens,p.ball)
      close(hand.x,release.x)
      close(hand.y,release.y)
      close(hand.k*p.radius,release.r)
    }
  }
})

test('tracked releases keep the elbow behind the hand in speed and inferred slots stable',()=>{
  const view=Object.assign(new PitchView(),{w:1280,h:720})
  for(const season of SEASONS){
    const estimated=[]
    for(const savant of season.rows){
      const pitch=makePitch({savant})
      if(savant.arm==null)estimated.push(pitch.armSlot)
      view.configure({...defaults,camera:'Plate'},pitch)
      const elbow=t=>pitcherFrame(view,{pitch,t},0).p.elbow
      const mph=length(sub(elbow(0),elbow(-.001)))*pitch.stature*1000/17.6
      assert.ok(mph<pitch.mph,season.key+' '+key(savant)+' elbow at '+mph+' mph')
    }
    if(estimated.length)assert.ok(Math.max(...estimated)-Math.min(...estimated)<=12,season.key)
  }
})

test('blind sequences keep game order across batches without changing the public preview',()=>{
  const practice=new Practice()
  practice.settings.speed=.5
  practice.useSeason('randy-johnson')
  assert.equal(practice.settings.speed,1)
  assert.equal(practice.blind,true)
  assert.equal(practice.sequence.length,24)
  const {rows,pitches}=practice.season
  const sample=practice.pitchOptions
  assert.equal(sample.savant,pitches[0].sample)
  const start=rows.indexOf(practice.sequence[0].savant)
  assert.ok(start>=0)
  for(let i=0;i<53;i++){
    assert.equal(practice.next().savant,rows[(start+i)%rows.length])
    assert.equal(practice.pitchOptions.savant,sample.savant)
  }
  practice.pickPitch('slider')
  assert.equal(practice.blind,false)
  const drill=Array.from({length:25},()=>practice.next())
  assert.ok(drill.every(p=>p.id==='slider'&&p.hand==='L'))
  assert.equal(new Set(drill.map(p=>key(p.savant))).size,25)
  assert.ok(new Set(drill.map(p=>p.mph)).size>1)
  const median=(type,k)=>{
    const a=pitches.find(g=>g.id===type).rows.map(r=>r[k]).sort((a,b)=>a-b)
    return 12*a[Math.floor(a.length/2)]
  }
  assert.ok(median('four-seam','moveX')-median('slider','moveX')>8)
  assert.ok(median('four-seam','moveZ')-median('slider','moveZ')>4)
})

test('the saved fit survives a reload, box adjustments, repeat, and returning to other modes',()=>{
  const practice=new Practice()
  practice.useSeason('skenes')
  const original=practice.next()
  const saved=JSON.parse(JSON.stringify(original))
  const restored=makePitch(saved)
  practice.useSeason(saved.savant.season,saved.savant)
  practice.settings.boxUp=8
  assert.equal(practice.blind,false)
  for(const p of [practice.next(),practice.next()]){
    assert.deepEqual(p.savant,original.savant)
    assert.deepEqual(p.position(.28),restored.position(.28))
    assert.deepEqual(p.target,original.target)
    assert.ok(p.contactPoint.time<p.duration)
    close(p.position(p.contactPoint.time).z,8/12)
  }
  practice.toggleBlind()
  assert.equal(practice.fixed,null)
  assert.equal(practice.sequence.length,24)
  practice.useTrack('r-ff')
  assert.equal(practice.next().trackId,'r-ff')
  assert.equal(practice.season,null)
  practice.useProfile(null)
  assert.ok(!practice.next().savant)
})

test('pitch tunnel compares the ball centers at equal depths across different speeds',()=>{
  const season=seasonByKey('skubal')
  const [first,second]=['four-seam','changeup'].map(id=>makePitch({savant:season.pitches.find(g=>g.id===id).sample}))
  assert.ok(first.duration<second.duration)
  const pair=pitchPair(first,second)
  for(const feet of [0,12,24,40,pair.far]){
    const {a,b,distance}=pair.sample(feet)
    close(a.z,feet,3e-6)
    close(b.z,feet,3e-6)
    close(distance,Math.hypot(a.x-b.x,a.y-b.y))
  }
  close(pair.plate,Math.hypot(first.target.x-second.target.x,first.target.y-second.target.y))
})

test('every tunnel drill preserves a real two-pitch sequence with a late split',()=>{
  let count=0
  for(const season of SEASONS){
    const starts=tunnelStarts(season)
    assert.ok(starts.length>0)
    for(const i of starts){
      const [a,b]=season.rows.slice(i,i+2)
      assert.equal(a.game,b.game)
      assert.equal(a.ab,b.ab)
      assert.equal(a.no+1,b.no)
      assert.notEqual(a.id,b.id)
      const first=makePitch({savant:a}),second=makePitch({savant:b})
      assert.ok(evaluateSwing(first,null).inZone||evaluateSwing(second,null).inZone)
      const pair=pitchPair(first,second)
      assert.ok(pair.sample(24).distance<=4)
      assert.ok(pair.plate>=9)
      assert.equal(pair.sample(0).a.remaining,0)
      count++
    }
  }
  assert.equal(count,656)
})
