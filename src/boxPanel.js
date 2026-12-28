import { boxLimits, boxPosition } from './box.js'
import { icon } from './icons.js'
import { stances } from './presentation.js'
import './boxPanel.css'

const axes={
  boxIn:['Distance from plate','Farther','Closer'],
  boxUp:['Box depth','Toward catcher','Toward pitcher']
}

function distance(key,value){
  if(!value)return '0″'
  const direction=key==='boxIn'?(value>0?'closer':'farther'):(value>0?'up':'back')
  return Math.abs(value)+'″ '+direction
}
export function boxSummary({boxIn,boxUp}){
  return [boxIn&&distance('boxIn',boxIn),boxUp&&distance('boxUp',boxUp)].filter(Boolean).join(' · ')||'Centered'
}

function slider(key){
  const [label,left,right]=axes[key]
  const [min,max]=boxLimits[key]
  return `<label class="slider" style="--neutral:${-100*min/(max-min)}%">
    <span>${label}<output></output></span>
    <input type="range" data-key="${key}" min="${min}" max="${max}" step="1" aria-label="${label}">
    <small><span>${left}</span><span>${right}</span></small>
  </label>`
}

// The view looks from the catcher toward the mound. All SVG distances
// are inches relative to the middle of the plate's front edge.
function diagram(){
  return `<div class="box-field" tabindex="0" role="group" aria-label="Batter’s position from above" aria-describedby="box-help">
    <svg viewBox="-71 -47 142 111" aria-hidden="true">
      <defs>
        <pattern id="box-grid" x="-62.5" y="-27.5" width="12" height="12" patternUnits="userSpaceOnUse">
          <path d="M0 12V0H12" fill="none" stroke="white" stroke-width=".35" opacity=".35"/>
        </pattern>
        <g id="box-shoe">
          <path d="M-5-1.8Q-4-3-1-2.5Q1-2 4-3C10-4 11 1 8 2.6Q6 4 1 3L-4 2.6Q-6 2.5-5-1.8Z" fill="currentColor" stroke="#162518" stroke-width=".5"/>
          <path d="M-4-.6Q-3-2-1-1.2L1 0L-1 1.3Q-4 2-4-.6" fill="#28322a"/>
          <path d="M2-1.4v2.7M3.6-1.6v3M5.2-1.7v3" fill="none" stroke="#334519" stroke-width=".7"/>
        </g>
      </defs>
      <path d="M-44.5-27.5L-64-47M44.5-27.5L64-47" stroke="#c4d2e4" stroke-width=".65" opacity=".55"/>
      <path d="M-62.5-27.5h48v72h-48zM14.5-27.5h48v72h-48z" fill="none" stroke="#788aa1" stroke-width=".85"/>
      <path d="M-8.5 0h17v8.5L0 17l-8.5-8.5z" fill="#edf3fc"/>
      <text x="0" y="-34.5">PITCHER</text>
      <path d="M-1.9-41L0-43l1.9 2M0-43v4" fill="none" stroke="currentColor" stroke-width=".7"/>
      <text x="0" y="56.5">CATCHER</text>
      <g data-facing>
        <rect x="-62.5" y="-27.5" width="48" height="72" fill="#c0fa3714" stroke="currentColor" stroke-width=".9"/>
        <rect x="-62.5" y="-27.5" width="48" height="72" fill="url(#box-grid)"/>
        <g data-feet>
          <path d="M1-10L-1 10" stroke="currentColor" stroke-width=".55" stroke-dasharray="1.2 1" fill="none"/>
          <use href="#box-shoe" data-lead transform="translate(2.8 -11.25) rotate(-17)"/>
          <use href="#box-shoe" transform="translate(-2.7 11.25) scale(1 -1)"/>
          <circle r="6.1" fill="#122131" stroke="currentColor" stroke-width=".65"/>
          <path d="M0-4V4M-4 0H4M-1.4-2.5L0-4l1.4 1.5M-1.4 2.5L0 4l1.4-1.5M-2.5-1.4L-4 0l1.5 1.4M2.5-1.4L4 0 2.5 1.4"
            stroke="currentColor" stroke-width=".6" stroke-linejoin="round" fill="none"/>
        </g>
      </g>
    </svg>
  </div>`
}
export function boxMarkup(battingSide){
  return `<div class="box-layout">
    <div>${diagram()}
      <p class="note" id="box-help">Drag the cleats or use <span class="box-key">the arrow keys</span><span class="box-pad">the D-pad</span> to move.</p>
    </div>
    <div class="box-controls">
      ${battingSide}
      ${slider('boxIn')}${slider('boxUp')}
      <p class="note">Step closer to reach outside pitches. Move back for a little more time to swing.</p>
      <div class="box-actions">
        <button data-action="centerBox">${icon('reset')} Reset position <kbd class="box-key">X</kbd><kbd class="box-pad">X / □</kbd></button>
        <button data-action="close" class="primary">Done <kbd class="box-key">Enter</kbd><kbd class="box-pad">A / ✕</kbd></button>
      </div>
    </div>
  </div>`
}

