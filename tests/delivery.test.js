import { pitchingSole as sole } from '../src/cleats.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Scene } from '../src/scene.js'
import { makePitch } from '../src/physics.js'
import { rotation } from '../src/leather.js'
import { defaults, Practice } from '../src/practice.js'
import { MAJORS } from '../src/roster.js'
import { TRACKED } from '../src/statcast.js'
import { Mesh, length, sub, dot, unit, stride, pt } from '../src/mesh.js'
import { pitchingGlove, throwingHand } from '../src/moundArms.js'
import { delivery, deliveryTime, plantTime } from '../src/delivery.js'
import { buildPitcher, pitcherFrame, moundPoint } from '../src/pitcher.js'

const dist=(a,b)=>length(sub(a,b))
const near=(a,b,eps=1e-6)=>assert.ok(Math.abs(a-b)<eps,a+' vs '+b)
const view=Object.assign(Object.create(Scene.prototype),{w:1280,h:720})
const filmed=MAJORS.filter(profile=>profile.motion)

test('each major league profile has its own delivery and study cue',()=>{
  assert.equal(new Set(filmed.map(profile=>profile.motion)).size,MAJORS.length)
  for(const profile of filmed)assert.ok(profile.cue?.length,profile.name)
})

for(const profile of filmed)test(profile.name+' keeps a continuous windup, release and reset',()=>{
  const {motion}=profile
  const set=delivery(-Infinity,profile),reset=delivery(1.5,profile)
  for(const joint of ['hip','head','elbow','ball','glove','leadKnee','driveKnee','leadAnkle','driveAnkle']){
    near(dist(set[joint],reset[joint]),0)
  }
  for(const windup of [1,1.6,2,2.5]){
    const clock=dt=>deliveryTime(dt,windup,motion)
    near(clock(-windup),set.t)
    let prev=set.t
    for(let i=1;i<=100;i++){
      const now=clock(-windup*(1-i/100))
      assert.ok(now>prev&&now-prev<.05,'time jumped or stalled at '+i+'% of '+windup+'s')
      prev=now
    }
    // The arm comes through at game speed even on the shortest windup.
    for(const t of [-.2,-.05,0,.25])near(clock(t),t)
    if(windup>=2)near(clock(-.6),-.6)
  }
  assert.equal(set.holdingBall,false)
  assert.equal(delivery(-.2,profile).holdingBall,true)
  assert.equal(delivery(0,profile).holdingBall,false)
})

