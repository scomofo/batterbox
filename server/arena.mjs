import { createHash,randomInt } from 'node:crypto'
import { resolve } from 'node:path'
import { createRequire } from 'node:module'
import { verifyArcade } from '../src/arcadeScore.js'

const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const roomCode=()=>Array.from({length:6},()=>alphabet[randomInt(alphabet.length)]).join('')
const words=['Ace','Jet','Flash','Sky','Blue','Gold','Red','Wild','Dash','Star','Ice','Iron','Dust','West','Big','Moon']
const teams=['Bat','Owl','Hawk','Cat','Tiger','Coyote','Comet','Fox','Bear','Bull','Jay','Lynx','Wolf','Raven','Ray','Otter']
function nickname(id){
  return words[parseInt(id[0],16)]+' '+teams[parseInt(id[1],16)]+' #'+id.slice(2,6).toUpperCase()
}
function reject(status,message){throw Object.assign(new Error(message),{status})}
function evaluate(mode,seed,inputs){
  let stats
  try{stats=verifyArcade(mode,seed,inputs)}catch{reject(400,'Submit all ten swing times or takes.')}
  return {...stats,score:stats.points}
}

// Keep SQLite and all persistent data outside the static site. Only the
// two seats and their recalculated scores survive a match submission.
export function createArena({file=process.env.BATTERBOX_ARENA_FILE||resolve('..','.batterbox.sqlite'),now=Date.now}={}){
  const {DatabaseSync}=createRequire(import.meta.url)('node:sqlite')
  const db=new DatabaseSync(file)
  db.exec(`PRAGMA busy_timeout=3000;
    CREATE TABLE IF NOT EXISTS daily(day TEXT,id TEXT,score INTEGER,result TEXT,PRIMARY KEY(day,id));
    CREATE TABLE IF NOT EXISTS games(code TEXT PRIMARY KEY,created INTEGER,a TEXT,b TEXT,first TEXT,second TEXT);`)
  const lookup=db.prepare('SELECT * FROM games WHERE code=?')
  const budgets=new Map()
  let lastMinute=-1
  function handle({action,key,day,code,inputs},ip){
    const time=now(),minute=Math.floor(time/60000)
    const today=new Date(time).toISOString().slice(0,10)
    if(minute!==lastMinute){
      lastMinute=minute
      budgets.clear()
      db.prepare('DELETE FROM daily WHERE day<>?').run(today)
      db.prepare('DELETE FROM games WHERE created<?').run(time-86400000)
    }
    const left=(budgets.get(ip)??600)-(action==='create'?40:['daily','submit','join'].includes(action)?6:1)
    if(left<0)reject(429,'Please wait a minute before trying again.')
    budgets.set(ip,left)
    if(typeof key!=='string'||!(/^[a-f0-9]{64}$/).test(key))reject(400,'Invalid player key.')
    const id=createHash('sha256').update(key).digest('hex')
    if(action==='board'||action==='daily'){
      if(day!==today)reject(400,'A new UTC day has started. Open today’s challenge.')
      if(action==='daily'){
        const stats=evaluate('daily',day,inputs)
        db.prepare(`INSERT INTO daily VALUES(?,?,?,?) ON CONFLICT(day,id) DO UPDATE SET
          score=excluded.score,result=excluded.result WHERE excluded.score>daily.score`)
          .run(day,id,stats.score,JSON.stringify(stats))
      }
      const rows=db.prepare('SELECT id,result FROM daily WHERE day=? ORDER BY score DESC,rowid LIMIT 25')
        .all(day).map((r,index)=>({rank:index+1,name:nickname(r.id),...JSON.parse(r.result),me:r.id===id}))
      const own=db.prepare('SELECT result FROM daily WHERE day=? AND id=?').get(day,id)
      return {day,rows,me:own?{name:nickname(id),...JSON.parse(own.result)}:null}
    }
    if(!['create','join','match','submit'].includes(action))reject(400,'Unknown action.')
    if(action==='create'){
      if(db.prepare('SELECT count(*) AS n FROM games WHERE a=?').get(id).n>=30)reject(429,'Daily room limit reached.')
      do{code=roomCode()}while(lookup.get(code))
      db.prepare('INSERT INTO games(code,created,a) VALUES(?,?,?)').run(code,time,id)
    }
    if(typeof code!=='string'||!/^[A-Z0-9]{6}$/.test(code))reject(400,'Enter a six-character game code.')
    let room=lookup.get(code)
    if(!room||room.created<=time-86400000)reject(404,'Game not found or expired. Codes last 24 hours.')
    if(action==='join'&&room.a!==id&&!room.b){
      db.prepare('UPDATE games SET b=? WHERE code=? AND b IS NULL').run(id,code)
      room=lookup.get(code)
    }
    if(room.a!==id&&room.b!==id)reject(403,action==='join'?'Both seats are taken.':'Join this game first.')
    const first=room.a===id
    if(action==='submit'){
      const column=first?'first':'second'
      const result=JSON.stringify(evaluate('arena',code,inputs))
      db.prepare('UPDATE games SET '+column+'=? WHERE code=? AND '+column+' IS NULL').run(result,code)
      room=lookup.get(code)
      if(room[column]!==result)reject(409,'Your score is already final.')
    }
    const seat=(who,result)=>who?{name:nickname(who),...JSON.parse(result)}:null
    const a=seat(room.a,room.first),b=seat(room.b,room.second)
    return {code,seed:code,you:first?a:b,opponent:first?b:a,done:!!(room.first&&room.second)}
  }
  async function serve(req,res){
    res.setHeader('Content-Type','application/json')
    res.setHeader('Cache-Control','no-store')
    try{
      if(req.method!=='POST'||req.headers['sec-fetch-site']==='cross-site'||
        req.headers['content-type']?.split(';')[0]!=='application/json')reject(400,'Expected a local JSON request.')
      let raw=''
      for await(const part of req){
        raw+=part
        if(raw.length>2048)reject(413,'Request too large.')
      }
      let body
      try{body=JSON.parse(raw)}catch{reject(400,'Invalid JSON.')}
      res.end(JSON.stringify(handle(body??{},req.socket.remoteAddress)))
    }catch(error){
      res.statusCode=error.status??503
      res.end(JSON.stringify({error:error.status?error.message:'Scoreboard unavailable.'}))
    }
  }
  serve.close=()=>db.close()
  return serve
}

export function installArena(server){
  let handle
  server.middlewares.use('/api/arena',(req,res)=>{
    handle??=createArena()
    return handle(req,res)
  })
  server.httpServer?.once('close',()=>handle?.close())
}
