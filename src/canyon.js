import { randomStream } from './harbor.js'

// A dry river valley framed by stepped sandstone and two copper canopies.
// Paint the static bowl once at the same scale as the other panoramas.
export function paintCanyon(c,night){
  const rand=randomStream(5326)
  const choose=(day,dark)=>night?dark:day
  const rect=(x,y,w,h,ink)=>{c.fillStyle=ink;c.fillRect(x,y,w,h)}
  function polygon(points,ink){
    c.beginPath()
    for(const [x,y] of points)c.lineTo(x,y)
    c.fillStyle=ink;c.fill()
  }
  function gradient(y,end,colors){
    const g=c.createLinearGradient(0,y,0,end)
    colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color))
    return g
  }
  function glow(x,y,r,gold){
    const g=c.createRadialGradient(x,y,0,x,y,r)
    g.addColorStop(0,gold)
    g.addColorStop(1,gold.slice(0,7)+'00')
    rect(x-r,y-r,r*2,r*2,g)
  }
  c.save()
  rect(0,0,1672,451,gradient(0,307,night?
    ['#071332','#152552','#434273','#915578']:['#244880','#a9699d','#f97d66','#ffbe67','#ffedb4']))
  if(night){
    // Keep the canyon and the fan seating identical after nightfall.
    const star=randomStream(814)
    for(let i=0;i<480;i++){
      const s=.35+star()*1.3
      rect(star()*1672,star()*268,s,s,'#c0eeffad')
    }
  }
  // Streaks of cirrus high over the valley.
  for(let i=0;i<110;i++){
    const x=rand()*1900-140,y=rand()*162+43,w=38+rand()*310
    for(let j=0;j<12;j++){
      const v=y+rand()*8,u=x+(rand()-.5)*44
      polygon([[u,v],[u+w*.41,v+4],[u+w,v+3],[u+w*.24,v+rand()*7]],
        choose('#ffcf850c','#bba4e30a'))
    }
  }
  const sun=night?[722,141,16]:[715,216,38]
  glow(sun[0],sun[1],206,choose('#ffbb62ff','#a0b3fa61'))
  glow(sun[0],sun[1],78,choose('#fff37bdd','#e1fcff84'))
  c.beginPath();c.arc(...sun,0,2*Math.PI);c.fillStyle=night?'#ebfbff':'#fffdd7';c.fill()

  // Eroded spires behind the nearer buttes. Dim with distance, picking up
  // the golden haze just above the desert floor.
  function ridge(y,color,grain){
    const line=[]
    let v=0
    for(let x=-2;x<=1674;x+=2){
      v=v*.96+grain*(rand()-.5)
      line.push([x,y+v+17*Math.sin(.012*x+y)+6*Math.sin(.034*x)])
    }
    polygon([...line,[1674,425],[-2,425]],color)
  }
  ridge(243,choose('#e58d6d','#694875'),3.3)
  ridge(268,choose('#ce6862','#573a69'),4)
  function mesa(x,y,w,h){
    c.save();c.translate(x,y);c.scale(w/100,h/100)
    const top=w>300?[[29,42],[30,9],[36,7],[40,1],[56,0],[67,2],[68,35],[71,39]]:
      h>w?[[30,42],[34,40],[36,13],[44,13],[45,0],[56,1],[58,5],[63,6],[67,41]]:
      [[32,42],[35,39],[37,12],[41,12],[42,2],[45,0],[55,1],[56,10],[61,11],[62,39],[66,44]]
    const ledges=[[0,100],[16,89],[27,77],[30,72],...top,[68,67],[73,71],[81,86],[100,100]]
    const edge=[]
    for(let i=1;i<ledges.length;i++){
      const [a,b]=ledges[i-1],[u,v]=ledges[i]
      const steps=Math.ceil(Math.hypot(u-a,v-b)*1.08)
      for(let n=0;n<steps;n++)edge.push([a+(u-a)*n/steps+rand()*.65,b+(v-b)*n/steps+rand()*.88])
    }
    polygon(edge,gradient(0,100,night?['#161b43','#38295b','#523763']:['#6b3354','#ac4653','#ca6252']))
    // Two lit faces flank the sun, with thin ledges interrupting the light.
    c.save()
    if(x+w/2<715){c.translate(100,0);c.scale(-1,1)}
    const lit=choose('#f19356','#786697')
    if(w>300)polygon([[28,47],[30,9],[36,7],[39,3],[43,3],[40,40],[31,55]],choose('#e77b47','#625481'))
    polygon([[0,100],[16,89],[27,77],[30,72],[32,42],[35,39],[37,12],[41,12],
      [42,2],[45,0],[51,1],[48,4],[48,13],[46,15],[46,45],[44,47],[44,70],
      [52,82],[44,80],[51,100]],lit)
    polygon([[38,15],[44,13],[40,52],[36,62]],choose('#ae4653','#39325d'))
    polygon([[57,15],[61,14],[62,39],[60,46]],choose('#c75241','#3b356d'))
    polygon([[31,70],[40,66],[39,50],[45,78],[27,88]],choose('#d9613f','#433363'))
    for(let i=0;i<165;i++){
      const left=rand()<.55,px=left?37+rand()*9:47+rand()*13,py=13+rand()*59
      rect(px,py,.15+rand()*.82,2+rand()*10,left?choose('#ffe38729','#a590c530'):'#31162b33')
    }
    for(const [y,x,r] of [[12,37,24],[41,33,31],[49,33,32],[68,31,36],[74,29,45]]){
      rect(x,y+.4,r,1.9,'#10143248');rect(x,y,r,.85,choose('#ffb06e85','#bba5d750'))
    }
    // Alternating hard and soft strata run laterally across each butte.
    const veins=randomStream(x)
    for(let i=0;i<120;i++){
      const y=14+veins()*63,extent=y<45?11:15
      const left=50-extent+veins()*(extent+2)
      rect(left,y,(50+extent-left)*veins(),veins()*.47+.09,i%3?'#32072a3d':'#ffc38657')
    }
    c.restore()
    c.restore()
  }
  for(const args of [[52,169,412,143],[528,191,115,130],[318,105,257,218],
    [1088,189,306,133],[909,140,245,185],[1093,102,115,219],[1280,192,422,145]]){
    mesa(...args)
  }
  ridge(308,choose('#82374d','#302344'),3)
  ridge(329,choose('#562a43','#1d1d3a'),3.5)
  ridge(356,choose('#392337','#14162c'),3)
  for(let i=0;i<1020;i++){
    const x=rand()*1672,y=305+rand()*50+Math.sin(x*.009)*6
    if(x%161<31)continue
    rect(x,y,1+rand()*2,1.5,rand()<.23?'#b0dada8c':choose('#ffa152bb','#ffc566dd'))
  }
  function cactus(x,y,h){
    const s=h/60
    c.save();c.translate(x,y);c.scale(s,s)
    c.lineCap='round'
    c.strokeStyle=choose('#291f2c','#101529')
    c.beginPath();c.moveTo(0,4);c.lineTo(0,-60);c.lineWidth=7;c.stroke()
    for(const side of [-1,1]){
      const top=12+rand()*14
      c.beginPath();c.moveTo(0,-top);c.quadraticCurveTo(side*14,-top,side*14,-top-10)
      c.lineTo(side*14,-top-21);c.lineWidth=5.6;c.stroke()
    }
    rect(2,-59,.9,35,choose('#ff9d55b3','#59589d80'))
    c.restore()
  }
  for(const [x,h] of [[470,53],[525,100],[578,50],[649,68],[1016,59],[1120,88],[1176,46]]){
    cactus(x,373,h)
  }

  // Stacked spectator terraces and warm, shaded concourse boxes.
  const shirts=['#2d2344','#393963','#ad4841','#bf9a80','#316273','#535887','#925445']
  for(let side=0;side<2;side++){
    c.save()
    if(side){c.translate(1672,0);c.scale(-1,1)}
    const rim=x=>212+x*.51-x*x*.00032
    const bank=x=>Math.min(382,rim(x))
    const steel=choose('#552937','#281b33')
    const copper=choose('#ec7f46','#b66056')
    const path=[]
    for(let x=0;x<=838;x+=2)path.push([x,bank(x)])
    polygon([...path,[838,451],[0,451]],'#131c31')
    for(let j=0;j<20;j++){
      const row=j*3+313
      for(let x=0;x<=836;x+=2.85+rand()){
        const y=row-Math.max(0,210-x)*.19+rand()*1.2
        if(y<bank(x)+10||x%67<6)continue
        rect(x,y,3,3,shirts[Math.floor(rand()*shirts.length)])
        rect(x+.5,y-1.4,1.7,1.4,'#e2c0a789')
      }
    }
    const aisle=x=>350+Math.min(42,56*Math.sin(x*.0025))
    for(let x=0;x<836;x+=2){
      const y=aisle(x)
      rect(x,y,2,15,steel)
      rect(x,y,2,1,copper)
      rect(x,y+2,2,6,x%66<6?'#ffda94':'#bd502e')
      rect(x,y+10,2,5,x%13<11?'#ffe59c90':'#161224')
      if(x<480){
        const u=rim(x),curb=x>377?1:14
        rect(x,u-7,2,curb+6,'#321a2b')
        rect(x,u-7,2,2,'#ffba6c')
        rect(x,u-4,2,3,copper)
        if(x%8<3)rect(x,u+3,2,1,'#ffcc82')
      }
    }
    // Cantilevered copper sails, steel spine, and the light bridges.
    for(const [a,b] of [[0,137],[139,267],[269,382],[384,466]]){
      const u=rim(a),v=rim(b)
      polygon([[a,u-8],[a,u-49],[b,v-9]],steel)
      polygon([[a,u-49],[b,v-9],[a+14,u-41]],copper)
      polygon([[a,u-8],[a+9,u-34],[b,v-9]],choose('#ad4738','#652e4f'))
      rect(a,u-49,3,66,steel)
    }
    for(let j=0;j<18;j++)for(let x=0;x<=836;x+=2.8+rand()){
      const y=aisle(x)+19+(432-aisle(x))*j/18+rand()*1.9
      if(x%77<6||y>448)continue
      rect(x,y,3,3,shirts[Math.floor(rand()*shirts.length)])
      rect(x+.4,y-1.5,2,1.6,'#cda795a1')
    }
    for(const [x,y,w] of [[31,96,152],[287,192,96]]){
      for(const u of [x+16,x+w-19]){
        rect(u,y+21,7,bank(u)-y-24,'#14172a')
        rect(u+1,y+22,1.6,bank(u)-y-25,'#997381')
      }
      c.save();c.translate(x,y);c.rotate(.24)
      rect(0,0,w,44,'#1c263c')
      rect(0,44,w,2,'#ff9952')
      for(let i=5;i<w-3;i+=9)for(let j=7;j<44;j+=10)rect(i,j,6,6,'#fffdea')
      c.globalCompositeOperation='lighter'
      for(let i=15;i<w;i+=30){
        glow(i,22,68,'#83bde98c')
        glow(i,22,20,'#d8f1ffc0')
      }
      c.restore()
    }
    c.restore()
  }
  rect(0,411,1672,36,night?'#10122e66':'#0f183950')
  rect(0,447,1672,4,'#ffb653')
  rect(685,355,302,96,'#11182a')
  for(let x=687;x<986;x+=18)rect(x,355,1,96,'#060e1e')
  rect(682,353,308,4,'#e18149')
  c.restore()
}