test('the roster selects the filmed gathers, strides and follow-throughs',()=>{
  function pose(id,t){
    const profile=MAJORS.find(row=>row.id===id)
    assert.ok(profile?.motion,id)
    return delivery(t,profile)
  }
  const pump=pose('nolan-ryan',-1.18)
  assert.ok(pump.glove.y>pump.head.y+10&&dist(pump.glove,pump.ball)<3)
  // Both the Angels and Houston views show a belt-high trail foot.
  const peak=pose('nolan-ryan',.39)
  assert.ok(Math.abs(peak.driveAnkle.y-peak.hip.y)<2)
  assert.ok(pose('nolan-ryan',.55).driveAnkle.y<peak.driveAnkle.y-4)

  const kick=pose('sandy-koufax',-.56)
  assert.ok(kick.leadAnkle.x<kick.hip.x-25&&kick.leadToe.y>0)
  assert.ok(kick.holdingBall&&pose('sandy-koufax',.35).driveAnkle.y<10)

  const closed=pose('pedro-martinez',-.26)
  assert.ok(closed.shoulders.x<-.35&&closed.leadAnkle.x<-12)
  assert.ok(pose('pedro-martinez',.87).driveAnkle.x>12)

  const pivot=pose('greg-maddux',-1.45),lift=pose('greg-maddux',-.855)
  assert.ok(pivot.glove.y>pivot.head.y+6&&dist(pivot.glove,pivot.ball)<3)
  assert.ok(lift.leadKnee.y>lift.hip.y+7&&lift.glove.y<lift.head.y-8)
  const reach=pose('greg-maddux',-.49),field=pose('greg-maddux',.65)
  assert.ok(reach.leadToe.y>.15&&reach.leadAnkle.y<8&&reach.glove.y<reach.chest.y-10)
  assert.ok(field.leadAnkle.x-field.driveAnkle.x>30)
  const landing=pose('greg-maddux',-.185),fold=pose('greg-maddux',.16),swing=pose('greg-maddux',.4)
  assert.ok(landing.leadAnkle.x<landing.driveAnkle.x-5&&reach.leadAnkle.x<landing.leadAnkle.x-12)
  assert.ok(fold.ball.x>fold.leadAnkle.x+4&&fold.ball.x<fold.leadAnkle.x+10)
  assert.ok(Math.abs(fold.wrist.y-fold.leadKnee.y)<4&&fold.wrist.z>fold.leadKnee.z+10)
  assert.ok(swing.driveToe.x<-.75&&swing.driveAnkle.y>swing.leadKnee.y)
  assert.ok(field.leadAnkle.x>landing.leadAnkle.x+5&&field.leadAnkle.x<landing.leadAnkle.x+9)

  const glide=pose('mariano-rivera',-.37)
  assert.ok(glide.leadAnkle.x<-17&&glide.leadAnkle.y<9)
  assert.ok(pose('mariano-rivera',.68).driveAnkle.y<1)

  const finish=pose('randy-johnson',.35)
  assert.ok(finish.head.x>finish.hip.x+13&&finish.driveAnkle.y<finish.hip.y)
  assert.equal(pose('randy-johnson',-.47).holdingBall,false)

  const hands=pose('roy-halladay',-1.56)
  assert.ok(hands.glove.y>hands.head.y)
  assert.ok(pose('roy-halladay',-.31).leadAnkle.y>pose('roy-halladay',-.53).leadAnkle.y+3)

  const gather=pose('tom-glavine',-.91).leadAnkle
  assert.ok(gather.y>30&&pose('tom-glavine',-1.17).leadAnkle.x<gather.x-10)
  assert.ok(pose('tom-glavine',-.51).leadAnkle.x<gather.x-10)

  const cross=pose('bob-gibson',.68)
  assert.ok(pose('bob-gibson',.3).driveAnkle.x<-15)
  assert.ok(cross.driveAnkle.x>cross.leadAnkle.x+30&&cross.driveAnkle.y<1)

  const hold=pose('phil-niekro',-1.15)
  assert.ok(hold.glove.y>hold.head.y&&dist(hold.glove,hold.ball)<3)
  assert.ok(pose('phil-niekro',.218).driveAnkle.y<16)
  assert.ok(pose('phil-niekro',.62).leadAnkle.x>15)

  const flare=pose('phil-niekro',.45),ready=pose('phil-niekro',.725)
  assert.ok(pose('phil-niekro',.2).wrist.y<24)
  assert.ok(flare.wrist.x<flare.shoulder.x-22&&Math.abs(flare.wrist.y-flare.shoulder.y)<3)
  assert.ok(ready.leadAnkle.x-ready.driveAnkle.x>=34&&ready.hip.y<29)

  const look=pose('fernando-valenzuela',-.855),turn=pose('fernando-valenzuela',-.635)
  assert.ok(look.glove.y>look.head.y+12&&look.idleLift>24)
  assert.ok(turn.leadToe.y>.3&&turn.leadAnkle.x<turn.hip.x-26&&turn.leadKnee.y>turn.hip.y+8)
  assert.ok(pose('fernando-valenzuela',.36).driveAnkle.x<-28)
  const recoil=pose('fernando-valenzuela',.43)
  assert.ok(recoil.ball.y>recoil.head.y+5)

  const set=pose('bruce-sutter',-1.25),drive=pose('bruce-sutter',-.285)
  assert.ok(set.glove.y>set.chest.y&&drive.hip.y<set.hip.y-10)
  assert.ok(drive.glove.y<drive.chest.y-10&&pose('bruce-sutter',-.54).leadAnkle.y<20)

  const pause=pose('carl-hubbell',-1.2),sweep=pose('carl-hubbell',-.44),wrap=pose('carl-hubbell',.12)
  assert.ok(pause.glove.y>pause.head.y+8)
  assert.ok(sweep.leadAnkle.x<sweep.hip.x-19&&sweep.leadAnkle.y<15)
  assert.ok(wrap.ball.x>wrap.hip.x+16)

  const high=pose('trevor-hoffman',-.49),step=pose('trevor-hoffman',-.215)
  assert.ok(high.glove.y>high.chest.y+8&&step.leadAnkle.x< -24)
  assert.ok(pose('trevor-hoffman',.305).driveAnkle.y>42)
  assert.ok(pose('trevor-hoffman',.6).leadAnkle.x>20)
})

for(const grip of ['knuckleball','cutter'])test('the '+grip+' rests between both pads and the thumb',()=>{
  const mesh=new Mesh(),radius=1.45,ball=pt(0,4.5,0)
  throwingHand(mesh,{wrist:pt(0,0,0),t:-.12,[grip]:true,holdingBall:true,detail:true,ball,radius})
  const v=mesh.vertices
  const contacts=[Infinity,Infinity,Infinity]
  let leather=0
  for(let i=0;i<mesh.count*stride;i+=stride){
    const x=v[i],y=v[i+1]-ball.y,z=v[i+2]
    const d=Math.hypot(x,y,z)
    if(v[i+9]===7){
      near(d,radius,.04)
      leather++
    }else if(y>1.2||y<-.8&&z>.6){
      const index=y<0?2:x>0?1:0
      contacts[index]=Math.min(contacts[index],d)
    }
  }
  assert.ok(leather>0)
  for(const d of contacts)near(d,radius,.07)
})

