import { drawPark } from './telecastPark.js'
import { parkNames, venueSettings } from './presentation.js'
import { weatherAt, weatherLabel } from './weather.js'
import { rain } from './parkAtmosphere.js'

const mix=(a,b,t)=>a+(b-a)*t
const duration=6400

// A descending crane behind home plate. Yaw, pitch, and focal length are
// derived in field coordinates. Every bag, stanchion and deck is projected
// again from this position as the camera moves toward the playing surface.
export function flyoverLens(w,h,t){
  const k=t*t*(3-2*t)
  const x=mix(-146,46,k)+Math.sin(k*Math.PI)*46
  const z=mix(-254,-114,k)
  const y=mix(145,47,k)
  const aim=mix(98,58,k)
  const yaw=Math.atan2(-x,aim-z)
  const pan=Math.sin(yaw),face=Math.cos(yaw)
  const pitch=Math.atan2(y,Math.hypot(x,aim-z))
  const down=Math.sin(pitch),ahead=Math.cos(pitch)
  const focal=Math.min(h*1.29,w*1.36)*mix(1,1.14,k)
  const cy=h*mix(.655,.581,k)
  function project(u,v,altitude=0){
    const dx=u-x,dz=v-z
    const along=dx*pan+dz*face
    const d=along*ahead+(y-altitude)*down
    const k=focal/Math.max(4,d)
    return {x:w/2+(dx*face-dz*pan)*k,y:cy+((y-altitude)*ahead-along*down)*k,k,d}
  }
  return {project,origin:{x,y,z},scale:project(0,60).k,flyover:true,yaw}
}

function paint(c,w,h,t,settings,panorama,conditions){
  const lens=flyoverLens(w,h,t)
  lens.panorama=panorama
  const fast=settings.graphics==='Performance'
  c.save()
  drawPark(c,w,h,lens,settings,fast,t*duration/1000)
  const sky=conditions?.sky??settings.weather
  if(sky!=='Clear'){
    c.fillStyle=sky==='Mist'?'#b2c8dd46':'#10294754'
    c.fillRect(0,0,w,h)
    if(sky==='Rain'&&!fast){
      c.scale(w/1672,h/941)
      rain(c,t*duration/1000,conditions)
    }
  }
  c.restore()
}

let active=null
export function flyoverActive(){return !!active}
export function skipFlyover(){active?.close()}

export function showFlyover(options,panorama,current){
  if(active)return
  const settings=venueSettings(options)
  const conditions=settings.weather==='Live'?current??weatherAt(settings):undefined
  const dialog=document.createElement('dialog')
  const native=typeof dialog.showModal==='function'
  const previous=document.activeElement
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)')
  const name=parkNames[settings.park]??parkNames.Classic
  dialog.className='park-flight'
  dialog.setAttribute('aria-label',name+' stadium flyover')
  dialog.innerHTML='<canvas aria-hidden="true"></canvas><div class="flight-id">BATTER<span>BOX</span></div>'+
    '<div class="flight-info"><small>Ballpark tour</small><strong></strong><div></div></div>'+
    '<button type="button" autofocus></button><i aria-hidden="true"></i>'
  const button=dialog.querySelector('button'),canvas=dialog.querySelector('canvas')
  const line=dialog.querySelector('i')
  dialog.querySelector('strong').textContent=name
  const condition=settings.park==='Toronto'?'Roof closed':weatherLabel(conditions)||settings.weather
  dialog.querySelector('.flight-info div').textContent=settings.lights+'  •  '+condition+'  •  398 ft to center'
  const c=canvas.getContext('2d',{alpha:false})
  let frame,start,last=-Infinity
  function close(){
    if(!active||active.close!==close)return
    active=null
    cancelAnimationFrame(frame)
    window.removeEventListener('resize',resize)
    reduced.removeEventListener?.('change',resize)
    if(native)dialog.close()
    dialog.remove()
    if(!native)previous?.focus()
  }
  function tick(now){
    if(!active||active.close!==close)return
    start??=now
    const t=reduced.matches?.58:Math.min(1,(now-start)/duration)
    if(t>=1)return close()
    if(now-last>(settings.graphics==='Performance'?49:31)){
      last=now
      paint(c,canvas.width,canvas.height,t,settings,panorama,conditions)
      line.style.transform='scaleX('+t+')'
    }
    if(!reduced.matches)frame=requestAnimationFrame(tick)
  }
  function resize(){
    cancelAnimationFrame(frame)
    const w=Math.max(1,dialog.clientWidth),h=Math.max(1,dialog.clientHeight)
    const dpr=Math.min(window.devicePixelRatio||1,1.6,
      Math.sqrt((settings.graphics==='Performance'?760000:2100000)/(w*h)))
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)
    button.textContent=reduced.matches?'Back':'Skip'
    line.hidden=reduced.matches
    last=-Infinity
    tick(performance.now())
  }
  dialog.addEventListener('cancel',e=>{e.preventDefault();close()})
  dialog.addEventListener('keydown',e=>{
    if(!native&&e.key==='Tab')e.preventDefault()
    if(['Escape','Enter','NumpadEnter','Space'].includes(e.code)){
      e.stopPropagation();e.preventDefault();if(!e.repeat)close()
    }
  })
  dialog.addEventListener('click',close)
  active={close}
  document.body.append(dialog)
  if(native)dialog.showModal()
  else{
    dialog.setAttribute('open','')
    dialog.setAttribute('role','dialog')
    dialog.setAttribute('aria-modal','true')
    button.focus()
  }
  reduced.addEventListener?.('change',resize)
  window.addEventListener('resize',resize)
  resize()
}
