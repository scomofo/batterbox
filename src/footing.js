import { battingSole as sole } from './cleats.js'
import { groundShadow } from './groundShadow.js'
import {projectHitter,rearSpike} from './hitterPose.js'
import {solePoint} from './sculptLegs.js'

const ground=(x,z)=>projectHitter({x,y:rearSpike.y,z})
const clamp=x=>Math.max(0,Math.min(1,x))

// A fixed scatter keeps the dirt in place during camera motion and gives
// replay and slow motion the same flight paths, independent of frame rate.
function scatter(count,seed){
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  return Array.from({length:count},(_,i)=>({
    u:rand(),v:rand(),size:rand(),speed:rand(),delay:rand(),angle:(i+rand())/count*Math.PI*2,
  }))
}
const cuts=scatter(32,829)
const grains=scatter(30,176)
const motes=scatter(12,77)

// The high bank throws the shadow upfield, while the sun is almost
// behind the player. Only reflect the rig. Both lights stay over the
// third-base side of the park when the batter switches boxes.
function castShadow(c,p){
  const w=p.world,dir=p.mirror?-1:1
  const parts=[
    [3.15,w.trailHeel,w.pivotKnee,w.trailHip],
    [2.92,w.leadAnkle,w.leadKnee,w.leadHip],
    [7.5,w.hip,w.chest],[4,w.leadShoulder,w.trailShoulder],[4.6,w.neck,w.head],
    [2.31,w.trailShoulder,w.trailElbow,w.trailHand],
    [2.31,w.leadShoulder,w.leadElbow,w.leadHand],[.86,w.knob,w.tip]
  ]
  function flood(q){
    const h=Math.max(0,rearSpike.y-q.y)
    const a=ground(q.x+dir*.82*h,q.z+.52*h)
    a.edge=(.5+.042*h)*a.k
    return a
  }
  groundShadow(c,parts,flood,.54,'#24111a',.21,p.fast)
  if(p.fast)return
  // The opposite bank produces a much fainter cross-shadow under the roof.
  if(p.night){
    groundShadow(c,parts,q=>{
      const h=Math.max(0,rearSpike.y-q.y)
      const a=ground(q.x-dir*.64*h,q.z+.44*h)
      a.edge=(.45+.09*h)*a.k
      return a
    },.5,'#08172a',.115)
  }
  // The long sunset rays from the upper body pass behind the camera.
  // Stop the projection beyond the visible dirt, well before the lens.
  // Use the same foreshortening for the gradient as for the paths.
  const flatten=.66
  function sun(q){
    const h=Math.max(0,rearSpike.y-q.y)
    const reach=h/(p.night?1:.34)
    const a=ground(q.x+dir*reach,Math.max(-60,q.z-.85*reach))
    a.edge=(.28+.036*h)*a.k
    a.faded=a.y>=62
    return a
  }
  const ink=c.createLinearGradient(0,22/flatten,0,62/flatten)
  ink.addColorStop(0,'#0f142b')
  ink.addColorStop(.48,'#141329c0')
  ink.addColorStop(1,'#14132900')
  groundShadow(c,parts,sun,flatten,ink,.28)
}

function soft(c,x,y,rx,ry,color,opacity){
  c.save()
  c.translate(x,y)
  c.scale(rx,ry)
  const g=c.createRadialGradient(0,0,0,0,0,1)
  g.addColorStop(0,color)
  g.addColorStop(.48,color+'88')
  g.addColorStop(1,color+'00')
  c.globalAlpha*=opacity
  c.fillStyle=g
  c.fillRect(-1,-1,2,2)
  c.restore()
}

// Short spike tracks and their raised edges in the two well-worn patches.
// Project both ends onto the dirt so the cuts follow the plane of the box.
function scuffs(c,scale,{boxIn,boxUp}){
  c.save()
  for(const [i,r] of cuts.entries()){
    const rear=i%2===0
    const x=boxIn+(rear?rearSpike.x+4-14*r.u:-36+12*r.u)
    const z=boxUp+(rear?rearSpike.z+3-7*r.v:2+18*r.v)
    const a=ground(x,z)
    const b=ground(x+(rear?.55:1.3)*r.speed,z+(rear?-1:1)*(.6+r.size*2))
    c.lineWidth=Math.max(.65/scale,.06+r.size*.13)
    c.globalAlpha=.2+.36*r.delay
    c.strokeStyle='#150c11'
    c.beginPath()
    c.moveTo(a.x,a.y)
    c.lineTo(b.x,b.y)
    c.stroke()
    c.fillStyle='#b46c47'
    c.fillRect(b.x,b.y-.14,.08+r.size*.24,.12)
  }
  c.restore()
}

