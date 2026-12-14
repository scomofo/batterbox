// Artwork units are tenths of an inch. The ear, visor, vents and number
// travel separately around the shell as the hitter tracks the pitch.
const paths = new Map()
function draw(c,shape,fill,stroke,weight=1){
  let p=shape
  if(typeof shape==='string'){
    if(!paths.has(shape))paths.set(shape,new Path2D(shape))
    p=paths.get(shape)
  }
  if(fill){c.fillStyle=fill;c.fill(p)}
  if(stroke){c.lineWidth=weight;c.strokeStyle=stroke;c.stroke(p)}
}
function oval(c,x,y,rx,ry,fill,a=0){
  c.beginPath()
  c.ellipse(x,y,rx,ry,a,0,Math.PI*2)
  c.fillStyle=fill
  c.fill()
}
function tint(g,stops){
  for(const [t,color] of stops)g.addColorStop(t,color)
  return g
}

function face(c,f,s){
  // The near cheek occludes the profile as the chin turns away.
  c.save()
  c.translate(28*s,0)
  c.scale(Math.max(.01,f),.63+.37*f)
  const skin=tint(c.createRadialGradient(26,10,1,26,10,42),
    [[0,'#bd7243'],[.27,'#885039'],[.58,'#572c28'],[1,'#251421']])
  draw(c,'M-23 -8L32 -20Q38 -14 35 -5L34 -1L40 8Q41 11 35 11L35 14L36 16L34 18L35 20L34 23Q37 31 31 34Q24 37 11 32L-13 22Z',skin,'#221422',1)
  draw(c,'M32 1L39 8L34 9L29 7Z','#d78e52')
  draw(c,'M27 9Q31 7 36 11L30 11Z','#331523')
  draw(c,'M28 16Q31 14 36 16L34 18L28 18Z','#6c3430')
  draw(c,'M24 17L35 17L31 19Z','#2a111b')
  draw(c,'M31 19L35 18L33 21L30 21Z','#bc6e51')
  draw(c,'M-6 5Q7 6 9 17Q14 27 28 25L34 24Q36 35 29 36Q22 38 7 32L-12 25Z','#17111bd9')
  draw(c,'M13 -5Q23 -13 34 -7L35 1L24 7L12 2Z','#30171faa')
  draw(c,'M14 -5Q24 -11 34 -7L35 -3Q30 -6 14 -5Z','#120e17')
  draw(c,'M21 0Q27 -3 31 -1L29 2Z','#e1ba8c')
  oval(c,29,0,1.65,2,'#100f14')
  draw(c,'M20 5L31 4L30 7L21 8Z','#211623')
  draw(c,'M-28 -14L35 -23L35 -2L23 -4L3 6Z','#100d218c')
  c.restore()
}

function guard(c,x,f){
  c.save()
  c.translate(x,0)
  c.scale(.21+.79*f,1)
  draw(c,'M-15 -7L15 -12L15 20Q14 29 2 31Q-13 30 -16 16Z','#080c16')
  const gloss=tint(c.createLinearGradient(-17,-11,12,20),[[0,'#627fa8'],[.18,'#253e75'],[.42,'#111f43'],[.8,'#070d24'],[1,'#1c2b41']])
  draw(c,'M-19 -10Q-14 -17 7 -17L18 -12Q13 -4 14 13L13 21Q7 29 -4 26Q-13 23 -15 8Z',gloss,'#0b1328',1.2)
  draw(c,'M-16 -7Q-11 -12 9 -13L4 -10Q-11 -8 -13 -1L-8 19Q-14 14 -16 -7Z','#94b0d562')
  oval(c,-1,5,8,9,'#34456a')
  oval(c,-1,4,7.7,8.4,'#050913')
  oval(c,-1,4,5.3,6.1,'#1d1a27')
  oval(c,-2,3,4.1,5.2,'#08080e')
  oval(c,7,18,2.2,2.1,'#394866')
  oval(c,7,17,1.4,1.4,'#adc6d6')
  c.restore()
}

