// Project a linked silhouette onto the dirt. The player's screen-space
// width is measured across the field, and depth is foreshortened by the
// low camera. Keep every capsule wound the same way so a single fill
// handles overlapping limbs without dark intersections.
export function groundShadow(c,parts,project,flatten,ink,opacity){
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
  // Penumbra widens with the distance from shoe to shoulder. Two bands
  // at field resolution avoid a filtered canvas copy on every pitch.
  for(const outer of [true,false]){
    c.beginPath()
    for(const {a,b,angle} of links){
      const r=a.r+(outer?a.edge:0),s=b.r+(outer?b.edge:0)
      c.moveTo(a.x+r*Math.cos(angle),a.y+r*Math.sin(angle))
      c.arc(b.x,b.y,s,angle,angle+Math.PI)
      c.arc(a.x,a.y,r,angle+Math.PI,angle+2*Math.PI)
      c.closePath()
    }
    c.globalAlpha=alpha*(outer?.36:.69)
    c.fill()
  }
  c.restore()
}