// Spread and lighten the occlusion as the sole lifts. Keep a tight shadow
// around the rear toe, which stays in the clay throughout the pivot.
function soleShadow(c,shoe,lift){
  const heel=shoe(sole.heel,sole.depth,0),toe=shoe(sole.front,sole.depth,0)
  const a=ground(heel.x,heel.z),b=ground(toe.x,toe.z)
  const angle=Math.atan2(b.y-a.y,b.x-a.x)
  const len=Math.hypot(b.x-a.x,b.y-a.y)
  const k=(a.k+b.k)*.5
  c.save()
  c.translate(a.x,a.y)
  c.rotate(angle)
  soft(c,len*.5,0,len*.76+k*(1+lift),k*(1.8+lift),'#1b1119',.58-.4*lift)
  soft(c,len*.5,.16,len*.64+k,.98*k,'#0e080e',.94*(1-lift)**3)
  c.restore()
}

export function drawFooting(c,p,scale){
  scuffs(c,scale,p)
  castShadow(c,p)
  soleShadow(c,solePoint(p,true),p.lift)
  const rear=solePoint(p,false)
  soleShadow(c,rear,p.pivot)
  const toe=ground(rearSpike.x+p.boxIn,rearSpike.z+p.boxUp)
  soft(c,toe.x-.8,toe.y+.14,3.5,1.45,'#120a10',.83)
  // The two front studs rotate about a fixed centre. Their short cuts
  // stay on the dirt as the lifted heel swings toward the camera.
  for(const side of [-1,1]){
    const stud=rear(sole.front,sole.depth,side*sole.spread)
    const b=ground(stud.x,stud.z)
    soft(c,b.x,b.y,.99,.38,'#0d070a',.9)
    if(!p.pivot)continue
    const a=ground(rearSpike.x+p.boxIn,rearSpike.z+p.boxUp+side*sole.spread)
    c.save()
    c.globalAlpha*=.78*clamp(4*p.pivot)
    c.beginPath()
    c.moveTo(a.x,a.y)
    c.lineTo(b.x,b.y)
    c.lineWidth=.28
    c.strokeStyle='#1c0b0b'
    c.stroke()
    c.fillStyle='#ad633e'
    c.fillRect(b.x-.26*side,b.y-.09,.18,.095)
    c.restore()
  }
}

function kick(c,scale,x,z,t,power){
  if(!(t>0&&t<.42))return
  c.save()
  // A few diffuse wisps stay low while the heavier crumbs fall back.
  for(const r of motes){
    const age=t-.055*r.delay
    if(age<=0)continue
    const fade=clamp(age/.055)*clamp(1-age/.35)**2
    const reach=(2.7+age*(8+12*r.speed))*power
    const a=projectHitter({x:x+reach*Math.cos(r.angle),z:z+reach*Math.sin(r.angle),
      y:rearSpike.y-(.28+age*(3+7*r.v))*power})
    const radius=(1.6+age*12+r.size)*a.k*power
    soft(c,a.x,a.y,radius,radius*(.38+.26*r.u),'#ca8d64',fade*.15*power)
  }
  for(const r of grains){
    const age=t-.06*r.delay
    const height=age*((19+32*r.v)*power-193*age) // gravity in inches/s²
    if(age<=0||height<=0)continue
    const reach=(1.6+r.u*1.4+age*(10+28*r.speed))*power
    const a=projectHitter({x:x+reach*Math.cos(r.angle),z:z+reach*Math.sin(r.angle),
      y:rearSpike.y-height})
    const size=Math.max(.8/scale,(.08+.2*r.size**2)*a.k*power)
    c.globalAlpha=.42*clamp(1-height/2)
    c.fillStyle='#180b11'
    c.fillRect(a.x,a.y+height*a.k,size,size*.4)
    c.globalAlpha=.86*clamp(height/.48)
    c.fillStyle=r.size>.58?'#50281d':'#dc9867'
    c.fillRect(a.x,a.y,size,size*.8)
    c.fillStyle='#e6a26d'
    c.fillRect(a.x,a.y,size*.75,size*.26)
  }
  c.restore()
}

export function drawDust(c,p,scale){
  // An early cut forces the lead foot down before the scheduled plant.
  const planted=Math.max(p.sincePlant,p.sinceImpact+.042)
  kick(c,scale,-31+p.boxIn,15+p.boxUp,planted,.84)
  kick(c,scale,rearSpike.x-1+p.boxIn,rearSpike.z+p.boxUp,p.sincePivot-.015,.82)
}
