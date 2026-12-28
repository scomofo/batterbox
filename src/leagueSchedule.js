// Club order is also the opening bracket. A club keeps its park, colors,
// batting order and pitching staff on every trip through the tournament.
export const clubs=[
  ['SFN','Sunfin','Harbor','#ffae66','Sunset','Crimson','Ito Reyes Flynn Foster Silva Ellis Sloan Yun West'],
  ['SUM','Summit','Canyon','#86caff','Floodlights','Royal','Vale Fox Ruiz Gale Tam Kim Hale Boone Sung'],
  ['PNE','Pines','Classic','#7ae5bb','Sunset','Forest','Wu Hill Dean Fox Morgan Cole Ray Klein Li'],
  ['TOR','Torrent','Toronto','#bcabff','Floodlights','Graphite','Lane Rose Peña Lowe Rao Reid Ortiz Frost Gill'],
  ['DSK','Dusk','Canyon','#ff91bc','Sunset','Graphite','Voss Park Clay Wood Rice Chase Hunt Bell Tran'],
  ['JTS','Jets','Classic','#ffdf69','Floodlights','Royal','May Day Costa Ames Gray Paul Silva Yu Dunn'],
  ['RFS','Reefs','Harbor','#77e5f8','Floodlights','Forest','Cain King Webb Knox Pitt Kato Lee Alba Reed'],
  ['FLR','Flares','Toronto','#ff8979','Floodlights','Crimson','Kent Wall Blake Reed Leon Stone Hall York Lau'],
].map(([code,name,park,color,lights,gear,names],index)=>({
  code,name,park,color,lights,gear,names:names.split(' '),index,
}))
export const club=code=>clubs.find(c=>c.code===code)
export const rounds=['Quarterfinal','Semifinal','Championship']

// Independent streams keep the bracket, each CPU half and every pitch stable
// across pauses, extra pitches, replays and a reload at any count.
export function stream(seed,offset){
  let n=Math.imul(seed,0x9e3779b9)+Math.imul(offset,0x85ebca6b)
  n=Math.imul(n^(n>>>16),0x7feb352d)
  return ()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296)
}

function pair(a,b){
  return {teams:[a,b],score:[0,0],winner:null}
}
export class Bracket {
  constructor(code,seed){
    this.home=code
    this.seed=seed
    this.rounds=[clubs.filter(c=>c.index%2===0).map(c=>pair(c.code,clubs[c.index+1].code))]
  }
  get champion(){return this.rounds[2]?.[0].winner??null}
  get series(){return this.rounds.at(-1).find(s=>s.teams.includes(this.home))}
  get next(){
    const series=this.series
    if(!series||series.winner)return null
    const i=series.teams.indexOf(this.home)
    const wins=series.score[i],losses=series.score[1-i]
    return {away:series.teams[1-i],wins,losses,game:wins+losses+1,round:this.rounds.length}
  }

  // Play one game per open pairing. Finish longer CPU series at the end
  // of a round. On elimination, play out the remaining bracket to the cup.
  advance(won){
    if(!this.next)return
    const player=this.series
    while(!this.champion){
      const round=this.rounds.at(-1)
      for(const [index,s] of round.entries()){
        if(s.winner)continue
        const game=s.score[0]+s.score[1]
        const random=stream(this.seed,this.rounds.length*100+10*index+game)
        const side=s===player?s.teams.indexOf(this.home)^(won?0:1):Number(random()<.5)
        if(++s.score[side]===4)s.winner=s.teams[side]
      }
      if(!player.winner)return
      if(round.some(s=>!s.winner))continue
      if(round.length===1)return
      const next=[]
      for(let i=0;i<round.length;i+=2)next.push(pair(round[i].winner,round[i+1].winner))
      this.rounds.push(next)
      if(player.winner===this.home)return
    }
  }
}

const positions=['CF','SS','1B','DH','RF','3B','LF','C','2B']
export function lineup(team,player){
  return team.names.map((name,i)=>{
    const key=(i+team.index)%9
    const number=String([9,7,17,66,42,33,18,5,14][key])
    const kit={
      gear:team.gear,jerseyNumber:number===player?.jerseyNumber?'99':number,
      batter:key%3===1?'L':'R',skinTone:['Bronze','Umber','Fair','Honey','Deep'][key%5],
      stance:['Balanced','High hands','Open'][i%3],routine:['Still','Bat waggle','Rock back'][key%3],
      build:i===3?'Power':i===0?'Lean':'Athletic',batFinish:['Natural','Walnut','Ebony','Cherry'][key%4],
    }
    return {name,position:positions[i],kit:!i&&player?player:kit,
      pa:0,atBats:0,runs:0,hits:0,doubles:0,triples:0,hr:0,rbi:0,walks:0,strikeouts:0}
  })
}

const arms=[
  ['R',54,91,'four-seam','slider','changeup','Cross'],
  ['L',40,89,'two-seam','curveball','cutter','Soto'],
  ['R',60,93,'four-seam','splitter','knuckle-curve','Gant'],
  ['L',45,91,'sinker','sweeper','circle-change','Lin'],
  ['R',32,90,'cutter','two-seam','sweeper','Banks'],
  ['R',58,94,'four-seam','slider','splitter','Vela'],
  ['L',60,92,'four-seam','twelve-six','changeup','Mills'],
  ['R',42,92,'sinker','slurve','cutter','Shaw'],
]
export function staff(away,game,round){
  return [0,3,5,7].map((offset,index)=>{
    const [hand,armSlot,speed,primary,second,third,pitcher]=arms[(away.index+game-1+offset)%arms.length]
    const mix=[{id:primary,weight:5},{id:second,weight:3},{id:third,weight:2}]
    return {pitcher,hand,armSlot,mix,speed:speed+index+round-1,pitches:0,
      role:['Starter','Relief','Setup','Closer'][index]}
  })
}