test('the windup gives away no hidden pitch from the same arsenal',()=>{
  const practice=new Practice()
  for(const profile of filmed){
    practice.useProfile(profile.id)
    const pitches=profile.pitches.map(({id})=>makePitch(practice.options(id)))
    view.configure(practice.settings,pitches[0])
    for(const t of [-1.1,-.65,-.42,-.25,-.1,-.03]){
      const pose=pitch=>pitcherFrame(view,{pitch,t},0).p
      const ref=pose(pitches[0])
      for(const pitch of pitches.slice(1)){
        const p=pose(pitch)
        for(const joint of ['ball','elbow','glove','leadKnee','hip']){
          near(dist(p[joint],ref[joint]),0)
        }
      }
    }
  }
})

test('a longer windup eases into the drive without changing the last 320 ms',()=>{
  for(const windup of [1,1.6,2,2.5]){
    const pose=t=>deliveryTime(t,windup)
    near(pose(-windup),-1)
    const tick=.001
    let last=pose(-windup),rate
    for(let ms=-1000*windup+1;ms<=0;ms++){
      const t=ms/1000,next=pose(t),speed=(next-last)/tick
      assert.ok(speed>0&&speed<=1.001)
      if(rate!=null)assert.ok(Math.abs(rate-speed)<.005,'rate change at '+ms+' ms')
      if(ms>=-320)near(next,t)
      last=next
      rate=speed
    }
  }
})

test('the hips bank into the stride, absorb the landing and roll over the front leg',()=>{
  for(const armSlot of [-30,0,55,90]){
    const at=t=>delivery(t,{armSlot})
    const tilt=p=>p.leadHip.y-p.driveHip.y
    assert.ok(tilt(at(-.5))>1)
    assert.ok(tilt(at(-.14))<-.5)
    near(tilt(at(0)),0)
    assert.ok(tilt(at(.195))< -1)
    let previous=at(-.28)
    for(let ms=-279;ms<=0;ms++){
      const p=at(ms/1000)
      near(dist(p.driveHip,p.leadHip),7.6)
      // Limit vertical displacement in a millisecond as the heel settles.
      assert.ok(Math.abs(p.hip.y-previous.hip.y)<.12,'pelvis hop at '+ms+' ms')
      assert.ok(p.hip.z>=previous.hip.z)
      previous=p
    }
  }
})

test('the stock delivery leads with the heel and holds the front leg through the fold',()=>{
  for(const armSlot of [-30,0,55,90]){
    const at=t=>delivery(t,{armSlot})
    assert.ok(at(-.5).leadToe.y>-.42)
    assert.ok(at(-.23).leadToe.y>.12&&at(-.175).leadToe.y>.1)
    const bend=p=>dot(unit(sub(p.leadKnee,p.leadHip)),unit(sub(p.leadAnkle,p.leadKnee)))
    for(let ms=70;ms<=240;ms+=5){
      const p=at(ms/1000)
      assert.ok(bend(p)>Math.cos(26*Math.PI/180),armSlot+'° at '+ms)
      assert.ok(bend(p)<Math.cos(10*Math.PI/180))
    }
  }
})

test('the trailing knee folds through the kick without snapping either knee straight',()=>{
  const flex=(p,leg)=>{
    const thigh=sub(p[leg+'Knee'],p[leg+'Hip'])
    const shin=sub(p[leg+'Ankle'],p[leg+'Knee'])
    return Math.acos(dot(unit(thigh),unit(shin)))*180/Math.PI
  }
  for(const armSlot of [-30,0,55,90])for(const coach of [false,true]){
    const at=t=>delivery(t,{armSlot,coach})
    const release=at(0),kick=at(.195)
    assert.ok(flex(kick,'drive')>55)
    assert.ok(kick.driveAnkle.y-release.driveAnkle.y>(coach?5:30))
    let last=release
    for(let ms=1;ms<=350;ms++){
      const p=at(ms/1000)
      for(const leg of ['lead','drive']){
        const change=Math.abs(flex(p,leg)-flex(last,leg))
        assert.ok(change<(leg==='drive'?.6:.3),leg+' knee jump at '+ms+' ms')
      }
      last=p
    }
  }
})

test('the trunk does not overtake the throwing hand on soft tosses',()=>{
  for(const hand of ['L','R'])for(const mph of [45,60]){
    const pitch=makePitch({hand,mph,armSlot:55,seed:.23,target:{x:0,y:0}})
    view.configure({...defaults,camera:'Plate'},pitch)
    const at=ms=>pitcherFrame(view,{pitch,t:ms/1000,coach:mph===60},0).p
    // Track the virtual grip, independent of the airborne ball.
    let last=at(9),slowest=Infinity
    for(let ms=10;ms<=65;ms++){
      const p=at(ms),speed=dist(p.ball,last.ball)*1000/17.6
      slowest=Math.min(slowest,speed)
      assert.ok(speed>mph*.5&&speed<mph,'grip speed at '+ms+' ms')
      assert.ok(speed-slowest<11,'second burst at '+ms+' ms')
      last=p
    }
  }
})

