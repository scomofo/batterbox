import { fieldPlay, replayLens } from './replayCamera.js'
import { drawPark } from './telecastPark.js'
import { drawOutfielder } from './outfielder.js'
import { impactTime } from './box.js'
import { distanceLabel, playDistance } from './flight.js'
import { runnerInset } from './runnerInset.js'
import { outfieldInset } from './outfieldInset.js'
import { rain } from './parkAtmosphere.js'
import { gameHeading, matchup } from './matchup.js'

const lime='#c0fa37',sky='#9ddbff'
const clamp=t=>Math.max(0,Math.min(1,t))

export function fieldCut(game){
  return game.replay&&game.live&&!game.resolved&&game.result?.fair&&
    game.settings.replayCamera!=='Original'&&!game.reducedMotion&&game.t-impactTime(game.pitch)>.36
}

export function drawTeam(c,lens,play,night){
  const players=[...play.defenders,...play.runners].map(p=>({...p,pt:lens.project(p.x,p.z)}))
  players.sort((a,b)=>b.pt.d-a.pt.d)
  for(const p of players){
    const {x,y,k,d}=p.pt
    if(d<=0||k>lens.scale*4)continue
    const shadow=lens.project(p.x+(night?3:7),p.z-(night?2:5))
    c.beginPath()
    c.moveTo(x,y);c.lineTo(shadow.x,shadow.y)
    c.lineWidth=1.5*k
    c.strokeStyle=night?'#040c273c':'#11152e5b'
    c.lineCap='round';c.stroke()
    const target=p.heading??play.ball
    const side=lens.project(target.x,target.z).x>x?1:-1
    drawOutfielder(c,{...p,x,y,scale:k,night,side})
  }
}

export function track(c,w,h,lens,play,r){
  const {ball,ballTime,ballAt}=play
  if(lens.trot||r.clearsWall&&ballTime>=r.flightTime)return
  const {project}=lens
  const pos=project(ball.x,ball.z,ball.y)
  const size=Math.max(Math.min(5.5,Math.max(w,h)*.0045),pos.k*.13)
  if(ball.y<30&&!(r.clearsWall&&ballTime>=r.wallTime)){
    const shadow=project(ball.x+.26*ball.y,ball.z-.18*ball.y)
    c.fillStyle='#0b122987'
    c.beginPath()
    c.ellipse(shadow.x,shadow.y,size*1.12,size*.42,0,0,Math.PI*2)
    c.fill()
  }
  let last=pos
  for(let i=1;i<=24;i++){
    const q=ballAt(ballTime-i*.019)
    const p=project(q.x,q.z,q.y)
    c.strokeStyle='rgba(217,255,120,'+(.9-i*.037)+')'
    c.lineWidth=(1-i/26)*size*.72
    c.beginPath();c.moveTo(last.x,last.y);c.lineTo(p.x,p.y);c.stroke()
    last=p
  }
  c.beginPath();c.arc(pos.x,pos.y,size,0,Math.PI*2)
  c.fillStyle='#fff';c.strokeStyle='#091932bb';c.lineWidth=1.25;c.stroke();c.fill()
  c.beginPath();c.arc(pos.x,pos.y,size+5,0,Math.PI*2)
  c.strokeStyle='#e1ff98b3';c.lineWidth=1.2;c.stroke()
}

function strip(c,w,h,lens,game,play){
  const r=game.result
  // Keep the upper and lower thirds clear of the flight path, including
  // portrait recordings. The carried distance stays labelled as projected.
  const scale=Math.min(w/(w/h>=1.2?875:530),h/420,1.5)
  const gap=Math.min(w,h)*.047
  const vignette=c.createLinearGradient(0,0,0,h)
  for(const [v,a] of [[0,.64],[.21,0],[.69,0],[1,.75]])vignette.addColorStop(v,'rgba(2,11,27,'+a+')')
  c.fillStyle=vignette;c.fillRect(0,0,w,h)
  c.textAlign='left'
  c.textBaseline='alphabetic'
  c.save();c.translate(gap,gap);c.scale(scale,scale)
  c.fillStyle='#09172cff';c.fillRect(0,0,254,29)
  c.fillStyle=lime;c.fillRect(0,0,84,29)
  c.font='italic 900 16px Barlow, sans-serif'
  c.fillStyle='#061427';c.fillText('REPLAY',13,20)
  c.font='700 13px Inter, sans-serif';c.fillStyle='#ffffff'
  c.fillText(lens.angle.toUpperCase()+(lens.trot?'':'  CAM'),98,19)
  c.restore()
  c.save();c.translate(w-gap,gap);c.scale(scale,scale)
  c.textAlign='right'
  c.fillStyle='white';c.font='italic 900 22px Barlow, sans-serif'
  c.fillText('BATTERBOX',0,21)
  c.restore()
  c.save();c.translate(gap,h-gap);c.scale(scale,scale)
  const leg=play.throws.findIndex(t=>play.time<t.arrival)
  const inFlight=leg>=0&&play.time>=play.throws[leg].release
  const call=game.pitch.defense?.missed&&play.time>=game.pitch.defense.time?'THROUGH THE DEFENSE':
    r.clearsWall&&play.ballTime>=r.wallTime?'HOME RUN':
    inFlight?leg>0?'RELAY THROW':'THROW TO '+play.throws[leg].position:
    r.fielding&&play.time>=r.fielding.time?r.catchTime!=null?'CAUGHT':'FIELDED':
    play.time>=r.flightTime?'ON THE GROUND':'BALL IN FLIGHT'
  c.fillStyle='#071324ec';c.fillRect(0,-63,418,63)
  c.fillStyle=lime;c.fillRect(0,-63,4,63)
  c.font='italic 900 19px Barlow, sans-serif'
  c.fillText(call,17,-75)
  const data=[['EXIT VELOCITY',r.exitMph+' mph'],['LAUNCH',r.launchAngle+'°'],
    [distanceLabel(r).toUpperCase(),playDistance(r)+' ft']]
  for(const [i,[label,value]] of data.entries()){
    const x=17+i*138
    if(i){c.fillStyle='#35435a';c.fillRect(x-16,-52,1,41)}
    c.fillStyle=sky;c.font='700 11px Inter, sans-serif';c.fillText(label,x,-41)
    c.fillStyle='#fff';c.font='700 27px "Barlow Condensed", sans-serif';c.fillText(value,x,-12)
  }
  c.restore()
}

