import { battingSole as sole } from './cleats.js'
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

// Cast the silhouette away from the sunset. Draw a single mask at dirt
// resolution so crossing limbs don't darken the same patch of clay twice.
let shade
function castShadow(c,p){
  if(!shade){
    const canvas=document.createElement('canvas')
    canvas.width=384
    canvas.height=104
    shade=canvas.getContext('2d')
  }
  const w=p.world,dir=p.mirror?-1:1
  function cast(q){
    const height=rearSpike.y-q.y
    return ground(q.x+height*.75*dir,q.z-height*.49)
  }
  shade.setTransform(2,0,0,2,256,-14)
  shade.clearRect(-128,7,192,52)
  shade.fillStyle=shade.strokeStyle='#100c1a'
  shade.lineCap='round'
  function limb(path,r){
    shade.beginPath()
    for(const point of path){
      const q=cast(point)
      shade.lineTo(q.x,q.y)
    }
    shade.lineWidth=r*2
    shade.stroke()
  }
  limb([w.trailHeel,w.pivotKnee,w.trailHip],3.5)
  limb([w.leadAnkle,w.leadKnee,w.leadHip],3.1)
  limb([w.hip,w.chest],8.2)
  limb([w.leadShoulder,w.trailShoulder],4)
  limb([w.neck,w.head],5)
  limb([w.trailShoulder,w.trailElbow,w.trailHand],2.6)
  limb([w.leadShoulder,w.leadElbow,w.leadHand],2.6)
  limb([w.knob,w.tip],1.16)
  c.save()
  c.globalAlpha*=.31
  // Blur the small mask before enlarging it, keeping the cost independent
  // of the game's display resolution.
  shade.save()
  shade.setTransform(1,0,0,1,0,0)
  shade.filter='blur(3px)'
  shade.globalCompositeOperation='copy'
  shade.drawImage(shade.canvas,0,0)
  shade.restore()
  c.drawImage(shade.canvas,-128,7,192,52)
  c.restore()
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
