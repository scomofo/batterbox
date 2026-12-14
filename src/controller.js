// Standard Gamepad mapping works with Xbox and PlayStation button layouts.
export class Controller {
  constructor(events){
    this.events=events
    this.held=[]
    this.repeat=[]
    this.moving=false
  }
  poll(now){
    if(document.hidden)return
    let current
    try{ current=Array.from(navigator.getGamepads?.()??[]).find(p=>p?.connected!==false&&p?.buttons.length>=8) }catch{}
    if(!!this.active!==!!current){
      this.events.connection(!!current)
      this.held=[]
      if(!current){this.events.aim(0,0);this.events.path(0)}
    }
    this.active=current
    if(!current)return
    const [x=0,y=0]=current.axes
    const magnitude=Math.hypot(x,y)
    if(magnitude>.13||this.moving){
      const amp=Math.max(0,Math.min(1,(magnitude-.13)/.87))/Math.max(.001,magnitude)
      this.events.aim(x*amp,y*amp)
      this.moving=amp>0
    }
    const tilt=current.axes[3]??0
    if(Math.abs(tilt)>.15||this.tilting){
      this.tilting=Math.abs(tilt)>.15
      this.events.path(this.tilting?-tilt:0)
    }
    current.buttons.forEach(({pressed,value},i)=>{
      const down=pressed||value>.35
      if(down&&(!this.held[i]||(i>=12&&now>this.repeat[i]))){
        this.events.press(i)
        this.repeat[i]=now+(this.held[i]?90:380)
      }
      this.held[i]=down
    })
  }
  vibrate(quality){
    try{
      this.active?.vibrationActuator?.playEffect('dual-rumble',{
        duration:110,weakMagnitude:.4,strongMagnitude:.25+Math.min(1,quality)*.6
      })?.catch(()=>{})
    }catch{}
  }
}
