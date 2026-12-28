import { clothWave } from './playerDynamics.js'
import {numberPath} from './jerseyDigits.js'
import { pt, mix, lerp, length, sub, stride } from './mesh.js'

const navy='#11254c'
const ivory='#f4f2e8'
const scarlet='#c54845'
const clamp=n=>Math.max(0,Math.min(1,n))
const smooth=x=>clamp(x)**2*(3-2*clamp(x))

// Cut of the pullover from the neckline down to the tuck. Distances below
// the shoulder, lateral radius and front-to-back radius in inches. The extra
// rings below the ribs let the fabric gather into the belt.
const cut=[
  [-2.05,2.28,2.35],[-2.15,2.85,2.93],[-2.05,4,3.38],[-1.80,5.7,3.75],
  [-1.37,7.5,4.13],[-.8,8.2,4.67],[0,8.61,5.07],[.8,8.91,5.53],
  [1.6,9.1,5.82],[2.4,9.14,6.08],[3.15,9.06,6.22],[3.9,8.98,6.33],
  [4.55,8.83,6.32],[5.2,8.64,6.22],[5.8,8.46,6.05],[6.4,8.23,5.93],
  [7,8.02,5.84],[7.6,7.84,5.72],[8.2,7.68,5.61],[8.8,7.49,5.54],
  [9.4,7.32,5.48],[10,7.23,5.46],[10.6,7.12,5.46],[11.2,7.05,5.48],
  [11.8,7.02,5.53],[12.4,7.01,5.59],[12.95,7.05,5.61],[13.5,7.12,5.66],
  [14,7.16,5.74],[14.5,7.2,5.82],[14.95,7.21,5.78],[15.4,7.15,5.68],
  [15.82,6.97,5.55],[16.13,6.73,5.37],[16.43,6.53,5.31],[17.3,6.5,5.29],
]
// Closely spaced rings catch the short folds where cloth meets the belt.
const rows=cut.flatMap((r,i)=>i>=23&&i<31?
  [r,r.map((n,j)=>(n+cut[i+1][j])*.5)]:[r])
// Cache the cut pattern in material space. Only the moving shoulder
// lines, traction and compression need to be solved on a live frame.
const columns=48
const waistShape=y=>smooth((y-2)/6)*(1-smooth((y-9)/7))
const yoke=y=>smooth((y+2)/3.2)*(1-smooth((y-2)/5.5))
function pattern(i,side,front){
  const [y,width]=rows[i]
  const side2=side*side
  const seam=smooth((side2-.65)/.34)
  const vneck=smooth(-y/2)*Math.max(0,front)**7
  const ridge=clamp(1-4.3*(Math.abs(side)-.57)**2)
  const spine=clamp(1-12*side2)
  // Shoulder blades bulge under the yoke on either side of a shallow
  // spine. The chest flattens toward the center of the button placket.
  const blades=yoke(y)
  const belly=waistShape(y)
  const form=front<0?
    blades*(.57*ridge-.31*spine)-.29*belly*spine:
    blades*(.41*ridge-.16*spine)+.1*belly
  const tuck=smooth((y-7)/6)*(.77+.23*seam)
  const pleats=tuck?(.19*Math.sin(17*side+4*front+y*.42)+.113*Math.cos(19*front-8*side+y*.93)):0
  const gather=y-14.18-.86*side2+.21*Math.sin(8*side)
  const underarm=(1-smooth((y-3)/5))*seam
  const shade=1-.22*underarm-.07*seam-.28*smooth((y-14.6)/2)
  const trap=(1-smooth((width-3)/5.5))*(1-smooth((y+1.8)/3.5))
  return {side,front,side2,seam,vneck,form,tuck,pleats,gather,shade,trap}
}
const panels=[-1,1].map(face=>rows.map((_,i)=>
  Array.from({length:columns+1},(_,j)=>{
    const angle=(j/columns-.5)*Math.PI
    return pattern(i,face*Math.sin(angle),face*Math.cos(angle))
  })))
