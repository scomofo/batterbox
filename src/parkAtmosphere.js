import { skyAndShade, paintLiveSky } from './parkSky.js'
import { parkColors, plateBullpens } from './parkLife.js'
import { randomStream } from './harbor.js'
import { parkNames } from './presentation.js'
import { gameHeading, matchup } from './matchup.js'

const boards={
  Canyon:[[702,266,268,84]],
  Classic:[[521,332,144,64],[1007,332,144,64]],
  Harbor:[[704,275,264,84]],
  Toronto:[[666,254,340,99]]
}

// The display reads the running game clock. No hidden pitch data or
// projected winners are shown before the umpire has ruled on the play.
export function boardInfo(game,venue){
  const {scoreState:score,count,result,celebration,replay}=game
  const {balls=0,strikes=0,outs=0}=score??count??{}
  const heading=gameHeading(score)||(venue==='Classic'?'BATTERBOX':parkNames[venue].toUpperCase())
  const title=replay?'REPLAY':heading
  const line=balls+'–'+strikes+'   •   '+outs+' OUT'+(outs===1?'':'S')
  if(score?.arcade){
    const {mode,points,total,played}=score.arcade
    return [title,points+(mode==='derby'?' HR':' PTS'),(total-played)+' LEFT']
  }
  if(celebration?.play.champion)return [title,'CHAMPIONS',matchup(score).homeName.toUpperCase()]
  if(celebration||score?.status==='won'){
    const decision=matchup(score).clincher?'SERIES WON':(score?.career||score?.league)&&!celebration?'WIN':'WALK-OFF'
    return [title,decision,score?score.home+' – '+score.away:'']
  }
  if(result?.contact&&Number.isFinite(result.exitMph)){
    const name=game.resolved?game.record?.play?.title??result.outcome:null
    return [title,name?.toUpperCase()??'EXIT VELOCITY',result.exitMph+' MPH']
  }
  if(score){
    const {awayCode,homeCode}=matchup(score)
    return [title,awayCode.toUpperCase()+' '+score.away+'–'+score.home+' '+homeCode.toUpperCase(),line]
  }
  return [title,balls+' – '+strikes,outs+' OUT'+(outs===1?'':'S')]
}

function videoBoard(c,venue,lines,moment){
  const vintage=moment==='toronto1993'
  const palette={
    Canyon:['#80332e','#ffc591','#ffeac7'],Harbor:['#08424d','#72fadb','#fdd076'],Classic:['#073837','#adffb1','#ffe097'],Toronto:['#164e9c','#8bdaff','#ffffff']
  }[venue]
  const [dark,light,accent]=vintage?['#391b0b','#ffbb57','#ffdca4']:
    moment==='la2024'?['#0b2760','#79caff','#fff']:
    moment==='tampa2020'?['#041e42','#90d8ff','#ffdb66']:palette
  for(const [x,y,w,h] of boards[venue]){
    c.save()
    c.translate(x,y)
    if(venue!=='Toronto'){
      c.fillStyle='#102331'
      if(venue==='Classic'){
        // Both pylons reach down behind the tree line.
        for(const u of [13,w-29]){
          c.fillRect(u,h,15,32)
          c.fillStyle='#395469'
          c.fillRect(u+2,h,3,30)
          c.fillStyle='#102331'
          c.fillRect(u-3,h+29,20,4)
        }
        c.fillRect(20,h+8,w-40,3)
        c.lineWidth=2
        c.strokeStyle='#122231'
        c.beginPath()
        c.moveTo(28,h+26)
        c.lineTo(w-29,h+6)
        c.moveTo(w-29,h+26)
        c.lineTo(28,h+6)
        c.stroke()
      }
      c.fillRect(-7,-7,w+14,h+14)
      c.fillStyle='#7298a3'
      c.fillRect(-5,-6,w+10,1)
      c.fillStyle='#030d1a'
      c.fillRect(-3,-3,w+6,h+6)
    }
    c.scale(w/300,h/100)
    const classic=venue==='Classic'
    const g=c.createLinearGradient(0,0,0,100)
    g.addColorStop(0,dark)
    g.addColorStop(1,vintage?'#180e0b':'#071731')
    c.fillStyle=g
    c.fillRect(0,0,300,100)
    for(const side of [-1,1]){
      for(let j=0;j<(classic?2:3);j++){
        const dx=side*(146-j*11)
        c.strokeStyle=j===1?accent:light
        c.lineWidth=4
        c.beginPath()
        c.moveTo(150+dx,4)
        c.lineTo(150+dx-side*23,50)
        c.lineTo(150+dx,96)
        c.stroke()
      }
    }
    c.textAlign='center'
    c.fillStyle=light
    c.font='bold '+(classic?20:17)+'px sans-serif'
    c.fillText(lines[0],150,22,190)
    c.fillStyle=vintage?'#ffce71':'#fff'
    c.font=vintage?'bold 40px monospace':'italic 900 '+(classic?48:44)+'px Barlow,sans-serif'
    c.fillText(lines[1],150,65,184)
    c.fillStyle=accent
    c.font='bold 20px sans-serif'
    c.fillText(lines[2],150,92,190)
    c.fillStyle='#00061935'
    for(let v=0;v<100;v+=3)c.fillRect(0,v,300,1)
    if(vintage){
      c.fillStyle='#17090044'
      for(let x=0;x<300;x+=3)c.fillRect(x,0,1,100)
    }
    c.restore()
  }
}

