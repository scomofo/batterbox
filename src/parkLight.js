import { paintCanyon } from './canyon.js'
import { arlingtonRoof } from './seriesPark.js'
import { createDome } from './dome.js'
import { paintHarbor } from './harbor.js'
import { Atmosphere, paintWeather } from './parkAtmosphere.js'
import './park.css'

const clamp=x=>Math.max(0,Math.min(x,1))
const fade=x=>x*x*(3-2*x)

// Grade the park once at its native size. Work in stadium coordinates so
// the floodlights stay fixed on their towers even as the camera pans.
function lightPark(layer,park){
  const w=layer.width=park.naturalWidth,h=layer.height=park.naturalHeight
  const c=layer.getContext('2d',{alpha:false,willReadFrequently:true})
  c.drawImage(park,0,0)
  const pixels=c.getImageData(0,0,w,h),d=pixels.data
  for(let row=0;row<h;row++){
    const y=row/h
    const field=fade(clamp((y-.477)/.033))
    for(let col=0;col<w;col++){
      const x=col/w,i=4*(row*w+col)
      const r=d[i],g=d[i+1],b=d[i+2]
      const edge=Math.abs(x-.5)*2
      // Shade the upper decks and skyline. Retain the cloud structure
      // in the blue hour sky and the warm light from the concourses.
      const roof=.43-(.04+.20*edge*edge)*fade(clamp((edge-.30)/.10))
      const sky=fade(clamp((roof+.03-y)/.045))
      const luma=.27*r+.62*g+.11*b
      const cloud=luma*(.55+y)
      const lamps=fade(clamp((edge-.64)/.08))*fade(clamp((.245-y)/.068))*
        fade(clamp((Math.min(r,g,b)-159)/87))
      const deck=(1-sky)*(.58+.45*fade(clamp((luma-86)/105)))
      const turf=field*(1-.19*edge*edge)
      const stands=deck*(1-field)
      const ambient=sky*(1-lamps)
      const light=lamps*sky*255
      d[i]=ambient*(3+.156*cloud)+light+stands*r*.87+turf*(r*.79+g*.035)
      d[i+1]=ambient*(8+.244*cloud)+light+stands*g*.95+turf*(g*.98+r*.03)
      d[i+2]=ambient*(22+.465*cloud)+light+stands*(b+15)+turf*(b*1.04+g*.22+7)
    }
  }
  c.putImageData(pixels,0,0)
  c.globalCompositeOperation='lighter'
  for(const side of [-1,1]){
    c.save()
    c.translate(w*(.5+.43*side),h*.131)
    c.rotate(-side*.3)
    c.scale(.136*w,.166*h)
    const glow=c.createRadialGradient(0,0,0,0,0,1)
    glow.addColorStop(0,'#d4eeff9c')
    glow.addColorStop(.36,'#9bdcff61')
    glow.addColorStop(1,'#5789ff00')
    c.fillStyle=glow
    c.fillRect(-1,-1,2,2)
    c.restore()
  }
}

function surface(){
  const layer=document.createElement('canvas')
  layer.width=1672
  layer.height=941
  layer.setAttribute('aria-hidden','true')
  return layer
}

export class ParkLighting {
  constructor(stadium){
    this.stadium=stadium
    this.air=new Atmosphere(stadium)
    this.park=new Image()
    const image=getComputedStyle(stadium).backgroundImage
    const url=image.match(/^url\(["']?(.*?)["']?\)$/)?.[1]
    this.park.onload=()=>this.set(this.mode,this.indoor,this.venue,this.weather,this.moment)
    if(url)this.park.src=url
  }
  set(mode,indoor=false,venue='Classic',weather='Clear',moment){
    this.moment=moment
    this.indoor=indoor||venue==='Toronto'
    this.mode=this.indoor?'Floodlights':mode
    this.venue=this.indoor?'Toronto':venue
    this.weather=this.indoor?'Clear':weather
    if(!this.park.naturalWidth)return
    const key=[this.mode,this.venue,this.weather,moment].join()
    if(key===this.key)return
    this.key=key
    this.air.set(this.venue,this.weather)
    const night=this.mode==='Floodlights'
    if(night&&!this.night){
      this.night=surface()
      lightPark(this.night,this.park)
    }
    if(this.indoor&&!this.dome){
      this.dome=createDome()
      this.stadium.append(this.dome)
    }
    if(this.dome)this.dome.hidden=!this.indoor
    this.composite=null
    if(!night&&this.venue==='Classic'&&this.weather==='Clear'){
      if(this.layer)this.layer.hidden=true
      return
    }
    if(!this.layer){
      this.layer=surface()
      this.stadium.prepend(this.layer)
    }
    this.layer.hidden=false
    const c=this.layer.getContext('2d',{alpha:false})
    c.drawImage(night?this.night:this.park,0,0)
    if(this.venue==='Harbor')paintHarbor(c,night)
    if(this.venue==='Canyon')paintCanyon(c,night,moment==='la2024')
    if(moment==='tampa2020')arlingtonRoof(c)
    paintWeather(c,this.weather,night)
  }
  update(game,now,pan){
    // A replay may have been recorded before the weather preference
    // changed. Avoid compositing a saved rain front over a static one.
    const weather=game.replay&&game.pitch?.conditions?'Live':game.settings.weather
    if(!this.indoor&&weather&&weather!==this.weather){
      this.set(this.mode,false,this.venue,weather,this.moment)
    }
    if(this.key)this.air.update(game,now,pan)
  }
  // The clip recorder caches this static panorama, including the roof.
  // Animated layers are then composited separately, frame by frame.
  get current(){
    const base=this.layer&&!this.layer.hidden?this.layer:this.park
    if(!this.dome||this.dome.hidden)return base
    if(!this.composite){
      this.composite=surface()
      const c=this.composite.getContext('2d')
      c.drawImage(base,0,0)
      c.drawImage(this.dome,0,0)
    }
    return this.composite
  }
  recordLayer(c,width,height,portrait,pan){
    const {canvas}=this.air
    if(canvas.hidden)return
    const span=Math.max(width,Math.ceil(1.58*height))
    const x=clamp(.5+pan/(span-width||1))*(span-width)
    c.drawImage(canvas,-x,portrait?-.094*height:0,span,height*canvas.height/941)
  }
}