test('leg lift, hip lead, brace and kick occur in sequence, with a shorter stride in BP',()=>{
  for(const armSlot of [-30,0,55,90]){
    const at=t=>delivery(t,{armSlot})
    const set=at(-1),top=at(-.5),plant=at(-.124),launch=at(0),finish=at(.2)
    near(dist(set.driveAnkle,top.driveAnkle),0)
    assert.ok(top.leadKnee.y>31&&top.leadKnee.y>set.leadKnee.y+10)
    assert.ok(dist(top.ball,top.glove)<3)
    const pelvis=unit(sub(plant.leadHip,plant.driveHip))
    assert.ok(pelvis.x>plant.shoulders.x+.25)
    assert.ok(plant.glove.z>plant.chest.z+20&&plant.ball.z<plant.elbow.z)
    assert.ok(launch.chest.z>launch.hip.z+7)
    assert.ok(finish.head.z>finish.leadAnkle.z)
    assert.ok(finish.driveAnkle.y>finish.hip.y)
    for(let ms=-124;ms<=510;ms+=2){
      const p=at(ms/1000)
      near(dist(plant.leadAnkle,p.leadAnkle),0)
      near(dist(plant.leadToe,p.leadToe),0)
    }
    assert.ok(delivery(0,{armSlot,coach:true}).leadAnkle.z<launch.leadAnkle.z-10)
    assert.ok(delivery(-.5,{armSlot,coach:true}).leadKnee.y<top.leadKnee.y)
    near(dist(set.chest,at(1.5).chest),0)
  }
})

test('the stride absorbs the landing and braces at release with the back foot still trailing',()=>{
  // Joint positions are normalized to a 72-inch pitcher, before the
  // renderer scales for stature and mirrors left-handed deliveries.
  for(const profile of [{},{coach:true},...filmed]){
    const {motion,coach}=profile
    const at=t=>delivery(t,profile)
    const gap=p=>p.leadAnkle.z-p.driveAnkle.z
    const plant=plantTime(motion)
    const planted=at(plant),release=at(0)
    for(const windup of [1,2.5])near(deliveryTime(plant,windup,motion),plant)
    assert.ok(planted.leadAnkle.z >= (coach?40:54),motion)
    assert.ok(planted.driveAnkle.z<10,motion)
    assert.ok(release.hip.z>planted.hip.z+4&&release.hip.y>planted.hip.y+3,motion)
    for(const leg of ['drive','lead']){
      const span=p=>dist(p[leg+'Hip'],p[leg+'Ankle'])
      assert.ok(span(release)>span(planted),motion+' '+leg+' knee should extend')
    }
    for(let ms=Math.round(plant*1000);ms<=200;ms+=5){
      const p=at(ms/1000)
      near(dist(p.leadAnkle,planted.leadAnkle),0)
      near(dist(p.leadToe,planted.leadToe),0)
      if(ms<=0)assert.ok(gap(p)>(coach?30:40),motion+' at '+ms)
      else assert.ok(gap(p)>20,motion+' at '+ms)
    }
    // Back spikes skim the mound as the arm comes through.
    assert.ok(Math.abs(release.dragEnd.y+.07*release.dragEnd.z)<.5,motion)
  }
})

test('the feet stay staggered through the finish except for late crossover steps',()=>{
  for(const profile of [{},{coach:true},...filmed]){
    const {motion,coach}=profile
    const gap=t=>{
      const p=delivery(t,profile)
      return p.leadAnkle.z-p.driveAnkle.z
    }
    if(['degrom','chapman','cole'].includes(motion)){
      assert.ok(gap(.2)>20&&gap(.65)<-6,motion)
      continue
    }
    if(motion==='kikuchi'){
      assert.ok(gap(.2)>20&&gap(.5)<0&&gap(.5)>-8,motion)
      continue
    }
    if(motion==='skubal'){
      assert.ok(gap(.25)>20&&gap(.65)>5&&gap(.65)<16,motion)
      continue
    }
    if(['martinez','gibson','skenes','scherzer','valenzuela'].includes(motion)){
      assert.ok(gap(.3)>15&&gap(.8)<0,motion)
      continue
    }
    for(let ms=250;ms<=1000;ms+=5){
      assert.ok(gap(ms/1000)>=(coach?14:18),motion+' at '+ms)
    }
  }
})

