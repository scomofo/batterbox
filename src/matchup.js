import { momentById } from './momentCatalog.js'

// A replay can belong to a different inning, season or park than the last
// pitch. Always read the matchup from the play that is actually on screen.
const neutral={awayName:'Away',homeName:'Home',awayCode:'Away',homeCode:'Home'}
export function matchup(state){
  if(state?.moment)return momentById(state.moment)??neutral
  return state?.league??state?.career??neutral
}

export function gameHeading(state){
  const game=matchup(state)
  if(state?.league)return game.mode==='playoffs'?game.roundName.toUpperCase()+'   /   G'+game.game:'EXHIBITION   /   '+(state.top?'TOP ':'BOT ')+state.inning
  if(state?.arcade)return {daily:'DAILY CHALLENGE',arena:'HEAD-TO-HEAD',derby:'HOME RUN DERBY',versus:'PASS AND PLAY'}[state.arcade.mode]
  if(state?.moment)return 'GAME '+game.game+'   /   '+game.homeName.toUpperCase()
  if(state?.career)return game.tier.toUpperCase()+'   /   GAME '+game.game
  return ''
}

export function ordinal(n){
  if(n%100>=11&&n%100<=13)return n+'th'
  return n+({1:'st',2:'nd',3:'rd'}[n%10]??'th')
}
