// Break is measured from the same throw under gravity alone. makePitch
// already reflects the horizontal movement for a left-handed pitcher.
export function breakChart(p,q){
  const [left,right]=p.hand==='L'?['Glove side','Arm side']:['Arm side','Glove side']
  const extent=Math.max(...[p,q].map(d=>Math.max(Math.abs(d.breakX)/3,Math.abs(d.breakY)/2)))
  const step=Math.max(10,5*Math.ceil(extent/5))
  const units=26/step
  const grid=[],labels=[]
  const tick=i=>i?(i>0?'+':'−')+Math.abs(i)*step+'″':'0'
  for(let i=-3;i<=3;i++){
    const x=116+26*i,y=62-26*i
    if(i)grid.push(`M${x} 10v104`)
    if(i%3===0)labels.push(`<text x="${x}" y="131">${tick(i)}</text>`)
    if(Math.abs(i)<=2){
      if(i)grid.push(`M38 ${y}h156`)
      labels.push(`<text x="31" y="${y+3.5}" text-anchor="end">${tick(i)}</text>`)
    }
  }
  const mark=({breakX,breakY},color,secondary=false)=>{
    const x=(116+units*breakX).toFixed(2),y=(62-units*breakY).toFixed(2)
    return `<g stroke="${color}" stroke-width="2">
      <path d="M116 62L${x} ${y}" ${secondary?'stroke-dasharray="3 3"':''}/>
      <circle cx="${x}" cy="${y}" r="9" fill="${color}" opacity=".12" stroke="none"/>
      <circle cx="${x}" cy="${y}" r="${secondary?6:4.6}" fill="${secondary?'#0a1320':color}" ${secondary?'':'stroke="#0a1320"'} />
    </g>`
  }
  const describe=d=>`${d.abbr} horizontal ${d.breakX.toFixed(1)}, vertical ${d.breakY.toFixed(1)}`
  return `<svg class="break-chart" viewBox="0 0 208 154" role="img"
    aria-label="Movement in inches relative to gravity. ${left} on the left. ${describe(p)}. ${describe(q)}.">
    <path d="${grid.join('')}" stroke="#c1d5ef44" stroke-linecap="round" stroke-dasharray="1 3"/>
    <path d="M38 62h156M116 10v104" stroke="#9bb4d780"/>
    <g text-anchor="middle" fill="#9eafc6" font-size="10" font-weight="500">
      ${labels.join('')}
      <g fill="#d5dfed" font-size="11" font-weight="600">
        <text x="66" y="148">${left}</text><text x="166" y="148">${right}</text>
      </g>
    </g>
    <circle cx="116" cy="62" r="3" fill="#dde9fd"/>
    ${mark(q,'#79cfff',true)}${mark(p,'#c0fa37')}
  </svg>`
}