test('no changing bone lengths, floating neck or buried cleats from set to recovery',()=>{
  for(const profile of [{},{coach:true},...filmed]){
    const slots=profile.motion?[-30,profile.armSlot,90]:[-30,0,22,55,90]
    const start=delivery(-Infinity,profile).t
    for(const armSlot of slots)for(let ms=start*1000;ms<=1500;ms+=5){
      const p=delivery(ms/1000,{...profile,armSlot})
      near(dist(p.hip,p.chest),20.65)
      near(dist(p.chest,p.head),9.75)
      near(dist(p.shoulder,p.gloveShoulder),16.1)
      near(dist(p.elbow,p.shoulder),13.8)
      near(dist(p.elbow,p.wrist),12.6)
      near(dist(p.ball,p.wrist),4.5)
      near(dist(p.gloveElbow,p.gloveShoulder),13.8)
      near(dist(p.gloveElbow,p.gloveWrist),12.6)
      near(dist(p.glove,p.gloveWrist),4.5)
      for(const leg of ['drive','lead']){
        const knee=p[leg+'Knee'],ankle=p[leg+'Ankle'],toe=p[leg+'Toe']
        near(dist(p[leg+'Hip'],knee),17.9)
        near(dist(knee,ankle),17.7)
        const ground=-.07*ankle.z
        const top=Math.hypot(toe.x,toe.z)
        assert.ok(ankle.y+sole.front*toe.y-sole.frontDepth*top>=ground-.02)
        assert.ok(ankle.y+sole.tip*toe.y-sole.tipDepth*top>=ground-.02)
      }
    }
  }
})

test('the glove fits a left hand before mirroring and cups the ball at the set',()=>{
  const mesh=new Mesh()
  pitchingGlove(mesh,{glove:pt(0,0,0),gloveWrist:pt(0,-4.5,0),gloveBack:pt(0,0,1)})
  const x=[],y=[],z=[]
  for(let i=0;i<mesh.count*stride;i+=stride){
    x.push(mesh.vertices[i])
    y.push(mesh.vertices[i+1])
    z.push(mesh.vertices[i+2])
  }
  const extent=v=>Math.max(...v)-Math.min(...v)
  assert.ok(extent(x)>7&&extent(x)<8.5)
  assert.ok(extent(y)>10&&extent(y)<11.6)
  assert.ok(extent(z)>3.5&&extent(z)<5.5)
  // Seen from behind, the shorter thumb belongs on the left.
  const tip=sign=>Math.max(...y.filter((_,i)=>sign*x[i]>2.9))
  assert.ok(tip(1)>tip(-1)+.45)
  for(const profile of [{},{coach:true},...filmed]){
    const p=delivery(-Infinity,profile)
    near(dot(sub(p.glove,p.ball),p.gloveBack),2)
    near(dist(p.glove,p.ball),2)
  }
})

test('the glove stays aligned with the forearm and the elbow clears the ribs',()=>{
  for(const profile of [{},{coach:true},...filmed]){
    for(const armSlot of [-30,profile.armSlot??55,90]){
      const options={...profile,armSlot}
      let prev=delivery(-Infinity,options)
      for(let ms=Math.round(prev.t*1000)+5;ms<=1500;ms+=5){
        const p=delivery(ms/1000,options)
        const forearm=unit(sub(p.gloveWrist,p.gloveElbow))
        const fingers=unit(sub(p.glove,p.gloveWrist))
        near(length(p.gloveBack),1)
        near(dot(fingers,p.gloveBack),0)
        assert.ok(dot(forearm,fingers)>Math.SQRT1_2,'wrist bends past 45°')
        assert.ok(dot(prev.gloveBack,p.gloveBack)>.98,'glove roll jumps')
        assert.ok(dist(prev.gloveElbow,p.gloveElbow)<2.2,'elbow jumps')
        const arm=sub(p.gloveElbow,p.chest)
        const along=Math.max(-18,Math.min(0,dot(arm,p.spine)))
        assert.ok(dot(arm,arm)-along*along>8**2,'elbow inside torso')
        prev=p
      }
    }
  }
})

test('the elbow rotates continuously even as a low arm passes end-on',()=>{
  const arms=Array.from({length:121},(_,i)=>({armSlot:i-30}))
  for(const {motion,armSlot} of filmed){
    for(const slot of [-30,0,armSlot,90])arms.push({motion,armSlot:slot})
  }
  for(const arm of arms){
    let prev
    for(let ms=-38;ms<=38;ms++){
      const p=delivery(ms/1000,arm)
      const upper=unit(sub(p.elbow,p.shoulder))
      if(prev)assert.ok(dot(upper,prev)>Math.cos(.155),
        (arm.motion??'standard')+' '+arm.armSlot+'° at '+ms+'ms')
      prev=upper
    }
  }
})

