// Opening states and text only. The picker and scoreboards can use this
// catalog without looking up pitches or instantiating a saved attempt.
// Sides start at the featured spot and continue down the batting order.
export const moments=[
  {
    id:'game7',year:2025,game:7,seriesState:'Series tied 3–3',clincher:true,
    inning:10,away:4,home:4,outs:0,bases:[false,false,false],
    awayName:'Los Angeles',homeName:'Toronto',awayCode:'LAD',homeCode:'TOR',
    venue:'Rogers Centre',date:'November 1, 2025',park:'Toronto',
    headline:'One run wins the Series',
    goal:'One run wins the Series for Toronto.',
    historyTitle:'LA won 5–4 in 11',
    history:'Toronto went down in order in the 10th. Groundout, strikeout, flyout.',
    sides:'LRRRRLRLR',hand:'R',gamePk:813024,tracked:true,
  },
  {
    id:'la2024',year:2024,game:1,seriesState:'Series opener',clincher:false,
    inning:10,away:3,home:2,outs:2,bases:[true,true,true],
    awayName:'New York',homeName:'Los Angeles',awayCode:'NYY',homeCode:'LAD',
    venue:'Dodger Stadium',date:'October 25, 2024',park:'Canyon',
    headline:'Loaded in the 10th',
    goal:'A walk ties the game. Bring two home to win the opener.',
    historyTitle:'LA won 6–3 in 10',
    history:'The first pitch went into the right-field seats for the first walk-off grand slam in World Series history.',
    sides:'LRLRRRRLR',hand:'L',gamePk:775300,tracked:true,
  },
  {
    id:'tampa2020',year:2020,game:4,seriesState:'LA leads 2–1',clincher:false,
    inning:9,away:7,home:6,outs:2,bases:[true,true,false],
    awayName:'Los Angeles',homeName:'Tampa Bay',awayCode:'LAD',homeCode:'TB',
    venue:'Globe Life Field',date:'October 24, 2020',park:'Classic',
    headline:'Down to the last out',
    goal:'Score the runner from second to tie it. Bring the runner from first home to even the Series.',
    historyTitle:'Tampa Bay won 8–7',
    history:'A two-strike single to center tied the game. Two errors let the runner from first score the winning run.',
    sides:'LLLRRLLLR',hand:'R',gamePk:635897,tracked:true,
  },
  {
    id:'toronto1993',year:1993,game:6,seriesState:'Toronto leads 3–2',clincher:true,
    inning:9,away:6,home:5,outs:1,bases:[true,true,false],
    awayName:'Philadelphia',homeName:'Toronto',awayCode:'PHI',homeCode:'TOR',
    venue:'SkyDome',date:'October 23, 1993',park:'Toronto',
    headline:'A chance to repeat',
    goal:'Tie it from second, then bring the runner from first around to win a second straight title.',
    historyTitle:'Toronto won 8–6',
    history:'A three-run homer down the left-field line on a 2–2 pitch gave Toronto its second straight championship.',
    sides:'RLRRRRRRR',hand:'L',gamePk:67998,tracked:false,
  },
].map(item=>({
  ...item,series:'World Series',name:'World Series · Game '+item.game,
  balls:0,strikes:0,batter:item.sides[0],
  sourceURL:'https://statsapi.mlb.com/api/v1/game/'+item.gamePk+'/playByPlay',
}))

export const momentById=id=>moments.find(m=>m.id===id)
