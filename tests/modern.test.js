import {test} from 'node:test'
import assert from 'node:assert/strict'
import {delivery} from '../src/delivery.js'
import {PitchView} from '../src/scene.js'
import {pitcherFrame} from '../src/pitcher.js'
import {Practice} from '../src/practice.js'
import {makePitch} from '../src/physics.js'
import {MODERN, MAJORS} from '../src/roster.js'
import {SEASONS, seasonByKey} from '../src/seasons.js'

function median(rows,key){
  const a=rows.map(p=>p[key]).filter(Number.isFinite).sort((a,b)=>a-b)
  const middle=a.length>>1
  return a.length%2?a[middle]:(a[middle]+a[middle-1])/2
}

test('adjustable modern pitchers use the playable season mix and rounded tracking medians',()=>{
  assert.deepEqual(MODERN.map(p=>p.id),SEASONS.filter(s=>s.year>=2015).map(s=>s.key))
  for(const profile of MODERN){
    const {id,hand,name,armSlot,height,releaseFit:fit}=profile
    const season=seasonByKey(id)
    assert.equal(season.name,name)
    assert.equal(season.hand,hand)
    assert.equal(fit.year,season.year)
    assert.equal(fit.count,season.rows.length)
    const depth=median(season.rows,'y')
    const extension=60.5-depth
    assert.ok(Math.abs(fit.extension-extension)<1e-8,profile.name)
    assert.equal(armSlot,Math.round(median(season.rows,'arm')))
    assert.ok(Math.abs(fit.height-12*median(season.rows,'z'))<=.051)
    assert.ok(Math.abs(fit.lateral-12*Math.abs(median(season.rows,'x')))<=.051)
    const practice=new Practice()
    practice.useProfile(id)
    assert.equal(practice.blind,true)
    assert.equal(practice.sequence.length,24)
    assert.equal(practice.repertoire.length,season.pitches.length)
    for(const group of season.pitches){
      practice.pickPitch(group.id)
      const pitch=practice.next()
      assert.equal(pitch.id,group.id)
      assert.equal(pitch.motion,profile.motion)
      assert.equal(pitch.profile,name)
      assert.equal(pitch.hand,hand)
      assert.equal(pitch.stature,height/72)
      assert.ok(Math.abs(pitch.release.z-(depth-17/12))<1e-8)
      assert.equal(pitch.extension,fit.extension)
      assert.equal(practice.pitchOptions.weight,group.rows.length)
      assert.equal(pitch.mph,Math.round(group.mph))
      assert.equal(pitch.rpm,5*Math.round(median(group.rows,'spin')/5))
      assert.ok(Math.abs(pitch.release.x-(hand==='R'?-1:1)*fit.lateral)<1e-6)
      assert.ok(Math.abs(pitch.release.y+30-fit.height)<1e-6)
    }
  }
})

test('the default arm on each modern profile meets the ball near its listed slot',()=>{
  const view=Object.assign(new PitchView(),{w:1280,h:720})
  for(const profile of MODERN){
    const practice=new Practice()
    practice.useProfile(profile.id,{blind:false})
    const pitch=practice.next()
    view.configure(practice.settings,pitch)
    const {p}=pitcherFrame(view,{pitch,t:0},0)
    const slot=Math.atan2(p.ball.y-p.shoulder.y,p.shoulder.x-p.ball.x)*180/Math.PI
    assert.ok(Math.abs(slot-profile.armSlot)<2,profile.id+' at '+slot+'°')
    const rubber=profile.releaseFit.rubber
    assert.ok(seasonByKey(profile.id).rows.every(row=>row.rubber===rubber))
    const ready=pitcherFrame(view,{pitch,t:-Infinity},0).p
    assert.ok(Math.abs(ready.driveAnkle.x*pitch.stature-rubber)<=12.5)
  }
})

test('every season keeps its own delivery through blind selection, replay and repeat',()=>{
  const practice=new Practice()
  for(const season of SEASONS){
    const profile=MAJORS.find(p=>p.id===season.key)
    assert.ok(profile?.motion,season.name)
    practice.useSeason(season.key)
    assert.equal(practice.pitchOptions.motion,profile.motion)
    const pitch=practice.next()
    assert.equal(pitch.motion,profile.motion)
    assert.equal(pitch.hand,profile.hand)
    const saved=JSON.parse(JSON.stringify(pitch))
    practice.useSeason(season.key,saved.savant)
    for(const p of [makePitch(saved),practice.next()]){
      assert.equal(p.motion,profile.motion)
      assert.deepEqual(p.release,pitch.release)
      assert.deepEqual(p.position(.15),pitch.position(.15))
    }
  }
})

function pose(id,time){
  return delivery(time,MODERN.find(p=>p.id===id))
}