test('the throwing elbow leads the return on both sides from submarine to overhand',()=>{
  for(const hand of ['R','L'])for(const armSlot of [-30,0,28,55,90]){
    for(const mph of [45,60,86,95,105]){
      const pitch=makePitch({hand,armSlot,mph})
      view.configure({...defaults,camera:'Plate'},pitch)
      const at=t=>pitcherFrame(view,{pitch,t,coach:mph===60},0)
      for(let ms=90;ms<=800;ms+=5){
        const {p,lens}=at(ms/1000)
        const [s,e,w]=[p.shoulder,p.elbow,p.wrist].map(v=>moundPoint(lens,v))
        const turn=(e.y-s.y)*(w.x-e.x)-(e.x-s.x)*(w.y-e.y)
        const bend=dot(unit(sub(p.elbow,p.shoulder)),unit(sub(p.wrist,p.elbow)))
        const label=hand+' '+armSlot+'° '+mph+' mph at '+ms+'ms'
        assert.ok(turn*lens.side>0,'projected elbow reversal '+label)
        assert.ok(bend>Math.cos(70*Math.PI/180)&&bend<Math.cos(15*Math.PI/180),label)
        assert.ok(p.wrist.y>13,'hand dropped below knee '+label)
      }
      const across=at(.18).p,returning=at(.45).p
      assert.ok(across.wrist.x>across.leadKnee.x&&returning.wrist.x<returning.leadKnee.x)
    }
  }
})

test('the wrist rolls after separation without a second burst of hand speed',()=>{
  for(const mph of [45,60,86,95,105]){
    const pitch=makePitch({mph})
    view.configure(defaults,pitch)
    const at=t=>pitcherFrame(view,{pitch,t,coach:mph===60},0).p
    let previous=at(0),flex=0
    for(let ms=1;ms<=450;ms++){
      const p=at(ms/1000),fore=unit(sub(p.wrist,p.elbow)),hand=unit(sub(p.ball,p.wrist))
      near(dot(p.throwPalm,hand),0)
      near(length(p.throwPalm),1)
      assert.ok(dot(p.throwPalm,previous.throwPalm)>.99)
      // Once the pitch has left, p.ball is the virtual grip center.
      const speed=dist(p.ball,previous.ball)*1000/17.6
      assert.ok(speed<mph*1.1,mph+' mph pitch, hand at '+speed+' mph after '+ms+'ms')
      flex=Math.max(flex,Math.acos(Math.min(1,dot(fore,hand)))*180/Math.PI)
      previous=p
    }
    assert.ok(flex>15&&flex<30)
  }
})

test('roster deliveries decelerate without snapping the wrist or folding the elbow backwards',()=>{
  const practice=new Practice()
  for(const profile of filmed){
    practice.useProfile(profile.id,{blind:false})
    const pitch=practice.next()
    view.configure({...defaults,camera:'Plate'},pitch)
    const at=ms=>pitcherFrame(view,{pitch,t:ms/1000},0)
    const mph=pitch.stature*1000/17.6
    let prev=at(-1).p
    for(let ms=0;ms<=600;ms++){
      const {p,lens}=at(ms)
      const label=profile.name+' at '+ms+'ms'
      // The virtual grip continues to follow the palm once the real ball leaves.
      assert.ok(dist(p.elbow,prev.elbow)*mph<55,'elbow speed '+label)
      assert.ok(dist(p.ball,prev.ball)*mph<110,'grip speed '+label)
      assert.ok(dot(p.throwPalm,prev.throwPalm)>Math.cos(6*Math.PI/180),'palm roll '+label)
      const bend=dot(unit(sub(p.elbow,p.shoulder)),unit(sub(p.wrist,p.elbow)))
      assert.ok(bend<Math.cos(15*Math.PI/180),'locked elbow '+label)
      if(ms>=90){
        const [s,e,w]=[p.shoulder,p.elbow,p.wrist].map(v=>moundPoint(lens,v))
        const turn=(e.y-s.y)*(w.x-e.x)-(e.x-s.x)*(w.y-e.y)
        assert.ok(turn*lens.side>0,'reversed elbow '+label)
      }
      prev=p
    }
  }
})

test('Maddux leads the return with his elbow and keeps the mitt in line with his forearm',()=>{
  const practice=new Practice()
  practice.useProfile('greg-maddux',{blind:false})
  const pitch=makePitch(practice.options('two-seam'))
  view.configure({...defaults,camera:'Plate'},pitch)
  const alignment=(a,b,c)=>dot(unit(sub(b,a)),unit(sub(c,b)))
  for(let ms=90;ms<=750;ms+=5){
    const {p,lens}=pitcherFrame(view,{pitch,t:ms/1000},0)
    const [s,e,w]=[p.shoulder,p.elbow,p.wrist].map(joint=>moundPoint(lens,joint))
    // Screen Y points down. A change of sign would put the returning
    // wrist on the wrong side of the shoulder-to-elbow line.
    assert.ok((e.x-s.x)*(w.y-e.y)<(e.y-s.y)*(w.x-e.x),'elbow reversal at '+ms+' ms')
    const bend=alignment(p.shoulder,p.elbow,p.wrist)
    assert.ok(bend>Math.cos(70*Math.PI/180)&&bend<Math.cos(15*Math.PI/180),'elbow at '+ms+' ms')
    assert.ok(alignment(p.gloveElbow,p.gloveWrist,p.glove)>.5,'glove wrist at '+ms+' ms')
    if(ms===300)assert.ok(p.wrist.x>p.leadKnee.x)
    if(ms===490)assert.ok(p.wrist.x<p.leadKnee.x)
  }
})