const rand=randomStream(2821)
const shirts=['#e5944c','#9fc6e4','#ba4851','#e2e2ca','#4382ad']
const fans=Array.from({length:620},(_,i)=>{
  const fromCenter=211+rand()*623
  const x=836+fromCenter*(i%2?1:-1)
  return {x,y:447-rand()*(fromCenter<345?8:21),offset:rand()*6.28,rate:rand(),color:i%3?shirts[i%5]:null}
}).sort((a,b)=>a.y-b.y)
const drizzle=Array.from({length:540},()=>({x:rand()*1672,y:rand()*941,v:rand()}))

// One fan pass per section. A wave travels out from the landing area
// after hard contact. Keep the dark sightline behind the pitcher clear.
export function riseAt(age,distance){
  const t=Math.max(0,Math.min(1,(age-.00067*distance)*2.56))
  return t*t*(3-2*t)
}

function crowd(c,clock,energy,focus,age,park){
  const [wall,home,accent]=parkColors[park]
  c.lineWidth=1.24
  c.strokeStyle='#e4bd98'
  const arms=new Path2D()
  for(const fan of fans){
    const {x,offset,rate,color}=fan
    const dist=Math.abs(focus-x)
    const cheer=rate<energy?riseAt(age,dist):0
    const wave=Math.sin(clock*(4+3*rate)-dist*.009+offset*.66)
    const sway=Math.sin(clock*(1.68+rate)+offset)
    const lean=sway*(.52+.78*cheer)
    const y=fan.y-(4.7+wave*2.33)*cheer-.83*sway-Math.abs(x-836)*.008
    c.fillStyle=color??home
    c.fillRect(x+lean*.55,y-4,3.35,4.2+cheer*2.2)
    c.fillStyle=rate>.5?'#d7ad88':'#936352'
    c.fillRect(x+.65+lean,y-6,2.1,2.4)
    if(!color){
      c.fillStyle=wall
      c.fillRect(x+.29+lean,y-6.72,3,1.18)
    }
    if(cheer||rate<.027){
      // Elbows lift first, then hands converge for a clap. A few
      // spectators keep a pennant aloft between pitches.
      const raise=rate<.027?1:cheer
      const reach=1.7+1.8*wave
      const up=y-1.67-(6.1+wave)*raise
      for(const dir of [-1,1]){
        arms.moveTo(x+1.68+dir+lean,y-3)
        arms.lineTo(x+1.68+dir*2.85+lean,y-2-2.5*raise)
        arms.lineTo(x+1.68+dir*reach+lean,up)
      }
      if(rate<.062&&raise>.5){
        const hand=x+1.68-reach+lean,tip=hand+sway*2.55
        arms.moveTo(hand,up)
        arms.lineTo(tip,up-8)
        c.fillStyle=rate<.03?home:accent
        c.beginPath()
        c.moveTo(tip,up-8)
        c.quadraticCurveTo(tip+4,up-9+wave*2,tip+10,up-6+sway*3)
        c.lineTo(tip,up-3)
        c.fill()
      }
    }
  }
  c.stroke(arms)
}