const collarCut=Array.from({length:33},(_,i)=>{
  const a=i*Math.PI/16
  return pattern(0,Math.sin(a),Math.cos(a))
})
const edgeCut=rows.slice(1,-1).map(([,width],i)=>{
  const side=.44/width
  return pattern(i+1,side,Math.sqrt(1-side*side))
})

// A cloth valley with a rolled lip to one side, pulled diagonally as the
// shoulders and pelvis turn at different speeds.
function pleat(d) {
  return d*(2.1/(1+d*d)**2)
}

// Each panel needs its own UVs at the side seams, but the silhouette
// is continuous. Give both copies the same normal before interpolation
// so a grazing light doesn't leave a hard line down the ribs.
function joinPanels(m,start){
  const v=m.vertices,n=columns+1
  for(let i=0;i<rows.length;i++)for(const edge of [0,columns]){
    const a=(start+i*n+edge)*stride+3
    const b=(start+(rows.length+i)*n+columns-edge)*stride+3
    const x=v[a]+v[b],y=v[a+1]+v[b+1],z=v[a+2]+v[b+2]
    const inv=1/Math.sqrt(x*x+y*y+z*z)
    if(!Number.isFinite(inv))continue
    v[a]=v[b]=x*inv
    v[a+1]=v[b+1]=y*inv
    v[a+2]=v[b+2]=z*inv
  }
}