test('the last in-hand position, radius and projected tangent agree with live ball flight',()=>{
  const pitches=TRACKED.map(row=>makePitch(row))
  const practice=new Practice()
  for(const profile of MAJORS){
    practice.useProfile(profile.id)
    for(const {id} of profile.pitches)for(const extension of [3,practice.extension,6.4,9]){
      const pitch=makePitch({...practice.options(id),extension})
      assert.equal(pitch.motion,profile.motion)
      pitches.push(pitch)
    }
  }
  for(const hand of ['R','L'])for(const armSlot of [-30,-15,0,30,55,90]){
    for(const stature of [.9,1.12])for(const extension of [3,undefined,9]){
      pitches.push(makePitch({hand,armSlot,stature,extension,mph:105,target:{x:9,y:11}}))
    }
  }
  for(const camera of ['Eyes','Plate','Calibrated']){
    for(const pitch of pitches){
      view.configure({...defaults,camera},pitch)
      const release=view.project(pitch.position(0),pitch)
      const next=view.project(pitch.position(.001),pitch)
      const at=t=>{
        const {p,lens}=pitcherFrame(view,{pitch,t},100)
        assert.equal(p.motion,pitch.motion)
        assert.equal(p.knuckleball,pitch.id==='knuckleball')
        assert.equal(p.cutter,pitch.motion==='rivera'&&pitch.id==='cutter')
        const pos=moundPoint(lens,p.ball)
        return {...pos,r:p.radius*pos.k}
      }
      const hand=at(0),prior=at(-1e-7)
      for(const k of ['x','y','r'])near(hand[k],release[k])
      for(const k of ['x','y'])near((hand[k]-prior[k])*1e7,(next[k]-release[k])*1000,.1)
    }
  }
})

test('listed heights and release estimates keep the rubber fixed and the arm in reach',()=>{
  const practice=new Practice()
  for(const {id} of MAJORS){
    practice.useProfile(id)
    for(const camera of ['Eyes','Plate','Calibrated']){
      practice.settings.camera=camera
      const options=practice.pitchOptions
      view.configure(practice.settings,options)
      const idle=pitcherFrame(view,{pitchOptions:options},0)
      const active=pitcherFrame(view,{pitch:makePitch(options),t:0},0)
      near(idle.lens.y,view.h*.552)
      near(active.lens.y,idle.lens.y)
      near(active.lens.scale,idle.lens.scale)
      near(dist(active.aim,idle.aim),0)
    }
    for(let armSlot=-30;armSlot<=90;armSlot++){
      const pitch=makePitch({...practice.pitchOptions,armSlot})
      const {p}=pitcherFrame(view,{pitch,t:0},0)
      near(dist(p.shoulder,p.ball),30.25)
      near(dist(p.shoulder,p.elbow),13.8)
      near(dist(p.elbow,p.wrist),12.6)
      near(dist(p.wrist,p.ball),4.5)
    }
  }
})

test('the renderer includes the held ball only between hand break and release',()=>{
  const mesh=new Mesh()
  for(const grip of [null,'knuckleball','cutter'])for(const armSlot of [-30,55,90])for(const t of [-.51,-.32,-.13,-.001,0,.09,.22,.67]){
    const p=delivery(t,{armSlot,grip})
    buildPitcher(mesh,p)
    assert.ok(mesh.vertices.subarray(0,mesh.count*stride).every(Number.isFinite))
    let pearl=0
    for(let i=0;i<mesh.count*stride;i+=stride){
      if(mesh.vertices[i+9]===7&&mesh.vertices[i+6]>.95)pearl++
    }
    assert.equal(pearl>0,t>=-.35&&t<0)
  }
})

test('the stock throwing hand coasts through release before slowing across the body',()=>{
  const pitch=makePitch({mph:95,armSlot:55,seed:.23,target:{x:0,y:0}})
  view.configure({...defaults,camera:'Plate'},pitch)
  const at=ms=>pitcherFrame(view,{pitch,t:ms/1000},0).p
  let last=at(-1),slowest=Infinity,speed
  for(let ms=0;ms<=75;ms++){
    const p=at(ms)
    // p.ball tracks the grip point even after the ball itself is in flight.
    speed=dist(p.ball,last.ball)*1000/17.6
    if(ms<=20)assert.ok(speed>70,'stalled grip at '+ms+' ms')
    slowest=Math.min(speed,slowest)
    assert.ok(speed<slowest+2,'second acceleration at '+ms+' ms')
    const bend=dot(unit(sub(p.elbow,p.shoulder)),unit(sub(p.wrist,p.elbow)))
    assert.ok(bend<Math.cos(17*Math.PI/180),'locked elbow at '+ms+' ms')
    last=p
  }
  assert.ok(speed<35)
})