// The pennants above the video boards face the same way as the crosswind.
// A near headwind foreshortens the cloth as seen from home plate.
function pennants(c,venue,clock,{out,cross}){
  const [dark,light,accent]=parkColors[venue]
  const speed=Math.hypot(out,cross)
  const length=Math.sign(cross||1)*(6+25*Math.abs(cross)/Math.max(7,speed))
  const wave=clock*(4+.35*speed)
  for(const [x,y,w] of boards[venue]){
    for(const side of [-1,1]){
      const u=x+w/2+(w/2-7)*side
      const v=y-40
      c.fillStyle=dark
      c.fillRect(u-1,v-2,3,35)
      c.fillStyle='#d7d9e2'
      c.fillRect(u,v-2,1,34)
      const tip=v+6-out*.25+Math.cos(wave+side)*1.9
      const mid=v+Math.sin(wave+side)*2.5
      c.beginPath()
      c.moveTo(u,v)
      c.quadraticCurveTo(u+length*.45,mid,u+length,tip)
      c.quadraticCurveTo(u+length*.5,mid+8,u,v+12)
      c.closePath()
      c.strokeStyle=dark
      c.lineWidth=1.1
      c.stroke()
      c.fillStyle=side>0?light:accent
      c.fill()
    }
  }
}

export function rain(c,clock,conditions){
  const slant=conditions?conditions.cross*.033:-.22
  const count=conditions?drizzle.length*(.22+.78*conditions.rain):drizzle.length
  c.beginPath()
  for(let i=0;i<count;i++){
    const d=drizzle[i]
    const distance=clock*(405+d.v*300)
    const x=((distance*slant-d.x)%1672+1672)%1672
    const y=(d.y+distance)%941
    // Backlight the rain out toward the light banks, leaving the pitch lane clear.
    if(Math.abs(x-836)<180&&y>260)continue
    const length=5+d.v*13
    c.moveTo(x,y)
    c.lineTo(x+slant*length,y+length)
  }
  c.strokeStyle='#d5edff48'
  c.lineWidth=1.05
  c.stroke()
}

// Prepared only on venue/weather changes. Distance haze remains behind
// the ball and players. The infield picks up scattered light in the rain.
export function paintWeather(c,weather,night){
  if(weather!=='Mist'&&weather!=='Rain')return
  const mist=weather==='Mist'
  const g=c.createLinearGradient(0,0,0,941)
  g.addColorStop(0,mist?'#d0eaf51a':'#11274094')
  g.addColorStop(.34,mist?(night?'#adc3de56':'#ffebd970'):'#354f69a6')
  g.addColorStop(.45,mist?(night?'#c8eaff44':'#fff0e972'):'#6689a05b')
  g.addColorStop(.67,mist?'#dae9f10e':'#12314738')
  g.addColorStop(1,mist?'#ffffff00':'#0d203c59')
  c.fillStyle=g
  c.fillRect(0,0,1672,941)
  if(mist)return
  const rand=randomStream(2382)
  for(const x of [104,1568]){
    for(let i=0;i<1300;i++){
      const y=rand()**2
      c.fillStyle='rgba(184,226,255,'+((1-y)*rand()*.19)+')'
      c.fillRect(x+(rand()+rand()-1)*(140+110*y),481+y*460,rand()*18,.5+rand())
    }
  }
}