export class BoxPanel {
  constructor(panel,settings,change,close,padMode){
    const el=this.el=panel.querySelector('.box-layout')
    this.settings=settings
    this.change=change
    this.close=close
    this.field=el.querySelector('.box-field')
    el.classList.toggle('using-pad',padMode)
    this.field.onpointerdown=e=>this.drag(e)
    this.field.onlostpointercapture=()=>{this.field.onpointermove=null}
    this.render()
    this.field.focus({preventScroll:true})
  }
  render(){
    const {boxIn,boxUp,batter}=this.settings
    const side=this.el.querySelector('[data-key=batter]')
    side.value=batter
    this.el.querySelector('[data-key=stance]').value=this.settings.stance
    this.field.querySelector('[data-lead]').setAttribute('transform',
      this.settings.stance==='Open'?'translate(-3.6 -13.25) rotate(-33)':'translate(2.8 -11.25) rotate(-15.5)')
    this.field.querySelector('[data-facing]').setAttribute('transform',batter==='L'?'scale(-1 1)':'')
    this.field.querySelector('[data-feet]').setAttribute('transform',`translate(${-37+boxIn} ${7.25-boxUp})`)
    this.field.setAttribute('aria-label','Batter’s position from above · '+boxSummary(this.settings))
    for(const key of Object.keys(axes)){
      const input=this.el.querySelector(`[data-key="${key}"]`)
      const value=this.settings[key]
      input.value=value
      input.style.setProperty('--pct',(value-input.min)*100/(input.max-input.min)+'%')
      input.setAttribute('aria-valuetext',distance(key,value))
      input.closest('label').querySelector('output').textContent=distance(key,value)
    }
    this.el.querySelector('[data-action=centerBox]').disabled=!boxIn&&!boxUp
  }
  update({boxIn,boxUp,batter,stance=this.settings.stance}){
    const s=this.settings
    const {boxIn:x,boxUp:z}=boxPosition({boxIn:Number(boxIn??s.boxIn),boxUp:Number(boxUp??s.boxUp)})
    const side=batter??s.batter
    if(s.boxIn===x&&s.boxUp===z&&s.batter===side&&s.stance===stance)return
    Object.assign(s,{boxIn:x,boxUp:z,batter:side,stance})
    this.render()
    this.change()
  }
  reset(){
    this.update({boxIn:0,boxUp:0})
    this.field.focus({preventScroll:true})
  }
  drag(e){
    if(e.button!==0||!e.isPrimary)return
    const facing=this.field.querySelector('[data-facing]')
    const matrix=facing.getScreenCTM().inverse()
    const point=ev=>new DOMPoint(ev.clientX,ev.clientY).matrixTransform(matrix)
    const start=point(e)
    if(!e.target.closest('[data-feet]')){
      if(start.x< -62.5||start.x> -14.5||start.y< -27.5||start.y>44.5)return
      this.update({boxIn:start.x+37,boxUp:7.25-start.y})
    }
    const {boxIn,boxUp}=this.settings
    this.field.setPointerCapture(e.pointerId)
    this.field.onpointermove=ev=>{
      const p=point(ev)
      this.update({boxIn:boxIn+p.x-start.x,boxUp:boxUp+start.y-p.y})
    }
  }
  move(direction){
    const {boxIn,boxUp,batter}=this.settings
    const sign=batter==='R'?1:-1
    if(direction==='Left'||direction==='Right')
      this.update({boxIn:boxIn+(direction==='Right'?sign:-sign)})
    else this.update({boxUp:boxUp+(direction==='Up'?1:-1)})
  }
  keydown(e){
    if(e.altKey||e.ctrlKey||e.metaKey)return
    this.el.classList.remove('using-pad')
    if(e.code==='KeyX')this.reset()
    else if(e.target===this.field&&e.key.startsWith('Arrow'))this.move(e.key.slice(5))
    else if((e.target===this.field||e.target.type==='range')&&e.key==='Enter')this.close()
    else return
    e.preventDefault()
    // Closing here must not send the same Enter to the pitch shortcut.
    e.stopPropagation()
  }
  pad(code){
    this.el.classList.add('using-pad')
    if([0,1,9,10].includes(code))return this.close()
    if(code>=12&&code<=15)this.move(['Up','Down','Left','Right'][code-12])
    if(code===2)this.reset()
    if(code===3)this.update({batter:this.settings.batter==='L'?'R':'L'})
    if(code===4||code===5)this.update({stance:stances[(stances.indexOf(this.settings.stance)+(code===5?1:-1)+stances.length)%stances.length]})
  }
}
