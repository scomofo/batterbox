// Project a linked silhouette onto the dirt. The player's screen-space
// width is measured across the field, and depth is foreshortened by the
// low camera. Keep every capsule wound the same way so a single fill
// handles overlapping limbs without dark intersections.
const soft=[[1.45,.10],[.9,.23],[.45,.34],[0,.45]]
const quick=[[1,.36],[0,.69]]
export function groundShadow(c,parts,project,flatten,ink,opacity,fast=false){
  const links=[]
  for(const part of parts){
    const radius=part[0]
    let a
    for(let i=1;i<part.length;i++){
      const b=project(part[i])
      b.y/=flatten
      b.r=radius*b.k
      // Skip links beyond the transparent end of the sunset gradient,
      // but keep the crossing link so the shadow can fade out.
      if(a&&!(a.faded&&b.faded)){
        const angle=Math.atan2(b.y-a.y,b.x-a.x)-Math.PI/2
        links.push({a,b,angle})
      }
      a=b
    }
  }
  c.save()
  c.scale(1,flatten)
  c.fillStyle=ink
  const alpha=c.globalAlpha*opacity
  // A contact-hardening penumbra. Composite nested silhouettes, so the
  // heel stays crisp and the shoulders and barrel feather into the dirt.
  for(const [spread,weight] of fast?quick:soft){
    c.beginPath()
    for(const {a,b,angle} of links){
      const r=a.r+spread*a.edge,s=b.r+spread*b.edge
      c.moveTo(a.x+r*Math.cos(angle),a.y+r*Math.sin(angle))
      c.arc(b.x,b.y,s,angle,angle+Math.PI)
      c.arc(a.x,a.y,r,angle+Math.PI,angle+2*Math.PI)
      c.closePath()
    }
    c.globalAlpha=alpha*weight
    c.fill()
  }
  c.restore()
}
