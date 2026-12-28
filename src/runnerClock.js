import { flightEnd } from './flight.js'

// Keep the runners and the throw on one clock. After an infield bounce
// the runners keep moving even though the airborne clock has stopped.
export function runnerClock(result,elapsed,replay,clock){
  if(!result.contact)return elapsed*(replay?1:2.1)
  if(result.clearsWall){
    // Follow the ball to the wall, then speed through the home-run trot.
    const flight=replay?result.flightTime:Math.min(result.flightTime,2.55)
    return clock.time+Math.max(0,elapsed-flight)*(replay?2:4)
  }
  if(result.outfield||!clock.finished)return clock.time
  const end=flightEnd(result)
  const airborne=replay?end:Math.min(2.55,end)
  return end+Math.max(0,elapsed-airborne)*(replay?1:1.8)
}
