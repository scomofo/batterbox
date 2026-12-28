// Development happens between games. Every game captures its own equipment
// and ratings, so mid-count reloads and archived replays keep the same swing.
export const contracts=[
  {id:'rookie',name:'Foxes · Development',terms:'Start in Rookie with 1 extra inch of plate coverage.',power:0,reach:1,rank:0},
  {id:'slugger',name:'Foxes · Slugger',terms:'Start in Rookie with 3 mph more bat speed.',power:3,reach:0,rank:0},
  {id:'comets',name:'Comets · Starter',terms:'Start in Triple-A with 1 mph more bat speed.',power:1,reach:0,rank:1},
  {id:'stars',name:'Stars · Guaranteed',terms:'Spend all nine games in the Majors.',power:0,reach:0,rank:2},
]
export function offers(t){
  const reached=t.walks+t.hits
  return contracts.filter(({id})=>id==='rookie'||(id==='slugger'&&t.hr>=2)||
    (id==='comets'&&reached>=8)||(id==='stars'&&reached>=12&&t.wins>=5))
}
export function merit(t){return t.hits+t.walks+t.hr}
export function rankAfter(t,deal){
  const rank=t.games>=6&&merit(t)>=6?2:t.games>=3&&merit(t)>=3?1:0
  return Math.max(rank,deal?.rank??0)
}

export const equipment=[
  {id:'original',name:'Locker kit',goal:'Your original look',style:{}},
  {id:'ocean',name:'Lagoon',goal:'3 hits',style:{gear:'Lagoon'}},
  {id:'gold',name:'Gold maple',goal:'1 home run',style:{batFinish:'Gold'}},
  {id:'allstar',name:'Midnight gold',goal:'5 wins',style:{gear:'Midnight',batFinish:'Gold'}},
]
export const unlocked=t=>equipment.filter(({id})=>id==='original'||(id==='ocean'&&t.hits>=3)||
  (id==='gold'&&t.hr>=1)||(id==='allstar'&&t.wins>=5))

export function ratings(t,deal){
  return {
    power:Math.min(5,Math.floor((t.hits+t.hr*2)/4))+(deal?.power??0),
    reach:Math.min(2,Math.floor((t.hits+t.walks)/4)*.5)+(deal?.reach??0),
  }
}
