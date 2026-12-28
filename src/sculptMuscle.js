import {stride} from './mesh.js'

// Cross-sections in the bend plane, shared by the two meshes. Distances
// along the limb are in inches from the elbow. Positive x is the crook.
// Evaluate once on the rest rings so the relief stays attached on flexion.
const hill=t=>1/(1+t*t)**2
const lobe=t=>t>0?t*t*t*t:0
export function armRelief(t,x,y){
  const biceps=hill((t+5.05)/3.23)
  const triceps=hill((t+4.36)/3.95)
  const tendon=hill((t+1.75)/1.76)
  const split=hill((x-.33)/.32)
  // Round the biceps over a broader pair of triceps heads. Leave a
  // narrow groove on either side where the two bellies diverge.
  const upper=biceps*(.063*lobe(x)-.053*split)
    +triceps*(.078*lobe(.68*y-.73*x)+.065*lobe(-.82*y-.57*x)-.041*lobe(-x))
    +tendon*(.055*lobe(-.33*x+.94*y)+.053*lobe(-y)-.039*lobe(x))
  // Brachioradialis crosses diagonally from beside the elbow to the
  // thumb side of the wrist. The opposing flexors narrow into tendons.
  const a=.57+.094*t
  const radial=x*Math.cos(a)+y*Math.sin(a)
  const cleft=x*Math.sin(a)-y*Math.cos(a)
  const belly=hill((t-3.17)/3.83)
  const ridge=lobe(radial)
  const valley=hill((cleft-.54)/.28)*Math.max(0,radial)
  const fore=belly*(.108*ridge-.086*valley+.082*lobe(.51*x-.86*y))
    +hill((t-4.59)/4.2)*(.076*lobe(.61*y-.79*x)-.048*hill((x+.26)/.31))
    +hill((t-8.38)/3.16)*(.045*lobe(-.9*x-.43*y)-.036*hill((y-.24)/.31))
  // The hard line of the ulna separates the flexor and extensor
  // groups on the outside. A shallow groove runs parallel to it.
  const outside=Math.max(0,-x)
  const ulna=hill((t-3.4)/4.52)*outside
  const groove=ulna*hill((y+.34-.034*t)/.27)
  const radialVein=hill((t-4.62)/3.16)*outside*hill((y-.51+.124*t-.1*Math.sin(t))/.164)
  const elbow=hill(t/1.92)*outside
  const relief=.056*ulna*hill((y-.047*t)/.34)-.064*groove+.026*radialVein
  // The brachialis sits between the larger heads and broadens the arm
  // just above the elbow. The pronator runs obliquely toward the radius.
  const braid=hill((t+2.97)/2.64)*lobe(.15*x-.99*y)
  const pronator=hill((t-2.32)/2.97)*lobe(.91*x-.41*y)
  const tendonLine=hill((t-7.6)/2.45)*hill((y-.33)/.26)*Math.max(0,x)
  const volume=.061*braid+.047*pronator+.032*tendonLine+.034*belly+.031*triceps
  // Flexion shortens the biceps and flattens the stretched triceps.
  // Balance both changes so the arm doesn't inflate at full tuck.
  const flex=.13*biceps*lobe(x)-.052*triceps*lobe(-x)+.051*belly*ridge+.043*braid
  return {shape:upper+fore+relief+volume,flex,
    shade:1-.111*(valley*belly+split*biceps)-.055*hill(t/1.38)-.089*groove,
    skin:[1+.044*elbow-.068*radialVein,1-.132*elbow,1-.081*elbow+.044*radialVein]}
}

// Tint the bare elbow and the vessels under the skin once per vertex.
// The compression sleeve uses the same form but keeps its knit colour.
export function tintArm(m,base,profile){
  const v=m.vertices
  let i=base*stride+6
  for(const row of profile)for(const point of row.points){
    v[i]*=point.skin[0]
    v[i+1]*=point.skin[1]
    v[i+2]*=point.skin[2]
    i+=stride
  }
}

// Cloth bridges the two sides of the quadriceps but still follows the
// high outer sweep and the teardrop on the inside, just above the knee.
// The inside edge of the patella becomes more distinct under tension.
export function kneeRelief(d,out,front,bend){
  const outside=hill((d+7.5)/5.7)*lobe(.84*out+.54*front)
  const inside=hill((d+3.4)/3.3)*lobe(.81*front-.58*out)
  const patella=hill(d/2.15)*Math.max(0,front)
  // The side of a flexed thigh fills the pant leg. As the leg posts,
  // the quadriceps tighten and the hamstring loses its rounded profile.
  const rear=hill((d+6.1)/4.72)*lobe(-front)
  const ridge=hill((d+7.1)/3.8)*lobe(front)
  return .36*outside+.25*inside+(.13+.17*bend)*rear+.125*(1-bend)*ridge
    +patella*(.21-.31*hill((Math.abs(out)-.53)/.26))*(.7+.8*bend)
}