export function sculptJersey(m,p) {
  const {neck,chest,hip,leadShoulder,trailShoulder}=p.world
  const slope=(leadShoulder.y-trailShoulder.y)/15.1
  const beltSlope=(p.world.leadHip.y-p.world.trailHip.y)/7.8
  const twist=p.hips-p.turn
  // A lifted humerus stretches that side of the back panel up into the
  // armhole. Track both arms separately, including the loaded stance.
  const lift=(elbow,shoulder)=>smooth((12+shoulder.y-elbow.y)/14)
  const lead=lift(p.world.leadElbow,leadShoulder)
  const trail=lift(p.world.trailElbow,trailShoulder)
  // A reaching elbow pulls the scapula forward around the rib cage.
  // Resolve the reach relative to the chest so it survives a turn.
  const reach=(elbow,shoulder)=>smooth(((elbow.x-shoulder.x)*Math.cos(p.turn)+
    (elbow.z-shoulder.z)*Math.sin(p.turn)+3)/14)
  const frontReach=reach(p.world.leadElbow,leadShoulder)
  const backReach=reach(p.world.trailElbow,trailShoulder)
  // Compare each side seam to its length at rest. A shortened seam
  // gathers above the belt, while the opposite side pulls smooth.
  const ease=(shoulder,hip)=>Math.tanh((21-length(sub(shoulder,hip)))*.7)
  const backEase=ease(trailShoulder,p.world.trailHip)
  const frontEase=ease(leadShoulder,p.world.leadHip)
  const breath=p.breath??0
  // The loose panel lags the accelerating shoulders and catches up
  // after contact. Use the swing clock so scrubbing needs no history.
  const shear=(hip.z-chest.z)*Math.cos(p.turn)-(hip.x-chest.x)*Math.sin(p.turn)
    +10*slope-6*twist
  const bias=Math.tanh(shear*.26)*.048
  const sections=rows.map(([y,width,depth])=>{
    const a=clamp(y/17)
    // The shoulder rolls almost level as it reaches the sleeve. A blend by
    // width avoids compressing the raised side when the hitter dips.
    const neckBlend=y<0?1-smooth((width-2.28)/6.42):0
    const axis=lerp(lerp(chest,hip,a),neck,neckBlend)
    axis.y=y<0?chest.y+y:mix(chest.y,hip.y,y/17)
    const chestBand=smooth(y/5)*smooth((15-y)/6)
    const inhale=breath*chestBand
    const wave=clothWave(p.tau,y)
    const time=p.tau-.044*a
    const lag=smooth((time+.093)/.088)-1.35*smooth((time-.002)/.092)+.35*smooth((time-.102)/.168)
    // The lead knee gathers a little slack before the swing. A pull
    // travels down the side panels, rebounds and dies out at the tuck.
    const ride=smooth((y-5)/6)*smooth((16.4-y)/3.4)*(.69*lag+.26*(p.lift??0))
    const angle=mix(p.turn,p.hips,smooth((a-.21)/.79))+chestBand*(bias-.079*lag)
    const lean=mix(slope*mix(1,.53,neckBlend),beltSlope,smooth(a))
    const belly=waistShape(y)
    const blades=yoke(y)
    const cap=.62*smooth((width-2.85)/4.65)*(1-smooth((y+1.37)/4))
    const wrinkle=smooth((y+.5)/3)*(1-smooth((y-15.25)/1.08))
    // Taper the build at the collar and belt, keeping the skeletal
    // landmarks and every bat/ball contact calculation unchanged.
    const volume=p.style.mass*smooth((y+2)/4)*(1-smooth((y-10)/6))
    return {y,width:width*(1+volume),depth:depth*(1+volume),axis,lean,cap,belly,blades,inhale,lag,ride,wave,wrinkle,
      co:Math.cos(angle),si:Math.sin(angle),vertical:Math.sqrt(1-lean*lean)}
  })

  // A single turn around both panels with matched side seams. Blend the
  // shoulder slope into the tilt of the belt at the hem.
  function point(row,piece,extra=0) {
    const {y,width,depth,axis,lean,cap,belly,blades,inhale,lag,wave,wrinkle,co,si,vertical}=sections[row]
    const {side,front,side2,seam,vneck,shade,trap}=piece
    const slack=mix(backEase,frontEase,.5+.5*side)
    const tension=(twist+.38*lag)*side
    const stretch=mix(trail,lead,.5+.5*side)
    const raised=stretch*side2
    const pit=side2*(.86+side*.17)
    const protract=mix(backReach,frontReach,.5+.5*side)
    const scapula=Math.abs(side)-(.46+.21*protract-.09*stretch)
    const shoulder=front<0?
      (.35-.21*protract)/(1+22*scapula*scapula)+.24*raised:
      .2*(1-protract)*side2
    const form=piece.form+blades*shoulder
    // Long tension creases fan out below the moving armholes. The rear
    // numeral stiffens the twill across the middle of the panel.
    const diagonal=y+side*(1.82+1.05*twist)-1.6*side2
    const knife=y-7.6+4.7*side2+1.9*raised-.67*tension
    const pull=pleat(knife*1.16)-.58*pleat((knife-1.86)*1.27)
    const rib=y-10.55-2.47*side-1.5*tension+.66*front+.28*inhale+.52*slack
    const taper=front<0?.59+.41*seam:1
    const taut=(.48*pit*pull+.22*pleat((diagonal-6.7+4*side2)*1.5)
      -.34*pleat(rib*1.33)-.24*seam*pleat((rib-1.35)*2.1)
      +.53*pleat((diagonal-12.4+front*.8)*1.43))*taper
    // Shorter oblique folds at the tuck bunch up on the compressed side
    // and straighten when the shoulders pull away from that hip.
    // Loose fabric rolls over the ribs as the torso decelerates.
    // Stretch and the sewn number damp the wave across the back.
    const roll=wave*(.27+.73*side2)*taper*(1+.31*slack-.31*raised)
    const rise=sections[row].ride*side2*(1+.3*slack+.25*side-.24*raised)+.28*roll*side
    const gather=piece.gather+.67*tension+.44*slack+.17*inhale+.37*rise
    const crease=(1-.48*raised)*piece.tuck*
      (-.48*pleat(gather*1.92)+.24*pleat((gather+.97)*2)+piece.pleats)
    // The rib cage expands and raises the fabric under the yoke,
    // reducing the depth of the folds without moving either seam.
    // A second pull runs from the shoulder blade across the flank.
    // Preserve the broad flat center of the sewn lettering.
    const cross=y-10.5+5.3*side2+1.38*raised-1.13*tension
    const flank=side2*(.57*pleat(cross)-.43*pleat(1.39*(cross-1.55)))
    // The lower edge of the lat pulls an oblique crease toward the
    // lifted arm. The rib-side panel goes taut as that elbow extends.
    const fan=y-8.9+4.4*side2+1.62*stretch+1.26*protract-.75*lag*side
    const lat=side2*(.58*pleat(fan)-.27*pleat(fan+1.28))
    const raw=((taut+crease+flank+lat)*(1.13+.44*slack-.19*inhale-.17*protract*belly)+.15*slack*piece.tuck+.4*rise+.24*roll)*wrinkle
    // Conserve slack where several folds converge. Limit the combined
    // height to about three quarters of an inch without flattening the
    // smaller creases or producing a sharp edge in the light.
    const drape=raw/Math.sqrt(1+raw*raw*1.74)
    const lateral=(width+.12*inhale+drape+extra)*side*vertical*(1+.09*front*front)
    const across=(depth+(.16+.054*front)*inhale+drape+extra+form)*front*(1+.14*side2)
    const q=pt(axis.x+co*across-si*lateral,
      axis.y+side*width*lean+vneck*1.05-cap*side2-.47*raised*(blades+belly)-.105*inhale-rise,
      axis.z+si*across+co*lateral)
    // The trapezius rises into the collar on the high side of the swing.
    // Fill out the yoke here instead of leaving a valley beside the neck.
    q.y-=trap*(.33+2.9*Math.max(0,-lean*side))
    // Let surface normals carry the highlights. Paint only the valleys
    // deeply enough to occlude ambient light between neighboring folds.
    q.tint=shade+.23*Math.tanh(2*drape)
    return q
  }

  const start=m.count
  for(const [face,panel] of panels.entries()){
    m.grid(columns,rows.length-1,(u,v)=>{
      const i=Math.round(v*(rows.length-1))
      const piece=panel[i][Math.round(u*columns)]
      const q=point(i,piece)
      // The neck & shoulder cap get very little texture area. The remaining
      // panel maps by height so the numbers do not stretch over the folds.
      q.uv=[u,.012+(rows[i][0]+2.15)*.0245+(face===1?.5:0)]
      return q
    },p.style.kit.accent,'cloth',false)
  }
  joinPanels(m,start)

  // The compression layer starts inside the neck and flares into the
  // trapezius, closing the inside of the neckline even as the head turns.
  const inset=[[-.89,1.91],[-.78,2.39],[-.61,2.52],[-.1,2.59],[.8,2.94],[1.75,3.13]]
  m.grid(24,inset.length-1,(u,v)=>{
    const [height,radius]=inset[Math.round(v*(inset.length-1))]
    const t=u*Math.PI*2
    return pt(neck.x+radius*Math.cos(t),neck.y+height,neck.z+radius*Math.sin(t))
  },p.style.gear==='Royal'?'#14274a':p.style.kit.strap)

  // Knit band sits above the shoulder cloth, wrapping into the V at front.
  function collar(u,v) {
    const q=point(0,collarCut[Math.round(32*u)],v*.52)
    q.y-=.06+.18*Math.sin(v*Math.PI)+.07*v
    return q
  }
  m.grid(32,5,collar,p.style.kit.strap)
  const edge=Array.from({length:33},(_,i)=>collar(i/32,.76))
  m.line(edge,.053,ivory)
  // Ease the bound edge over short folds. The doubled cloth of the
  // button placket is stiffer than the surrounding jersey.
  const seam=edgeCut.map((edge,i)=>point(i+1,edge,.071))
  const rim=seam.map((q,i)=>i>0&&i<seam.length-1?
    lerp(q,lerp(seam[i-1],seam[i+1],.5),.42):q)
  m.line(rim,.059,'#324f85')
  for(const row of [8,12,17,22,30,39]){
    m.ball(point(row,panels[1][row][columns/2],.06),.13,.13,.13,'#c2ceda','leather',null,6)
  }
}

