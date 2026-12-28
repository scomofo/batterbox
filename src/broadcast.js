import { commentary } from './gameReel.js'
import { impactTime } from './box.js'
import { distanceLabel,playDistance } from './flight.js'
import { swingTiming } from './pitchTiming.js'
import { playerStyle } from './playerStyle.js'
import { parkNames as parks } from './presentation.js'
import { gameHeading, matchup as teams } from './matchup.js'

// Integrate playback rate in seconds so a dropped frame never changes
// where the pitch, hands, and barrel meet. Windup uses the normal clock.
export function approach(real,impact){
  const start=Math.max(0,(impact-.155)*2)
  if(real<start)return {time:.5*real,rate:.5}
  const u=Math.min(.16,real-start)
  return {time:.5*(start+u)-.375*u*u/.32+.125*(real-start-u),rate:.5-.375*u/.16}
}
export function departure(real){
  const u=Math.max(0,Math.min(.32,real-.4))
  return .125*real+.875*(u*u/.64+Math.max(0,real-.72))
}

const lime='#c0fa37',white='#fff',ice='#acd8ff',navy='#07172c',gold='#ffde80'
const clamp=t=>Math.min(1,Math.max(t,0))
const bold=size=>'italic 900 '+size+'px Barlow,sans-serif'
const info=size=>'740 '+size+'px Inter,sans-serif'

function block(c,color,x,y,w,h){
  c.fillStyle=color
  c.fillRect(x,y,w,h)
}
function text(c,label,color,font,x,y,maxWidth,align='left'){
  c.fillStyle=color
  c.textAlign=align
  c.font=font
  c.fillText(String(label),x,y,maxWidth)
}
function matchup(c,w,h,game,now){
  const {settings:s,pitch,liveSince,scoreState:state}=game
  const left=(game.releaseTime-now)/1000
  if(state?.league&&!state.top&&state.bases.some(Boolean))return
  if(!s.broadcast||left<.09||game.reducedMotion||s.camera==='Calibrated'||w<570||h<340)return
  const enter=clamp((now-liveSince)/200)
  const k=Math.min(w/990,h/568,1.32)
  const width=304
  const x=s.batter==='R'?w-width*k-w*.032:w*.032
  c.translate(x,h-h*.06)
  c.scale(k,k)
  c.globalAlpha=enter*clamp((left-.09)/.16)
  c.translate(0,14*(1-enter)**3)
  const park=parks[s.park]??parks.Classic
  const title=state?.league||state?.arcade?gameHeading(state):state?.moment?'GAME '+teams(state).game+'   /   BOT '+state.inning:
    state?.career?state.career.tier.toUpperCase()+'   /   BOT '+state.inning:state?'BOTTOM 9':park.toUpperCase()
  const role=pitch.hand==='L'?'LHP':'RHP'
  const player=playerStyle(s)
  block(c,navy,0,-81,width,81)
  block(c,lime,0,-81,55,23)
  block(c,'#173655',55,-81,width-55,23)
  text(c,'LIVE',navy,bold(14),11,-65,40)
  text(c,title,white,info(11),67,-65,166)
  text(c,'VS  '+role,ice,info(11),width-13,-65,54,'right')
  block(c,player.kit.accent,0,-58,66,58)
  text(c,player.jerseyNumber,white,bold(37),33,-16,52,'center')
  text(c,(s.batter==='L'?'LEFT':'RIGHT')+'-HANDED',white,bold(19),80,-32,211)
  const line=game.battingLine
  const caption=state?.league?state.league.hitter+'  /  '+state.league.pitcher:state?.career&&line?line.avg+' AVG    '+line.hr+' HR    '+line.rbi+' RBI':s.stance+'   /   '+s.batFinish+' bat'
  text(c,caption,ice,info(12),80,-12,211)
}

function tag(c,game,w,h){
  const k=Math.min(w/465,h/420,1.55),pad=.04*Math.min(w,h)
  c.translate(pad,pad)
  c.scale(k,k)
  const delta=game.t-impactTime(game.pitch)
  const hit=game.result?.contact
  const pinned=hit&&game.flightTime===0
  const slow=hit?delta<.05:game.playbackSpeed<.126
  block(c,lime,0,0,101,30)
  text(c,game.reel?'PLAY  '+(game.reel.index+1)+' / '+game.reel.clips.length:'HIGHLIGHT',navy,bold(15),10,20,82)
  block(c,'#07172cf5',101,0,117,30)
  const label=pinned?'CONTACT':slow?'⅛ SPEED':hit?'BALL IN PLAY':game.t<0?'PLATE CAM':game.playbackSpeed<.5?'SLOW MOTION':'½ SPEED'
  text(c,label,white,info(12),159.5,20,101,'center')
  if(game.t<0)return
  const data=hit?game.result.exitMph+' MPH  /  EXIT':game.pitch.mph+' MPH  /  PITCH'
  block(c,'#0b1f39e8',0,30,144,24)
  text(c,data,ice,info(11),10,46,125)
}

function finish(c,w,h,game){
  const {record,pitch,result:r,settings:s}=game
  const score=record.play?.after
  const won=score?.status==='won'
  const ink=won?gold:lime
  const k=Math.min(w/540,h/385,1.85)
  const title=won?'WALK-OFF '+record.play.title:record.play?.title??record.call??r.outcome
  const {awayCode,homeCode}=teams(score)
  const footer=score?.arcade?score.arcade.points+(score.arcade.mode==='derby'?' HR':' PTS'):score?
    awayCode.toUpperCase()+'  '+score.away+'    /    '+homeCode.toUpperCase()+'  '+score.home:
    (parks[s.park]??parks.Classic).toUpperCase()+'    /    #'+s.jerseyNumber
  block(c,'#03112991',0,0,w,h)
  c.translate(w/2,h*.48)
  c.scale(k,k)
  block(c,'#08162df5',-240,-115,480,230)
  block(c,ink,-240,-115,480,4)
  text(c,gameHeading(score)||'BATTERBOX    /    HIGHLIGHT',ink,info(13),0,-83,435,'center')
  text(c,title.toUpperCase(),white,bold(48),0,-30,430,'center')
  text(c,footer,ice,info(14),0,-3,400,'center')
  block(c,'#253c57',-213,13,426,1)
  const metrics=!r.contact?[['PITCH SPEED',pitch.mph+' mph'],['SPIN',pitch.rpm+' rpm'],['RESULT',r.swung?'Miss':'Take']]:[['EXIT SPEED',r.exitMph+' mph'],['LAUNCH',r.launchAngle+'°'],[distanceLabel(r).toUpperCase(),playDistance(r)+' ft']]
  for(let i=0;i<3;i++){
    const x=(i-1)*148
    text(c,metrics[i][0],ice,info(11),x,35,128,'center')
    text(c,metrics[i][1],white,'700 28px "Barlow Condensed",sans-serif',x,65,135,'center')
  }
  block(c,'#142c48',-240,81,480,34)
  const call=game.reel?commentary(record):pitch.name+'   /   '+pitch.mph+' mph   /   '+swingTiming(record).label
  text(c,game.reel?call:call.toUpperCase(),white,info(game.reel?15:12),0,102,450,'center')
}

export function broadcast({ctx:c,w,h,canvas},game,now){
  if(!w||!h||!game.live||game.celebration||canvas.dataset.angle)return
  if(!game.highlight&&(game.replay||game.t>=0||game.result))return
  c.save()
  c.textBaseline='alphabetic'
  if(game.highlight){
    if(game.resolved)finish(c,w,h,game)
    else tag(c,game,w,h)
  }else matchup(c,w,h,game,now)
  c.restore()
}
