import './baseCoach.css'
import { canCoach, runnerCall, stealFrom } from './baseCoach.js'

const keys={KeyG:'run',KeyR:'steal',KeyJ:'hook',4:'run',5:'steal',6:'hook'}
const signs=[
  ['run','G','LB','Run','Switch between auto, send and hold. Send takes an extra base on hits and tags on catches.'],
  ['steal','R','RB','Steal','Steal on a take or miss. Call it before the pitch or break as the pitcher lifts his leg.'],
  ['hook','J','LT','Slide','A hook slide reaches around a close tag. It cannot beat a force.'],
]

export class BaseCoach {
  constructor(root,game,situation){
    this.game=game
    this.situation=situation
    const hud=this.hud=document.createElement('section')
    hud.id='baseCoach'
    hud.hidden=true
    hud.setAttribute('aria-label','Baserunning for this pitch')
    this.buttons={}
    for(const [id,key,pad,label,title] of signs){
      const button=document.createElement('button')
      button.title=title
      button.setAttribute('aria-keyshortcuts',key)
      button.innerHTML='<span><kbd>'+key+'</kbd><kbd>'+pad+'</kbd>'+label+'</span><b></b>'
      button.onclick=()=>this.input('Key'+key)
      hud.append(button)
      this.buttons[id]=button
    }
    this.note=document.createElement('small')
    this.note.setAttribute('aria-live','polite')
    hud.append(this.note)
    root.querySelector('.hud').append(hud)
  }

  update(){
    const {game,hud}=this
    hud.hidden=true
    const state=this.situation()?.state
    if(this.state!==state){
      this.state=state
      this.call={}
    }
    if(!canCoach(state)||game.replay||game.celebration)return
    if(game.live&&game.result){
      const signal=runnerCall(state,this.call)
      if(signal)game.pitch.coach=signal
      return
    }
    hud.hidden=false
    this.render()
  }

  input(code){
    const id=keys[code]
    if(!id||this.hud.hidden)return false
    const {call,game,state}=this
    if(id==='run')call.run=call.run==='send'?'hold':call.run==='hold'?'auto':'send'
    if(id==='hook')call.hook=!call.hook
    if(id==='steal'){
      if(!stealFrom(state))return false
      call.steal=!call.steal
      // An advance call gets a standard jump. A live call starts the
      // runner on the actual motion clock, even at reduced game speed.
      call.jump=call.steal&&game.live?game.t:undefined
    }
    this.render()
    return true
  }

  render(){
    const {state,buttons,call}=this
    const from=stealFrom(state)
    const send=call.run==='send',hold=call.run==='hold'
    const destination=from===1?'2B':'3B'
    function show(button,text,on){
      button.querySelector('b').textContent=text
      button.setAttribute('aria-pressed',String(!!on))
    }
    show(buttons.run,send?'Send':hold?'Hold':'Auto',send||hold)
    show(buttons.steal,!from?'Closed':call.steal?'Go · '+destination:destination,call.steal)
    buttons.steal.disabled=!from
    show(buttons.hook,call.hook?'Hook':'Straight',call.hook)
    this.note.textContent=call.steal?(call.jump>-.55?'Late jump':'Steal on a take or miss')+(call.hook?' · Hook slide':''):
      send?(state.outs===2?'Take an extra base on a hit':'Tag up or take an extra base'):
      hold?'Hold on catches · No extra bases':
      call.hook?'Hook around the tag on close plays':
      'Use Run to send or hold this pitch'
  }
}