// The atlas contains only surface graphics. The same cloth lighting,
// creases and cast shadows therefore fall across the sewn-on numerals.
export function jerseyMap(jerseyNumber='24'){
  const canvas=typeof document==='undefined'?new OffscreenCanvas(1024,1280):document.createElement('canvas')
  canvas.width=1024
  canvas.height=1280
  // This image will be read by the GL uploader as soon as it is painted.
  const c=canvas.getContext('2d',{willReadFrequently:true})
  c.scale(2,2)
  function seam(d,base='#0a1b43a0',edge='#dceaff4d',width=3){
    const path=new Path2D(d)
    c.lineWidth=width
    c.strokeStyle=base
    c.stroke(path)
    c.lineWidth=1
    c.strokeStyle=edge
    c.setLineDash([3,1])
    c.stroke(path)
    c.setLineDash([])
  }
  function number(x,y,w,h){
    const digits=numberPath(jerseyNumber,(x,y)=>[x,y])
    c.save()
    c.translate(x-w/2,y)
    c.scale(w/115,h/100)
    c.lineJoin='round'
    c.save()
    c.translate(1.1,1.7)
    c.lineWidth=10
    c.strokeStyle='#08153399'
    c.stroke(digits)
    c.restore()
    for(const [width,shade] of [[9,'#091533'],[5.5,'#dc5046'],[2.4,'#9e2325']]){
      c.strokeStyle=shade
      c.lineWidth=width
      c.stroke(digits)
    }
    c.fillStyle=ivory
    c.fill(digits,'evenodd')
    // Cut twill has a directional weave. Keep it in the atlas so it
    // filters out smoothly once the camera moves back to game distance.
    c.save()
    c.clip(digits,'evenodd')
    c.strokeStyle='#aaa39342'
    c.lineWidth=.48
    c.beginPath()
    for(let i=-100;i<120;i+=1.47){c.moveTo(i,100);c.lineTo(i+100,0)}
    c.stroke()
    c.restore()
    c.setLineDash([1.4,.85])
    c.lineWidth=.9
    c.strokeStyle='#aaa8a3'
    c.stroke(digits)
    c.restore()
  }
  // Double-stitched gussets taper into the belt and lie over a darker
  // ventilated insert. Both sides meet at the angular seam of the mesh.
  for(const y of [0,256]){
    for(const side of [1,-1]){
      c.save()
      c.translate(side===1?0:512,y)
      c.scale(side,1)
      const panel=new Path2D('M0 6H83C80 64 33 84 26 120Q23 183 43 252H0Z')
      c.fillStyle='#0c235569'
      c.fill(panel)
      c.save()
      c.clip(panel)
      c.fillStyle='#101a3438'
      for(let j=7;j<251;j+=5)for(let i=j%2*3;i<80;i+=6)c.fillRect(i,j,2,2.5)
      c.restore()
      seam('M83 6C80 64 33 84 26 120Q23 183 43 252')
      seam('M77 6C74 62 28 83 21 119Q18 185 38 252')
      c.fillStyle='#5f8dcc70'
      c.fill(new Path2D('M0 91Q6 183 31 246L0 210Z'))
      c.fillStyle='#e7edf5cc'
      c.fill(new Path2D('M0 94Q3 182 12 249H7L0 195Z'))
      c.fillStyle=scarlet
      c.fill(new Path2D('M0 163L4 249H0Z'))
      c.restore()
    }
  }
  seam('M62 43Q256 62 450 43')
  seam('M62 39Q256 58 450 39','#0c1e4436','#98c4ff52',2)
  // A contrasting raglan insert wraps from collar to armhole. Its
  // piping shares the atlas and mip chain with the name and numerals.
  for(const top of [0,256])for(const side of [-1,1]){
    c.save()
    c.translate(side===1?0:512,top)
    c.scale(side,1)
    const cut='M185 5Q115 31 70 94'
    c.fillStyle='#0c215771'
    c.fill(new Path2D(cut+'L0 102V4Z'))
    seam(cut,navy,'#688ec488',8)
    c.strokeStyle='#dbeaf5'
    c.lineWidth=3.4
    c.stroke(new Path2D(cut))
    c.strokeStyle=scarlet
    c.lineWidth=2.6
    c.stroke(new Path2D('M176 3Q105 32 61 93'))
    c.restore()
  }
  // Home plate tab on the yoke.
  c.save()
  c.translate(256,25)
  c.scale(1.25,.78)
  const tab=new Path2D('M-13 -11H13V3L0 14L-13 3Z')
  c.fillStyle=navy
  c.fill(tab)
  c.lineWidth=2.1
  c.strokeStyle=ivory
  c.stroke(tab)
  c.fillStyle=scarlet
  c.fill(new Path2D('M-10 1L10 1L0 10Z'))
  c.fillStyle=ivory
  c.beginPath()
  c.arc(0,-3,4.6,0,Math.PI*2)
  c.fill()
  c.restore()
  // Draw cut lettering to preserve the arc and spacing at every zoom
  // and keep it independent of browser fonts.
  const letters={
    B:'M0 0H15L19 4V10L16 12L19 14V20L15 24H0ZM5 4V10H14V4ZM5 14V20H14V14Z',
    A:'M0 24L6 0H13L19 24H14L13 19H6L5 24ZM7 15H12L9.5 4Z',
    T:'M0 0H19V5H12V24H7V5H0Z',
    E:'M1 0H18V5H6V10H16V14H6V19H18V24H1Z',
    R:'M0 0H15L19 4V11L15 15L20 24H14L9 15H5V24H0ZM5 5V10H14V5Z',
    O:'M0 4L4 0H15L19 4V20L15 24H4L0 20ZM5 5V19H14V5Z',
    X:'M0 0H6L9.5 8L13 0H19L13 12L19 24H13L9.5 16L6 24H0L6 12Z'
  }
  for(const [i,letter] of [...'BATTERBOX'].entries()){
    const offset=(i-4)*26
    c.save()
    c.translate(256+offset,73.5+offset*offset*.00091)
    c.rotate(offset*.00184)
    c.scale(1,.87)
    c.translate(-9.5,-20)
    c.lineJoin='round'
    const glyph=new Path2D(letters[letter])
    c.strokeStyle=navy
    c.lineWidth=3.3
    c.stroke(glyph)
    c.fillStyle=ivory
    c.fill(glyph,'evenodd')
    c.restore()
  }
  number(256,94,223,111)

  // Button placket, chest monogram and small front number.
  seam('M246 272V506M266 272V506')
  seam('M257 272V506',navy,scarlet,5)
  c.fillStyle=ivory
  c.fillRect(253,272,2,234)
  c.save()
  c.translate(123,312)
  c.transform(2.12,0,-.23,1.6,0,0)
  const monogram=new Path2D(letters.B)
  c.lineJoin='round'
  for(let i=0;i<2;i++){
    c.strokeStyle=navy
    c.lineWidth=3.8
    c.stroke(monogram)
    c.strokeStyle=scarlet
    c.lineWidth=1.75
    c.stroke(monogram)
    c.fillStyle=ivory
    c.fill(monogram,'evenodd')
    c.translate(16,6)
  }
  c.restore()
  number(339,374,101,46)
  // The lower strip of the atlas is a stitched, raised sleeve badge.
  c.save()
  c.translate(256,576)
  c.scale(3.84,.91)
  sleeveBadge(c)
  c.restore()
  return canvas
}

// The badge is symmetric so it reads from either box in both renderers.
export function sleeveBadge(c){
  const shield=new Path2D('M0 -57 L49 -39 L46 14 Q38 39 0 60 Q-38 39 -46 14 L-49 -39Z')
  c.lineJoin='round'
  c.lineWidth=8
  c.strokeStyle='#091738'
  c.stroke(shield)
  c.fillStyle=navy
  c.fill(shield)
  c.strokeStyle=ivory
  c.lineWidth=4
  c.stroke(shield)
  c.strokeStyle='#dd5643'
  c.lineWidth=6
  c.stroke(new Path2D('M-37 9Q-30 31 0 47Q30 31 37 9'))
  c.strokeStyle='#edc496'
  c.setLineDash([2.6,2.6])
  c.lineWidth=1.45
  c.stroke(new Path2D('M-41 13Q-30 36 0 51Q30 36 41 13'))
  c.setLineDash([])
  c.fillStyle=ivory
  c.fill(new Path2D('M0 -39L8 -16L34 -16L13 -1L21 23L0 8L-21 23L-13 -1L-34 -16L-8 -16Z'))
}
