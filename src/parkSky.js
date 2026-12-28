import { randomStream } from './harbor.js'

// Drift in panorama coordinates. The shadow moves east across the field
// with the same cloud, displaced away from the setting sun.
export function outdoorLight(seconds,venue,night){
  const drift=(seconds*13+478)%2250
  const west=venue!=='Harbor'
  const dusk=(1-Math.cos(seconds*.043))*.5
  return {
    x:drift-290,shade:drift-290+(west?255:-255),
    reach:94+dusk*82,angle:west?1:-1,
    veil:night?.09+.13*dusk:.04+.23*dusk,
  }
}

// Paint a translucent bank at half resolution. The same wisps can then
// scroll over the sky without resampling noise for every spectator frame.
function cloudBank(){
  const strip=document.createElement('canvas')
  strip.width=456;strip.height=80
  const c=strip.getContext('2d')
  const rand=randomStream(838)
  c.scale(1,.42)
  for(let i=0;i<126;i++){
    const x=77+rand()*289,r=18+rand()*56
    const y=96+26*Math.sin(.019*x)+(rand()-.5)*r*.75
    const fog=c.createRadialGradient(x,y,0,x,y,r)
    fog.addColorStop(0,'#342a5266')
    fog.addColorStop(.55,'#51345939')
    fog.addColorStop(.8,'#feb27924')
    fog.addColorStop(1,'#ffbf9600')
    c.fillStyle=fog;c.fillRect(x-r,y-r,2*r,2*r)
  }
  return strip
}
let wisps

export function skyAndShade(c,seconds,venue,weather,night){
  const {x,shade,angle,veil,reach}=outdoorLight(seconds,venue,night)
  c.save()
  c.globalAlpha=veil
  const sky=c.createLinearGradient(0,0,0,355)
  sky.addColorStop(0,'#020832')
  sky.addColorStop(.7,night?'#5076ac':'#983072')
  sky.addColorStop(1,'#130e3800')
  c.fillStyle=sky;c.fillRect(0,0,1672,355)
  c.globalAlpha=night?.21:.32
  wisps??=cloudBank()
  for(let i=-1;i<=1;i++){
    const u=x+i*2250
    if(u>=-456&&u<2128)c.drawImage(wisps,u-456,4,912,160)
    if(u>=-1353&&u<1054)c.drawImage(wisps,u+618,67,735,123)
  }
  if(!night){
    // Broken shade from clouds. The short axis lies along the camera's
    // sightline so it stays on the grass, clear of the pitching lane.
    for(let i=-1;i<=1;i++){
      const u=shade+i*2250
      if(u< -435||u>2107)continue
      c.save()
      c.translate(u,531);c.scale(1,.15)
      const cloud=c.createRadialGradient(0,0,0,0,0,435)
      cloud.addColorStop(0,'#081535')
      cloud.addColorStop(.6,'#111333b0')
      cloud.addColorStop(1,'#04163600')
      c.fillStyle=cloud;c.globalAlpha=weather==='Clear'?.26:.15
      c.fillRect(-435,-435,870,870)
      c.restore()
    }
    // Project the shade of the grandstand across the foul line. Both its
    // length and the position of the breaks in the canopy change at dusk.
    if(angle<0){c.translate(1672,0);c.scale(-1,1)}
    c.globalAlpha=weather==='Clear'?.23:.13
    const g=c.createLinearGradient(0,0,0,650)
    g.addColorStop(.71,'#040919')
    g.addColorStop(.94,'#080e22d2')
    g.addColorStop(1,'#04091900')
    c.fillStyle=g
    c.beginPath();c.moveTo(0,471);c.lineTo(386+reach,471)
    for(let i=0;i<5;i++){
      const x=386+reach-i*79,y=478+i*36
      c.lineTo(x,y)
      c.lineTo(x-18,y+2)
      c.lineTo(x-78,y+33)
    }
    c.lineTo(0,650);c.fill()
  }
  c.restore()
}
