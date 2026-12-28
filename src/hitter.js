import { renderBat } from './maple.js'
import { drawPlayer3d } from './player3d.js'
import { drawFooting,drawDust } from './footing.js'
import { hitterPose } from './hitterPose.js'
import { jersey } from './hitterJersey.js'
import { head } from './hitterHead.js'
import { arm,hand } from './hitterArms.js'
import { legs,belt } from './hitterLegs.js'

function maple(c,bat,p,scale){
  // The rasterizer works in display pixels. Undo the body scale while
  // keeping the knob and barrel in the same camera space as the palms.
  const {knob,tip}=p
  const dx=tip.x-knob.x,dy=tip.y-knob.y
  const len=Math.hypot(dx,dy)*scale
  const facing=(knob.z-tip.z)/33
  c.save()
  c.translate(knob.x,knob.y)
  c.scale(1/scale,1/scale)
  c.rotate(Math.atan2(dx,-dy))
  // Counter the canvas reflection in the woodgrain and lettering.
  if(p.mirror)c.scale(-1,1)
  renderBat(c,bat,{style:p.style,len,facing,tip:{units:tip.k*scale},handScale:knob.k*scale/23,roll:-p.batRoll})
  c.restore()
}

export function drawHitter(c,view,game,now,bat){
  const p=hitterPose(game,now)
  p.night=game.settings.lights==='Floodlights'
  p.fast=game.fast
  p.detail=game.settings.graphics==='Detail'
  const {center,scale,pan}=view
  c.save()
  c.translate(center.x-pan,center.y)
  c.scale(p.mirror?-scale:scale,scale)
  c.lineCap=c.lineJoin='round'
  drawFooting(c,p,scale)
  c.imageSmoothingQuality='medium'
  // A short exposure in simulation time has the same length in replay.
  // Leave the pinned collision frame sharp for checking barrel position.
  const previous=!game.fast&&p.tau>-.12&&p.tau<.19&&Math.abs(p.sinceImpact)>.002
    ?hitterPose(Object.assign(Object.create(game),{t:game.t-.0034}),now):null
  if((p.detail||!view.drawLoad?.(c,game,scale,now))&&!drawPlayer3d(c,p,scale,previous))drawCanvasHitter(c,p,bat,scale)
  drawDust(c,p,scale)
  c.restore()
}

function drawCanvasHitter(c,p,bat,scale){
  legs(c,p)
  const nearLead=p.turn>Math.PI/2
  const handsBack=p.leadHand.z+p.trailHand.z>2*(p.chest.z+2)
  function grip(){
    maple(c,bat,p,scale)
    const leadFirst=p.leadHand.z>=p.trailHand.z
    hand(c,p,leadFirst)
    hand(c,p,!leadFirst)
  }
  arm(c,p,!nearLead)
  if(handsBack){
    arm(c,p,nearLead)
    grip()
  }
  jersey(c,p)
  belt(c,p)
  head(c,p)
  // As the hands pass the torso the near sleeve is still visible, but
  // the forearm on the far side must disappear behind the jersey.
  c.save()
  if(handsBack){
    const x=p.chest.x, y=p.chest.y
    // Round the occluding edge along the upper arm on the visible side.
    const side=nearLead?-1:1
    const cover=nearLead?1:Math.max(0,Math.min(1,(p.turn-1.04)/.48))
    const edge=x+side*(-8+cover*12)
    c.beginPath()
    c.moveTo(edge,y-9)
    c.bezierCurveTo(edge-side*.7,y+1,edge+side*2,y+6,edge+side*4.8,y+8)
    c.lineTo(edge+side*6,y+25)
    c.lineTo(x+side*55,y+25)
    c.lineTo(x+side*55,y-9)
    c.closePath()
    c.clip()
  }
  arm(c,p,nearLead)
  c.restore()
  if(!handsBack)grip()
}