// Times are relative to release, in seconds on the unscaled delivery clock.
// Test the order and shape of landmarks visible in the source recordings.
test('deGrom holds at his waist, lifts compactly and finishes with a high heel',()=>{
  const set=pose('degrom',-2),pause=pose('degrom',-1.2),tuck=pose('degrom',-.57)
  assert.ok(set.glove.y>pause.glove.y+18&&pause.glove.y<pause.hip.y+6)
  assert.ok(tuck.leadKnee.y>tuck.hip.y+6&&tuck.leadAnkle.y<30)
  assert.ok(pose('degrom',-.15).leadAnkle.z>57)
  assert.ok(pose('degrom',.29).driveAnkle.y>48)
})

test('Skenes lifts toe up, sweeps across and rebounds above the cap',()=>{
  const gather=pose('skenes',-.66),rebound=pose('skenes',.49),cross=pose('skenes',.6)
  assert.ok(gather.glove.y>gather.head.y-3)
  assert.ok(pose('skenes',-.565).leadToe.y>.45)
  assert.ok(pose('skenes',.3).driveAnkle.x<-25)
  assert.ok(rebound.ball.y>rebound.head.y)
  assert.ok(cross.driveAnkle.x>cross.leadAnkle.x+22)
})

test('Skubal extends the shin before the tuck and raises the glove as the ball dips',()=>{
  const out=pose('skubal',-.7),tuck=pose('skubal',-.55),split=pose('skubal',-.245)
  assert.ok(out.leadAnkle.x<tuck.leadAnkle.x-8&&out.leadAnkle.y>38)
  assert.ok(tuck.leadKnee.y>tuck.hip.y+12)
  assert.ok(split.glove.y>split.head.y+6&&split.ball.y<split.hip.y)
  assert.ok(pose('skubal',.365).driveAnkle.y>46)
})

test('Chapman sinks into a long stride and brings the hand back up after the fold',()=>{
  const tuck=pose('chapman',-.57),plant=pose('chapman',-.12),finish=pose('chapman',.29)
  assert.ok(tuck.leadKnee.y>tuck.hip.y+5&&tuck.glove.y>tuck.head.y-9)
  assert.ok(plant.hip.z>tuck.hip.z+23&&plant.hip.y<tuck.hip.y-15)
  assert.ok(finish.driveAnkle.y>finish.hip.y+8&&finish.ball.y<15)
  assert.ok(pose('chapman',.73).ball.y>finish.ball.y+30)
})

test('Cole gathers at the belt, tucks the heel toward the rubber and steps through',()=>{
  const set=pose('cole',-1.25),lift=pose('cole',-.75),plant=pose('cole',-.146)
  assert.ok(set.glove.y<set.hip.y+6&&lift.glove.y>set.glove.y+15)
  assert.ok(lift.leadKnee.y>lift.hip.y+7&&lift.leadAnkle.z<6)
  assert.ok(plant.leadAnkle.z>60&&plant.leadAnkle.y<0)
  const trail=pose('cole',.31),cross=pose('cole',.56)
  assert.ok(trail.driveAnkle.y>trail.hip.y+8)
  assert.ok(cross.driveAnkle.z>cross.leadAnkle.z+18)
})

test('Scherzer loops the hands behind the head and kicks out before tucking in',()=>{
  const back=pose('scherzer',-1.31),top=pose('scherzer',-1.048),lift=pose('scherzer',-.724)
  assert.ok(back.glove.x>back.head.x+11&&top.glove.y>top.head.y+12)
  assert.ok(pose('scherzer',-.86).leadAnkle.x<-30&&lift.leadKnee.y>lift.hip.y+11)
  assert.ok(pose('scherzer',-.61).leadAnkle.x>-14&&pose('scherzer',-.35).leadAnkle.x<-25)
  const sweep=pose('scherzer',.345),step=pose('scherzer',.695)
  assert.ok(sweep.driveAnkle.x<-32&&sweep.driveAnkle.y>45)
  assert.ok(step.driveAnkle.x>step.leadAnkle.x+25)
})

test('Kikuchi dips between two lifts, leads with a high glove and rebounds over the cap',()=>{
  const first=pose('kikuchi',-1.28),dip=pose('kikuchi',-.88),tuck=pose('kikuchi',-.5)
  assert.ok(first.leadKnee.y>dip.leadKnee.y+4&&tuck.leadKnee.y>first.leadKnee.y+3)
  assert.ok(tuck.leadAnkle.y>dip.leadAnkle.y+7)
  const stride=pose('kikuchi',-.2),heel=pose('kikuchi',.2),finish=pose('kikuchi',.5)
  assert.ok(stride.glove.y>stride.head.y&&stride.ball.z<0)
  assert.ok(heel.driveAnkle.x<-30&&heel.driveAnkle.y>40)
  assert.ok(finish.ball.y>finish.head.y+10&&finish.driveAnkle.x<finish.leadAnkle.x-16)
})