test('the ball rolls off the stock grip without passing through a finger',()=>{
  const mesh=new Mesh()
  for(const hand of ['R','L'])for(const armSlot of [-15,55,90]){
    const pitch=makePitch({hand,armSlot,mph:95,seed:.23,target:{x:0,y:0}})
    view.configure({...defaults,camera:'Plate'},pitch)
    for(let ms=0;ms<=20;ms++){
      const t=ms/1000
      const {p,lens}=pitcherFrame(view,{pitch,t},0)
      // Unproject the live baseball at its measured depth into rig inches.
      const pos=pitch.position(t),screen=view.project(pos,pitch)
      const {x,y,eye,side,releaseZ,depth,scale}=lens
      const z=releaseZ+(pitch.release.z-pos.z)*12/pitch.stature
      const k=scale*depth/(depth+releaseZ-z)
      const ball=pt(side*(screen.x-x)/k,eye-(screen.y-y+eye*scale)/k,z)
      mesh.clear()
      throwingHand(mesh,p)
      const v=mesh.vertices
      let gap=Infinity
      for(let i=0;i<mesh.count*stride;i+=stride){
        gap=Math.min(gap,dist(pt(v[i],v[i+1],v[i+2]),ball)-p.radius)
      }
      if(!ms)assert.ok(gap<.05,'early separation')
      assert.ok(gap>-.06,hand+' '+armSlot+'° '+ms+' ms, gap '+gap)
    }
  }
})

test('the held seams meet the angle and spin of the airborne ball in either hand',()=>{
  const dt=1e-6
  for(const hand of ['R','L'])for(const armSlot of [-30,55,90])for(const id of ['four-seam','slider']){
    const pitch=makePitch({hand,id,armSlot,seed:.23,target:{x:0,y:0}})
    view.configure({...defaults,camera:'Plate'},pitch)
    const {p,lens}=pitcherFrame(view,{pitch,t:-dt},0)
    const omega=pitch.rpm*Math.PI/30
    const expected=rotation(pitch,-omega*dt)
    for(const [i,axis] of p.cover.entries()){
      const [x,y,z]=expected[i]
      near(dist(axis,pt(lens.side*x,y,z))/dt,0,.06)
    }
    const held=pitcherFrame(view,{pitch,t:-.23},0).p.cover
    for(let i=0;i<3;i++){
      near(length(held[i]),1)
      near(dot(held[i],held[(i+1)%3]),0)
    }
  }
})

test('the close camera fits the stitched cover and sculpted hand into the pitcher mesh',()=>{
  const close=Object.assign(Object.create(Scene.prototype),{w:7680,h:4320})
  const mesh=new Mesh()
  const pitch=makePitch({mph:95,seed:.23,target:{x:0,y:0}})
  close.configure({...defaults,camera:'Plate'},pitch)
  for(const t of [-.12,-.001,0,.018]){
    const {p}=pitcherFrame(close,{pitch,t},0)
    assert.ok(p.handDetail)
    assert.equal(Boolean(p.cover),t<0)
    buildPitcher(mesh,p)
    assert.ok(mesh.vertices.subarray(0,mesh.count*stride).every(Number.isFinite))
    assert.ok(mesh.elements<=mesh.indices.length)
  }
})

test('the return to each set position keeps a smooth hip height on the game clock',()=>{
  const practice=new Practice()
  for(const profile of filmed){
    practice.useProfile(profile.id,{blind:false})
    const pitch=practice.next()
    view.configure({...defaults,camera:'Plate'},pitch)
    const at=t=>pitcherFrame(view,{pitch,t},0).p
    const set=at(-Infinity)
    let last=at(.97)
    for(let ms=975;ms<=2000;ms+=5){
      const p=at(ms/1000)
      assert.ok(Math.abs(p.hip.y-last.hip.y)<.23,profile.name+' bounced at '+ms)
      assert.ok(dist(p.head,last.head)<.75,profile.name+' at '+ms)
      last=p
    }
    for(const joint of ['hip','driveAnkle','leadAnkle','driveToe','leadToe']){
      near(dist(last[joint],set[joint]),0)
    }
  }
})

test('the bare hand clears the thigh as the drive knee passes underneath it',()=>{
  const mesh=new Mesh()
  for(const coach of [false,true])for(let ms=800;ms<1400;ms+=5){
    const pose=delivery(ms/1000,{coach})
    const hip=pose.driveHip
    const thigh=sub(pose.driveKnee,hip)
    const axis=unit(thigh),depth=length(thigh)
    mesh.clear()
    throwingHand(mesh,pose)
    const v=mesh.vertices
    let closest=Infinity
    for(let i=0;i<mesh.count*stride;i+=stride){
      const x=v[i]-hip.x,y=v[i+1]-hip.y,z=v[i+2]-hip.z
      const along=x*axis.x+y*axis.y+z*axis.z
      if(along<0||along>depth)continue
      closest=Math.min(closest,x*x+y*y+z*z-along*along)
    }
    assert.ok(closest>5**2,'hand inside the pant leg at '+ms+' ms')
  }
})
