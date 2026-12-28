import { matchup } from './matchup.js'

// Keep the best three plays in game order, including a game-ending strikeout
// or a big defensive stop. Never reorder or annotate the saved pitch log.
export function highlights(records){
  const top=records.map((record,index)=>{
    const {play,result:r}=record
    const outs=play.after.outs-play.before.outs
    const margin=play.before.away-play.before.home
    const lead=play.before.top?-margin:margin
    const points=(play.after.status==='won'||play.champion?100:0)+
      (play.runs&&lead>=0&&play.runs>lead?15:0)+
      (play.title==='Double play'?16:0)+play.runs*9+outs*4+
      (r.clearsWall?14:r.hit?7:r.fair?4:r.contact?1:0)+(play.title==='Strikeout'?5:0)
    return {record,index,points}
  }).sort((a,b)=>b.points-a.points||b.index-a.index).slice(0,3)
  return top.sort((a,b)=>a.index-b.index).map(t=>t.record)
}

export function commentary({play,result:r,pitch}){
  const {before,after,runs,title}=play
  const team=matchup(before)
  const offense=before.top?team.awayName:team.homeName
  const trail=before.top?before.home-before.away:before.away-before.home
  if(play.champion)return team.homeName+' win the championship!'
  if(!before.arcade&&after.status==='won')return 'Walk-off! '+offense+' win it at home.'
  if(title==='Double play')return 'Two on one play! '+(after.outs===3?'That ends the inning.':'They turn the double play.')
  if(r.clearsWall&&runs===4)return 'Grand slam! Four runs on one swing.'
  if(runs&&trail>=0&&runs>trail)return title+'! '+offense+' take the lead.'
  if(runs&&trail===runs)return 'That ties the game! '+title+' for '+offense+'.'
  if(r.clearsWall)return 'Gone! A '+Math.round(r.distance)+' foot home run.'
  if(title==='Strikeout')return (r.swung?'Swing and a miss!':'Caught looking!')+(after.outs===3?' The side is retired.':' Strike three.')
  if(title==='Groundout')return 'On the ground. Out at first'+(after.outs===3?' to end the inning.':'.')
  if(title==='Walk')return 'Ball four. A free pass to first.'
  if(runs)return title+'. '+runs+(runs===1?' run crosses the plate.':' runs cross the plate.')
  if(r.fair)return title+'. '+(after.outs===3?'That ends the inning.':r.description+'.')
  if(r.contact)return before.strikes===2?'Fouled away. Still alive.':'Foul ball. Strike '+after.strikes+'.'
  return pitch.mph+' miles an hour. '+title+'.'
}

// No remote synthesis. Captions are independent of device voice support.
let active
export function stopCall(){
  if(!active)return
  globalThis.speechSynthesis?.cancel()
  active=null
}
export function announcePlay(record,settings){
  stopCall()
  const synth=globalThis.speechSynthesis
  if(!synth||!settings.commentary||!settings.volume||document.hidden)return
  const voice=synth.getVoices().find(v=>v.localService&&/^en[-_]/i.test(v.lang))
  if(!voice||!globalThis.SpeechSynthesisUtterance)return
  const line=new SpeechSynthesisUtterance(commentary(record))
  line.voice=voice
  line.volume=settings.volume/100
  line.rate=1.08
  line.onend=line.onerror=()=>{if(active===line)active=null}
  active=line
  synth.speak(line)
}
