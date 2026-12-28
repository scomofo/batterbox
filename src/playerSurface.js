// A small seamless normal/roughness map shared by all player poses. The
// raised Vs run along each column of stitches. The alpha channel holds
// softer, irregular grain for leather, skin and painted surfaces.
export function playerSurface(size=128){
  const field=new Float32Array(size*size)
  const out=new Uint8Array(size*size*4)
  let seed=471
  const noise=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296-.5)
  const wrap=x=>(x+size)%size
  const at=(x,y)=>field[wrap(y)*size+wrap(x)]
  const byte=n=>Math.max(0,Math.min(255,Math.round(128+127*n)))
  const tau=2*Math.PI
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=y*size+x
    const u=x*24/size,v=y*16/size
    const loop=Math.abs(u-Math.round(u))
    const height=Math.sin(tau*(v-.82*loop))*.58+.25*Math.cos(u*tau)
    field[i]=height+noise()*.3
    // Keep the knit visible on light trousers without the much stronger
    // random variation used for leather and stubble in the alpha channel.
    out[i*4+2]=byte(.56*height+.14*noise())
    out[i*4+3]=byte(noise()*1.25+.24*Math.sin(x*tau/16+Math.sin(y*tau/8))+
      .15*Math.cos((x+2*y)*tau/32))
  }
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=4*(y*size+x)
    out[i]=byte(.69*(at(x-1,y)-at(x+1,y)))
    out[i+1]=byte(.8*(at(x,y-1)-at(x,y+1)))
  }
  return out
}

// The pitcher's software renderer samples the same repeating surface
// as the hitter. A continuous lookup avoids crawling across thread rows
// during delivery close-ups. Coordinates are texels on the 128px map.
export function surfaceSample(map,x,y,channel){
  const a=Math.floor(x),b=Math.floor(y)
  const top=(b&127)*512+channel,bottom=((b+1)&127)*512+channel
  const left=(a&127)*4,right=((a+1)&127)*4
  const dx=x-a,dy=y-b
  return (1-dy)*((1-dx)*map[top+left]+dx*map[top+right])+
    dy*((1-dx)*map[bottom+left]+dx*map[bottom+right])
}