export class Atmosphere {
  constructor(stadium){
    this.reduced=window.matchMedia('(prefers-reduced-motion: reduce)')
    const canvas=this.canvas=document.createElement('canvas')
    canvas.className='park-air'
    canvas.width=1672
    canvas.hidden=true
    canvas.setAttribute('aria-hidden','true')
    stadium.after(canvas)
    this.ctx=canvas.getContext('2d')
    // Both classic boards and either center board fit inside this crop.
    // Rain and applause can refresh without rerasterizing the lettering.
    const board=document.createElement('canvas')
    board.width=648
    board.height=192
    this.board=board.getContext('2d')
    this.board.translate(-512,-240)
  }
  set(venue,weather){
    this.venue=venue
    this.weather=weather
    const height=venue==='Toronto'?460:weather==='Rain'||weather==='Live'?941:650
    if(this.canvas.height!==height){
      this.canvas.height=height
      this.canvas.style.height=(height/941*100)+'%'
    }
    this.last=-Infinity
    this.signature=null
    this.pitch=null
    this.hitAt=null
    this.skyClock=null
    this.travel=0
    this.canvas.hidden=true
  }
  update(game,now,pan=0){
    if(pan!==this.pan){
      this.pan=pan
      this.canvas.style.setProperty('--park-pan',-pan+'px')
    }
    const lines=boardInfo(game,this.venue)
    const fast=game.settings?.graphics==='Performance'||game.fast||this.reduced.matches
    const cheer=Boolean(game.celebration)
    // Between pitches display the upcoming conditions shown on the HUD.
    // While a ball is live, keep the snapshot that governs its trajectory.
    const conditions=this.weather==='Live'&&this.venue!=='Toronto'?
      (game.live||game.replay?game.pitch?.conditions:game.conditions):undefined
    const weather=conditions?.sky??(this.weather==='Live'?'Clear':this.weather)
    const signature=lines.join('|')+fast+cheer+(conditions?
      [weather,conditions.out,conditions.cross,conditions.rain,conditions.cloud,conditions.wet].join():'')
    if(game.pitch!==this.pitch){
      this.pitch=game.pitch
      this.hitAt=null
    }
    if(game.result?.fair&&this.hitAt==null)this.hitAt=now
    const onDrive=this.hitAt!=null&&now-this.hitAt<4000
    const drizzle=weather==='Rain'
    // Never contend with a live pitch for frames on slow machines.
    const pitching=game.live&&!game.result
    const cadence=fast||pitching&&!drizzle?Infinity:drizzle?50:onDrive||cheer?80:160
    if(signature===this.signature&&now-this.last<cadence)return
    this.last=now
    if(this.signature!==signature){
      this.signature=signature
      this.board.clearRect(512,240,648,192)
      videoBoard(this.board,this.venue,lines,game.scoreState?.moment)
    }
    const c=this.ctx
    c.clearRect(0,0,1672,this.canvas.height)
    const t=fast?0:now/1000
    if(this.venue!=='Toronto'&&game.settings.graphics!=='Performance'&&!this.reduced.matches){
      // Hold the existing shade on an Auto fallback instead of popping
      // from a dark patch to bright sunshine at the start of a delivery.
      if(conditions&&!fast&&this.skyClock!=null){
        this.travel+=conditions.cross*1.4*Math.min(.5,now/1000-this.skyClock)
      }
      if(!fast||this.skyClock==null)this.skyClock=now/1000
      skyAndShade(c,this.skyClock,this.venue,weather,game.settings.lights==='Floodlights',conditions?this.travel:undefined)
    }
    if(conditions)paintLiveSky(c,conditions,game.settings.lights==='Floodlights',this.venue)
    const homer=onDrive&&game.resolved&&game.result?.bases===4
    const energy=cheer||homer?1:onDrive?.61:0
    c.globalAlpha=weather==='Clear'?.68:.42
    const age=fast||cheer?2:onDrive?(now-this.hitAt)/1000:0
    crowd(c,t,energy,836+(game.result?.fieldAngle??0)*18,age,this.venue)
    c.globalAlpha=weather==='Clear'?.9:.69
    plateBullpens(c,this.venue,t,game.settings.lights==='Floodlights',fast)
    c.globalAlpha=weather==='Clear'?1:.82
    c.drawImage(this.board.canvas,512,240)
    c.globalAlpha=1
    if(conditions)pennants(c,this.venue,t,conditions)
    if(drizzle)rain(c,t,conditions)
    this.canvas.hidden=false
  }
}
