// Axial distance from the knob and radius in inches.
export const grip=[[0,.05],[0,.65],[.1,.77],[.45,.74],[.67,.52],[.87,.48],[8.6,.51],[8.67,.47]]
export const wood=[[8.59,.46],[10,.49],[13,.54],[16,.63],[19,.79],[22,1.02],[25,1.23],[28,1.34],
  [32.54,1.34],[32.78,1.28],[32.96,1.12],[33,.96],[32.95,.86],[32.57,.74],[32.35,.025]]

// The grip covers the handle seam. The collision surface closes the cup
// at its rim because the ball is wider than the hollow.
export const profile=[...grip.slice(1),...wood.slice(1,-3)]

export function batRadius(x){
  if(x<=0)return profile[0][1]
  for(let i=1;i<profile.length;i++){
    const [b,rb]=profile[i]
    if(x>b)continue
    const [a,ra]=profile[i-1]
    return ra+(rb-ra)*(x-a)/(b-a)
  }
  return profile.at(-1)[1]
}
