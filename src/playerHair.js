import {pt} from './mesh.js'

// Rounded locks over the short undercut. Sweep an elliptical section
// around a curved spine, then roll the tips inward toward the neck.
// Both are cached with the headgear, in ear-centered inches.
export function sculptHair(m,pitcher=false){
  const n=pitcher?19:25
  const {sin,cos,PI}=Math
  for(let i=0;i<n;i++){
    const a=1.87+(2*PI-3.74)*i/(n-1)
    const rear=-cos(a),phase=i*2.4
    const wave=sin(phase)
    const top=pitcher?-1.36:-.93+.78*rear
    const end=(pitcher?1.41:1.52)+.86*rear+.25*wave+.14*cos(i*.83)
    const rim=pitcher?-1.08+.28*rear:-1.32-4.18*cos(1.83+.28*rear)
    const spread=.24+.075*cos(phase+1.22)
    m.grid(6,6,(u,v)=>{
      const angle=u*PI*2
      const sweep=a+.089*sin(a)*v+.077*sin(7.4*v+phase)*v
      const radius=(1-.94*v**6)*(.83+.17*sin(v*PI))
      const roll=sin(v*PI)
      const d=spread*radius*cos(angle)
      const y=top+(end-top)*v+.12*d
      // Hold the root under the rim until the tuft clears the rolled
      // edge. Turn the ends inward so each lock lies against the nape.
      const t=Math.min(1,Math.max(0,(y-rim-.09)/.69))
      const tuck=.49*(1-t*t*(3-2*t))
      const h=.17*radius*sin(angle)+.081*roll+.058*wave-.21*v*v-.65*v**7-tuck
      const x=(3.29+h)*sin(sweep)+d*cos(sweep)
      const z=((pitcher?3.82:3.67)+h)*cos(sweep)-.32-d*sin(sweep)
      const q=pt(x,pitcher?-y:y,z)
      q.tint=.78+.19*wave+.24*roll+.17*sin(angle)
      if(!pitcher)q.uv=[-25+(i+u)/n*3,2*v]
      return q
    },pitcher?'#32221e':'#392729')
  }
}
