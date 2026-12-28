// Keep one set of ramps per equipment kit. The two Canvas renderers use
// the same dyes as the mesh, with the original hand-painted Royal ramps.
const dyes=new WeakMap()
export function uniformDyes({gear,kit}){
  if(gear==='Royal')return null
  if(!dyes.has(kit)){
    const {accent,strap}=kit
    const mix=(a,b,t)=>'#'+[1,3,5].map(i=>{
      const from=parseInt(a.slice(i,i+2),16),to=parseInt(b.slice(i,i+2),16)
      return Math.round(from+(to-from)*t).toString(16).padStart(2,'0')
    }).join('')
    const shine=mix(accent,'#c4e1ff',.41),lit=mix(accent,'#e3eeff',.12)
    const shade=mix(accent,strap,.46),deep=mix(strap,'#050c1a',.46)
    dyes.set(kit,{
      body:[shine,lit,accent,shade,strap,deep,mix(strap,'#98c9ff',.4)],
      sleeve:['#ffd8a1',shine,accent,shade,strap,deep],
      knit:['#ffc378',mix(shine,strap,.36),shade,strap,deep,mix(deep,'#030719',.48)]
    })
  }
  return dyes.get(kit)
}

// Layer tapered lobes on a quadratic crease in the moving garment's own
// coordinates. The lip above catches light, the cloth below occludes it.
// No per-pixel noise or full-frame blur in the software renderer.
export function fold(c,[x,y],[cx,cy],[u,v],width,strength=1){
  const size=width/Math.max(.1,Math.hypot(x-u,y-v))*(u>=x?1:-1)
  const dx=(y-v)*size,dy=(u-x)*size
  const alpha=c.globalAlpha
  function roll(from,to,color,weight){
    c.beginPath()
    c.moveTo(x,y)
    c.quadraticCurveTo(cx+from*dx,cy+from*dy,u,v)
    c.quadraticCurveTo(cx+to*dx,cy+to*dy,x,y)
    c.fillStyle=color
    c.globalAlpha=alpha*weight*strength
    c.fill()
  }
  roll(-2.6,-.32,'#c5dfff',.075)
  roll(-1.62,-.79,'#e5efff',.106)
  roll(-.8,2.3,'#031539',.09)
  roll(-.52,1.38,'#020d2a',.11)
  roll(-.26,.58,'#030d28',.092)
  c.globalAlpha=alpha
}

// A soft elliptical contact shadow on the cloth. Used only inside a
// clipped garment so it cannot darken the pitch or the park.
export function contactShade(c,x,y,w,h,angle,opacity){
  c.save()
  c.translate(x,y)
  c.rotate(angle)
  c.scale(w,h)
  c.globalAlpha*=opacity
  const g=c.createRadialGradient(0,0,0,0,0,1)
  g.addColorStop(0,'#03091f')
  g.addColorStop(.48,'#06122ca6')
  g.addColorStop(1,'#07163300')
  c.fillStyle=g
  c.fillRect(-1,-1,2,2)
  c.restore()
}
