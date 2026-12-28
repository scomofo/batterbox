// The locker has its own static camera. It shares the in-game rig and gear,
// without using a play from the practice queue or changing the view at bat.
import { makePitch } from './physics.js'
import { drawHitter } from './hitter.js'
import { makeBat } from './maple.js'
import { playerChoices, playerStyle } from './playerStyle.js'
import './locker.css'

export function lockerMarkup(settings,select){
  const row=(key,label)=>select(key,label,settings[key],playerChoices[key])
  return `<div class="locker">
    <section class="locker-stage" aria-label="Hitter preview">
      <span class="locker-number" aria-hidden="true"></span>
      <canvas width="720" height="840" role="img"></canvas>
      <div class="locker-pose">
        <button data-action="readyPose" aria-pressed="true">Stance</button>
        <button data-action="hitPose" aria-pressed="false">Contact</button>
      </div>
    </section>
    <div class="locker-kit">
      <h3>Player</h3>
      ${row('jerseyNumber','Jersey number')}${row('skinTone','Skin tone')}${row('build','Build')}
      ${row('routine','Pre-pitch routine')}
      <h3>Equipment</h3>
      ${row('gear','Helmet & gloves')}${row('batFinish','Bat finish')}
      <p class="note">Your look stays with each saved pitch. Build and routine leave swing timing and reach unchanged.</p>
    </div></div>`
}

let bat
export function previewHitter(el,settings,contact=false){
  const canvas=el.querySelector('.locker-stage canvas')
  if(!canvas)return
  const {width:w,height:h}=canvas
  const c=canvas.getContext('2d')
  c.clearRect(0,0,w,h)
  const s={...settings,boxUp:0,boxIn:0,lights:'Sunset'}
  const pitch=makePitch({seed:.42,batter:s.batter,windup:1})
  const t=contact?pitch.duration:-1
  const swing=contact?{time:t,x:0,y:0,attack:8,batMph:74}:null
  const scale=contact?9.35:8.3
  const center={x:w/2+(s.batter==='L'?-1:1)*scale*(contact?22:35),y:h*(contact?.53:.57)}
  const poseTime=s.routine==='Classic'?0:1150
  drawHitter(c,{center,scale,pan:0},{settings:s,t,swing,pitch,connects:contact},poseTime,bat??=makeBat())
  el.querySelector('.locker-number').textContent=s.jerseyNumber
  canvas.setAttribute('aria-label',`Number ${s.jerseyNumber} · ${s.gear} gear · ${s.batFinish} bat · ${contact?'At contact':s.stance+' stance'}`)
  for(const b of el.querySelectorAll('.locker-pose button'))b.setAttribute('aria-pressed',String((b.dataset.action==='hitPose')===contact))
  const style=playerStyle(s)
  for(const [key,swatch] of [['skinTone',style.skin.color],['gear',style.kit.accent],['batFinish',style.finish.wood]]){
    el.querySelector('[data-key='+key+']').closest('label').style.setProperty('--sample',swatch)
  }
}