function shell(c,f,s,mirror){
  const width=39+4*f
  // A curved bill recedes behind the crown instead of reversing its slope.
  c.save()
  c.scale(f+.24*s,1)
  draw(c,'M21 -21Q51 -22 71 -12L73 -9Q54 -10 28 -9Z','#060e1c')
  draw(c,'M23 -22Q47 -25 70 -15L74 -11Q52 -15 24 -13Z','#1c3159','#132549',1)
  draw(c,'M28 -23Q55 -23 70 -14Q52 -19 26 -21Z','#94acd1')
  c.restore()
  c.save()
  c.scale(width/43,1)
  const edge=new Path2D('M-42 3C-52 -34 -23 -58 9 -52Q41 -48 43 -16L42 -12Q32 -11 26 -6L16 1L9 12Q-7 19 -36 16Q-42 15 -42 3Z')
  const enamel=tint(c.createRadialGradient(-21,-41,1,-19,-42,66),
    [[0,'#748fba'],[.22,'#435f94'],[.46,'#233c75'],[.68,'#162b57'],[.88,'#101c3d'],[1,'#090f27']])
  draw(c,edge,enamel,'#070e20',1.5)
  c.clip(edge)
  draw(c,'M-49 -6C-36 -29 -10 -36 15 -30Q33 -26 43 -15L40 -10Q20 -20 9 -21C-11 -25 -36 -15 -44 2Z','#8eaeed24')
  draw(c,'M-42 9Q-14 -1 14 1L43 -14L45 18L-39 21Z','#07122d9c')
  draw(c,'M-46 11Q-48 -38 -11 -51L2 -53C-30 -53 -52 -30 -46 11Z','#ffd6a9')
  draw(c,'M-41 -17Q-32 -45 -8 -48Q-28 -43 -41 -17Z','#edf1ff9c')
  draw(c,'M-43 4Q-28 -1 -14 0M27 -9L43 -15',null,'#7fb5ed61',1.3)
  draw(c,'M-44 10Q-27 18 7 10Q13 9 16 3M-40 12Q-20 18 -10 15',null,'#5176a481',1.2)
  // The two banks of stadium lights track the glossy shell.
  for(let j=0;j<2;j++){
    for(let i=0;i<5;i++){
      const x=-35+i*2.7+j*58
      const y=-24+i*(j?1:-1.5)+j*4
      oval(c,x,y,1,2.4,j?'#c2ddfaa8':'#fff5d7db',j?-.5:.61)
    }
  }
  for(const d of [-1.03,-.40,.40,1.03]){
    const a=Math.acos(f)+d
    if(Math.abs(a)>=1.53)continue
    c.save()
    c.translate(30*Math.sin(a),-37+5*Math.cos(a))
    c.scale(Math.cos(a),1)
    draw(c,'M-4 -7Q-1 -10 3 -8L6 1L1 1Z','#0c1a35','#607db188',1.2)
    draw(c,'M-3 -7L2 -7L5 0L1 0Z','#040e20')
    c.restore()
  }
  if(s>.12){
    c.save()
    c.translate(-37*f,2)
    c.scale(s*(mirror?-1:1),1)
    c.globalAlpha*=Math.min(1,(s-.12)*3)
    c.font='900 14px Barlow, sans-serif'
    c.fillStyle='#d4dbe7'
    c.textAlign='center'
    c.fillText('24',0,0)
    draw(c,'M-7 3H7V8H-7Z','#afb6cf')
    draw(c,'M-6 4H0V7H-6Z','#3664b5')
    draw(c,'M1 4H6V7H1Z','#d55142')
    c.restore()
  }
  c.restore()
  guard(c,36*s-1,f)
}

export function head(c,p){
  const {head:h,neck,look,tilt,mirror}=p
  const k=h.k/10
  const yaw=Math.max(0,Math.min(Math.PI/2,look))
  const f=Math.cos(yaw),s=Math.sin(yaw)
  c.save()
  c.translate(h.x,h.y)
  c.scale(k,k)
  c.lineCap=c.lineJoin='round'
  const x=(neck.x-h.x)/k,y=(neck.y-h.y)/k
  c.save()
  c.translate(x,y)
  const n=new Path2D(`M${-x-24} ${12-y} Q-24 -12 -27 -6 Q-18 6 8 5L25 -1 Q21 -12 ${-x+19} ${13-y}Z`)
  draw(c,n,tint(c.createLinearGradient(-28,0,19,-4),[[0,'#e59b63'],[.11,'#9d5436'],[.46,'#522b2a'],[1,'#201428']]))
  draw(c,'M-29 -8C-20 2 8 8 25 -3L29 2Q12 14 -29 -2Z','#0b1b42')
  draw(c,'M-28 -3Q-7 8 20 5Q-4 11 -27 0Z','#5975a2')
  c.restore()
  c.rotate(tilt*(.32+.68*f))
  // Short hair and a shadow under the rear helmet rim.
  oval(c,-2*f,3,34,26,'#20161e')
  draw(c,'M-35 -7Q-39 7 -32 24L-27 23L-22 28L-17 27L-13 30L9 30L21 24L28 20L33 -4Z','#120f1a')
  for(let i=0;i<12;i++)oval(c,-29+i*4.7,20+7*Math.sin(Math.PI*i/11),4,3+(i%3),'#19131c')
  face(c,f,s)
  shell(c,f,s,mirror)
  c.restore()
}