export function drawTelecast(c,{w,h},game){
  const play=fieldPlay(game)
  const lens=replayLens(w,h,game,play)
  c.save()
  drawPark(c,w,h,lens,game.settings,game.fast,play.elapsed)
  drawTeam(c,lens,play,game.settings.lights==='Floodlights')
  const weather=game.pitch?.conditions?.sky??game.settings.weather
  if(weather==='Rain'||weather==='Mist'){
    c.save()
    c.scale(w/1672,h/941)
    const mist=weather==='Mist'
    const haze=c.createLinearGradient(0,0,0,941)
    haze.addColorStop(0,mist?'#d8e8f890':'#172b466b')
    haze.addColorStop(1,mist?'#b0ceec11':'#1021353b')
    c.fillStyle=haze;c.fillRect(0,0,1672,941)
    if(!mist&&!game.fast&&!game.reducedMotion)rain(c,play.elapsed,game.pitch?.conditions)
    c.restore()
  }
  track(c,w,h,lens,play,game.result)
  strip(c,w,h,lens,game,play)
  const view={w,h,telecast:true}
  if(game.runPlay?.endTime)runnerInset(c,view,game,game.runPlay,game.runTime)
  else if(game.result.outfield)outfieldInset(c,view,game,game.flightTime,1)
  c.restore()
  return lens.angle
}

// A pair of paper cannons. Seed positions once so particles have continuous
// paths at any frame rate, with air resistance, tumbling and flutter.
const confetti=Array.from({length:270},(_,i)=>{
  const rand=n=>.5+.5*Math.sin(i*n+1.233)
  return {side:i%2?1:-1,speed:.3+.69*rand(41.4),size:3+5*rand(21.7),angle:rand(7.2)*.91+.14,
    delay:.41*rand(6.9),drag:1.45+rand(3.8),spin:i+16*rand(2.6)}
})

export function victory(c,{w,h},{play,start},now,fast){
  const t=(now-start)*.001,enter=1-(1-clamp(t/.38))**3
  const team=matchup(play.after)
  const major=team.clincher||play.champion
  const ink='#07182e',gold='#ffda7c',blue='#54a6ff'
  const k=Math.min(w/675,h/390,2)
  c.save()
  const wash=c.createLinearGradient(0,0,0,h)
  wash.addColorStop(0,'#04142d5c');wash.addColorStop(.48,'#04142dde');wash.addColorStop(1,'#04142da3')
  c.fillStyle=wash;c.globalAlpha=enter;c.fillRect(0,0,w,h)
  for(let i=0;i<(fast?96:confetti.length);i++){
    const p=confetti[i],age=t-p.delay
    if(age<=0)continue
    const dt=(1-Math.exp(-p.drag*age))/p.drag
    const x=w*(.5+p.side*(.55-1.86*p.angle*p.speed*dt))+.02*w*Math.sin(p.spin+age*6)
    const y=h*(.89-(2.64*p.speed+1.26)*dt+.63*(age-dt))
    if(y>h+20||x<0||x>w)continue
    c.save()
    c.translate(x,y);c.rotate(p.spin+5*age)
    c.fillStyle=[gold,'#fff',blue,major?'#97e3ff':lime][i%4]
    const size=k*p.size
    c.fillRect(-size,0,size*1.72,size*Math.cos(age*9+p.angle))
    c.restore()
  }
  c.translate(w/2,h*.47+(1-enter)*42)
  c.scale(k,k)
  c.textAlign='center'
  c.transform(1,0,-.07,1,0,0)
  const accent=major?gold:lime
  for(const side of [-1,1]){
    c.fillStyle=accent;c.fillRect(side*224-50,-88,100,2)
    c.fillStyle=blue;c.fillRect(side*260-32,-82,64,2)
  }
  c.fillStyle=accent;c.font='bold 19px Inter, sans-serif'
  const heading=play.after.moment?team.year+'  /  '+team.series.toUpperCase():
    play.after.career||play.after.league?gameHeading(play.after):'BOTTOM OF THE NINTH'
  c.fillText(heading,0,-79,330)
  c.shadowColor='#00102f';c.shadowBlur=18
  c.fillStyle='#fff';c.font='italic 900 86px Barlow, sans-serif'
  c.fillText(major?team.homeName.toUpperCase():'WALK-OFF',0,-3,580)
  c.fillStyle=accent;c.font='italic 900 76px Barlow, sans-serif'
  c.fillText(major?'CHAMPIONS':'WIN',0,63,605)
  c.shadowBlur=0
  c.fillStyle=ink;c.fillRect(-206,84,412,49)
  c.fillStyle=accent;c.fillRect(-206,84,412,2)
  c.fillStyle='#fff';c.font='bold 19px Inter, sans-serif'
  c.fillText(team.homeCode.toUpperCase()+'  '+play.after.home+'   –   '+play.after.away+'  '+team.awayCode.toUpperCase()+'     /     '+play.title.toUpperCase(),0,116,385)
  c.restore()
}
