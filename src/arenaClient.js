// A browser can rejoin its own game after a refresh. Keep the private key
// separate from room codes, shared results, and exported pitch logs.
let key
function identity(){
  const id='batterbox.arena.key.v1'
  try{key??=localStorage.getItem(id)}catch{}
  if(!/^[a-f0-9]{64}$/.test(key)){
    key=Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('')
    try{localStorage.setItem(id,key)}catch{}
  }
  return key
}
export const localOnly=()=>location.protocol==='file:'||location.hostname.endsWith('.github.io')
async function request(action,args={}){
  if(localOnly()){
    throw Error('Online play needs the server edition of BatterBox.')
  }
  const abort=new AbortController()
  const timer=setTimeout(()=>abort.abort(),8000)
  let response,data
  try{
    response=await fetch(new URL('./api/arena',location.href),{
      method:'POST',headers:{'Content-Type':'application/json'},redirect:'error',
      body:JSON.stringify({action,key:identity(),...args}),signal:abort.signal,
    })
    data=await response.json()
  }catch{throw Error('Scoring server unavailable. Try again when connected.')}
  finally{clearTimeout(timer)}
  if(!response.ok)throw Error(data.error||'Could not reach the scoreboard.')
  return data
}

export const leaderboard=day=>request('board',{day})
export const submitDaily=(day,inputs)=>request('daily',{day,inputs})
export const createMatch=()=>request('create')
export const joinMatch=code=>request('join',{code})
export const getMatch=code=>request('match',{code})
export const submitMatch=(code,inputs)=>request('submit',{code,inputs})
