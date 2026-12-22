// Compare two paths in a shared vertical plane. An equal-time comparison
// would put slower pitches farther from the hitter and distort separation.
export function atDepth(pitch,feet){
  let lo=0,hi=pitch.duration
  for(let i=0;i<25;i++){
    const mid=(lo+hi)/2
    if(pitch.position(mid).z>feet)lo=mid
    else hi=mid
  }
  return {...pitch.position(hi),remaining:Math.round(1000*(pitch.duration-hi))}
}

const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)

export function pitchPair(first,second){
  const far=Math.floor(Math.min(first.release.z,second.release.z))
  const sample=feet=>{
    const a=atDepth(first,feet), b=atDepth(second,feet)
    return {a,b,distance:gap(a,b)}
  }
  const path=Array.from({length:far+1},(_,i)=>sample(far-i))
  return {far,sample,path,plate:path.at(-1).distance}
}

export function tunnelMarkup(first,second,pair){
  const {far,path}=pair
  const points=path.flatMap(({a,b})=>[a,b])
  const bounds=key=>[Math.min(-14,...points.map(p=>p[key])),Math.max(14,...points.map(p=>p[key]))]
  const [left,right]=bounds('x'),[bottom,top]=bounds('y')
  const pathFor=key=>path.map(d=>d[key].x.toFixed(2)+','+(-d[key].y).toFixed(2)).join(' ')
  const label=p=>p.name+' · '+p.mph+' mph'
  return `<section class="tunnel">
    <strong>Pitch tunnel</strong>
    <div class="tunnel-planes">
      <svg role="img" aria-label="Previous and current pitches from the catcher's view" viewBox="${left-4} ${-top-4} ${right-left+8} ${top-bottom+8}">
        <rect x="-8.5" y="-12" width="17" height="24" fill="#ffffff09" stroke="#8ca4bd" stroke-width=".35"/>
        <g stroke-width=".55" fill="none">
          <polyline stroke="#85cdfc" points="${pathFor('a')}"/>
          <polyline stroke="#c2ff32" points="${pathFor('b')}"/>
        </g>
        <circle r="2.05" stroke-width=".8" fill="#0e1a2c" stroke="#85cdfc"/>
        <circle r="1.45" fill="#c2ff32"/>
      </svg>
      <div><span>Previous · ${label(first)}</span><span>Current · ${label(second)}</span>
        <div>Time left <b><i data-prev></i> / <i data-current></i> ms</b></div>
        <div>Separation here <b data-gap></b></div>
        <div>At the plate <b>${pair.plate.toFixed(1)}″</b></div>
      </div>
    </div>
    <label class="slider"><span>Distance to plate<output></output></span>
      <input type="range" min="0" max="${far}" step="1" value="24" data-key="tunnel" aria-label="Distance to plate"></label>
  </section>`
}

export function movePlane(el,pair){
  const depth=Number(el.value)
  const root=el.closest('.tunnel')
  const {a,b,distance}=pair.sample(depth)
  el.style.setProperty('--pct',100*depth/pair.far+'%')
  root.querySelector('output').textContent=depth+' ft'
  root.querySelector('[data-prev]').textContent=a.remaining
  root.querySelector('[data-current]').textContent=b.remaining
  root.querySelector('[data-gap]').textContent=distance.toFixed(1)+'″'
  root.querySelectorAll('circle').forEach((dot,i)=>{
    const point=i?b:a
    dot.setAttribute('cx',point.x)
    dot.setAttribute('cy',-point.y)
  })
}
