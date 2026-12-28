import { ArcadeRound, pitchesPerRound, verifyArcade } from './arcadeScore.js'
import * as online from './arenaClient.js'
export { verifyArcade }

const prefix='batterbox.arcade.v1.'
const validCode=code=>typeof code==='string'&&/^[A-Z0-9]{6}$/.test(code)
const validSeed=seed=>typeof seed==='string'&&/^[a-z0-9-]{1,16}$/i.test(seed)
const newSeed=()=>Math.random().toString(36).slice(2,14)||'0'
export const utcDay=(now=Date.now())=>new Date(now).toISOString().slice(0,10)
const dayOffset=(day,offset)=>utcDay(Date.parse(day)+offset*86400000)

export class Arcade {
  constructor(settings,storage,client=online,now=Date.now){
    this.settings=settings
    this.storage=storage
    this.client=client
    this.now=now
    this.rounds=new Map()
    this.room=null
    this.roomError=''
    this.board=null
    this.boardError=''
    this.readRecords()
  }

  get day(){return utcDay(this.now())}

  read(key){
    try{return JSON.parse((this.storage??globalThis.localStorage).getItem(prefix+key))}
    catch{return null}
  }
  write(key,value){
    try{(this.storage??globalThis.localStorage).setItem(prefix+key,JSON.stringify(value))}
    catch{this.temporary=true}
  }

  readRecords(){
    const code=this.read('code')
    this.code=validCode(code)?code:null
    const derby=this.read('derbyBest')
    this.derbyBest={homers:0,best:0}
    if(derby&&Number.isInteger(derby.homers)&&Number.isInteger(derby.best))this.derbyBest=derby
    this.history=new Map()
    const scores=this.read('dailyBest')
    if(Array.isArray(scores)){
      for(const entry of scores){
        if(!Array.isArray(entry)||!/^\d{4}-\d\d-\d\d$/.test(entry[0])||!Array.isArray(entry[1]))continue
        const [day,inputs]=entry
        if(inputs.length===pitchesPerRound&&inputs.every(ms=>ms===null||(Number.isInteger(ms)&&ms>=0&&ms<=600)))this.history.set(day,inputs)
      }
    }
  }

  get dailyBest(){
    const day=this.day
    const inputs=this.history.get(day)
    if(!inputs)return null
    if(this.best?.inputs!==inputs)this.best={inputs,...verifyArcade('daily',day,inputs)}
    return this.best
  }

  get streak(){
    let day=this.day
    // The streak remains live until the player misses an entire UTC date.
    if(!this.history.has(day))day=dayOffset(day,-1)
    let n=0
    for(;this.history.has(day);day=dayOffset(day,-1))n++
    return n
  }

  get week(){
    return Array.from({length:7},(_,i)=>{
      const day=dayOffset(this.day,i-6)
      return {day,played:this.history.has(day)}
    })
  }

  active(mode){
    const locked=mode==='daily'?this.day:mode==='arena'?this.code:null
    if(mode==='arena'&&!locked)return null
    const cached=this.rounds.get(mode)
    if(cached&&(!locked||cached.seed===locked))return cached
    const data=this.read(mode)
    if(!validSeed(data?.seed)||(locked&&data.seed!==locked))return null
    const target=mode==='versus'&&Number.isInteger(data.target)?data.target:null
    try{
      const round=new ArcadeRound(mode,data.seed,this.settings,target).restore(data.inputs)
      this.rounds.set(mode,round)
      return round
    }catch{return null}
  }

  start(mode='daily',fresh=false,settings=this.settings){
    this.settings=settings
    if(mode==='arena'&&(!this.room||this.room.you?.score!=null))return null
    const previous=this.active(mode)
    if(previous&&(!fresh||mode==='arena')){
      if(!previous.done||mode!=='versus'||previous.state.arcade.target!=null)return previous
      // Hand off the same pitch deck and the score to beat to player two.
      return this.save(new ArcadeRound(mode,previous.seed,settings,previous.state.arcade.points))
    }
    const seed=mode==='daily'?this.day:mode==='arena'?this.room.seed:newSeed()
    return this.save(new ArcadeRound(mode,seed,settings))
  }

  save(round){
    const {mode,seed,inputs}=round
    const {target,points,homers,best}=round.state.arcade
    this.rounds.set(mode,round)
    this.write(mode,{seed,inputs,target})
    if(round.done&&mode==='daily'){
      const previous=this.history.get(seed)
      if(!previous||points>verifyArcade('daily',seed,previous).points){
        this.history.set(seed,inputs.slice())
        this.write('dailyBest',[...this.history])
      }
    }
    if(round.done&&mode==='derby'){
      this.derbyBest={homers:Math.max(homers,this.derbyBest.homers),best:Math.max(best,this.derbyBest.best)}
      this.write('derbyBest',this.derbyBest)
    }
    return round
  }

  async leaderboard(post=false){
    const day=this.day
    const request=this.boardRequest={}
    try{
      const reply=post?await this.client.submitDaily(day,this.dailyBest.inputs):await this.client.leaderboard(day)
      if(this.boardRequest!==request)return
      this.board={...reply,day}
      this.boardError=''
    }catch(error){
      if(this.boardRequest===request)this.boardError=error.message
    }
  }

  async loadRoom(code){
    code=String(code).trim().toUpperCase()
    if(!validCode(code)){
      this.roomError='Enter the six characters in the invitation.'
      return
    }
    return this.updateRoom(()=>this.client.joinMatch(code))
  }

  async updateRoom(fetchRoom){
    const request=this.roomRequest={}
    this.roomPending=true
    try{
      const room=await fetchRoom()
      if(this.roomRequest!==request)return
      this.room=room
      this.code=room.code
      this.write('code',room.code)
      this.roomError=''
    }catch(error){
      if(this.roomRequest===request)this.roomError=error.message
    }finally{
      if(this.roomRequest===request)this.roomPending=false
    }
  }

  createRoom(){return this.updateRoom(()=>this.client.createMatch())}
  refreshRoom(){return this.updateRoom(()=>this.client.getMatch(this.code))}
  postMatch(){return this.updateRoom(()=>this.client.submitMatch(this.code,this.active('arena').inputs))}
}
