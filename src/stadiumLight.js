// Inch coordinates match the hitter's joints. Clip W is the distance to
// the eye, normalized to one at the plate. Depth testing lets the barrel,
// gloves and sleeves pass behind one another without swapping 2D layers.
const lightSpace=`
uniform float side;
vec3 stadiumKey(){return normalize(vec3(-.82*side,-1.,-.52));}
vec3 shadowPoint(vec3 p) {
  vec3 k=stadiumKey(),r=normalize(cross(k,vec3(0,1,0)));
  vec3 q=p-vec3(-32,-7,0);
  return vec3(dot(q,r),dot(q,cross(r,k)),-dot(q,k))/51.;
}`
export const depthVertex=`#version 300 es
layout(location=0) in vec3 point;
${lightSpace}
void main(){gl_Position=vec4(shadowPoint(point),1.);}`
export const depthFragment=`#version 300 es
precision highp float;
void main(){}`
export const playerVertex=`#version 300 es
layout(location=0) in vec3 point;
layout(location=1) in vec3 normal;
layout(location=2) in vec3 albedo;
layout(location=3) in float surface;
layout(location=4) in vec2 tex;
uniform vec4 box;
uniform float exposure;
uniform vec3 knobDelta,tipDelta;
out vec3 world,n,base;
out vec2 uv;
flat out int mat;
void main(){
  world=point+exposure*mix(knobDelta,tipDelta,tex.y);
  float d=1.+world.z/112.;
  vec2 xy=vec2(world.x,world.y-16.*world.z/112.);
  gl_Position=vec4((xy-box.xy*d)*box.zw,world.z/130.,d);
  n=normal;
  uv=tex;
  base=albedo;
  mat=int(surface+.5);
}`

export const playerFragment=`#version 300 es
precision highp float;
precision highp sampler2DShadow;
${lightSpace}
uniform sampler2D jersey;
uniform sampler2D barrel;
uniform sampler2DShadow depth;
uniform float exposure;
uniform vec3 head,chest,waist,elbowA,elbowB,grip;
in vec3 world,n,base;
in vec2 uv;
flat in int mat;
out vec4 color;

float visibility(vec3 normal){
  vec3 coord=shadowPoint(world+normal*.19)*.5+.5;
  if(any(greaterThan(abs(coord-.5),vec3(.49))))return 1.;
  vec2 d=vec2(.00136,.00067);
  coord.z-=.0019;
  return .25*(texture(depth,coord+vec3(d,0.))+texture(depth,coord-vec3(d,0.))+
              texture(depth,coord+vec3(-d.y,d.x,0.))+texture(depth,coord+vec3(d.y,-d.x,0.)));
}
float occlusion(vec3 p,float r,vec3 normal){
  vec3 delta=p-world;
  float inv=inversesqrt(dot(delta,delta)+.05);
  return clamp(r*r*inv*inv,0.,1.)*clamp(dot(delta,normal)*inv+.3,0.,1.);
}
float hash(vec2 q){
  vec3 p=fract(q.xyx*vec3(.1031,.1030,.0973));
  p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
}
float bank(vec3 ray,vec3 light){
  float d=clamp(dot(ray,light),0.,1.);
  return pow(d,14.)*.18+pow(d,90.)*.76;
}
void main(){
  vec3 eye=normalize(vec3(0,-16,-112)-world);
  vec3 N=normalize(n);
  if(dot(eye,N)<0.)N=-N;
  if(exposure>0.){
    float alpha=(.066-.054*exposure)*smoothstep(.27,.77,uv.y);
    color=vec4(alpha*base*(.78-.3*N.y),alpha);
    return;
  }
  float facing=max(dot(eye,N),0.);
  vec3 light=stadiumKey();
  vec3 sunset=normalize(vec3(-1.*side,-.42,1.05));
  vec3 stands=normalize(vec3(.96*side,-.8,.58));
  float occ=occlusion(head,4.65,N)+occlusion(chest,7.3,N)+occlusion(waist,6.3,N)
    +occlusion(elbowA,2.45,N)+occlusion(elbowB,2.45,N)+occlusion(grip,2.4,N);
  float ao=clamp(1.-.56*occ,.29,1.)*(1.-smoothstep(20.,26.2,world.y)*.27);
  float key=visibility(N)*max(0.,dot(light,N));
  float edge=pow(1.-facing,3.);
  float sun=pow(max(0.,dot(N,sunset)),1.35);
  vec3 reflectRay=reflect(-eye,N);
  vec3 fabric=base;
  vec2 local=uv;
  if(side<0.)local.x=1.-local.x;
  if(uv.x>=0. && mat==0){
    vec4 mark=texture(jersey,local);
    fabric=mix(fabric,mark.rgb,mark.a);
  }
  if(mat==6){
    // Long grain, varnish and two dark burn rings above the taper.
    float ax=uv.y;
    float grain=uv.x*128.+sin(uv.x*17.+ax*4.)*1.9+.54*sin(ax*16.+uv.x*15.);
    fabric*=1.+.054*sin(grain)+.034*sin(2.74*grain+ax*7.);
    float rings=min(abs(ax-.539),abs(ax-.557));
    fabric*=mix(.17,1.,smoothstep(.003,.007,rings));
    vec4 stamp=texture(barrel,local);
    fabric=mix(fabric,stamp.rgb,stamp.a);
  }
  vec3 ambient=mix(vec3(.19,.115,.088),vec3(.30,.40,.60),clamp(.46-.63*N.y,0.,1.));
  vec3 diffuse=ambient*ao+vec3(.88,.81,.73)*key+
    vec3(1.4,.70,.22)*sun*ao+vec3(.36,.48,.68)*max(dot(N,stands),0.)*ao;
  vec3 lit=fabric*fabric*diffuse;
  float gloss=mat==3?.65:mat==4?.8:mat==6?.14:mat==1?.065:mat==2?.075:mat==0?.019:.035;
  vec3 spec=vec3(1.,.89,.74)*bank(reflectRay,light)*key+
            vec3(.51,.72,1.)*bank(reflectRay,stands)*ao+
            vec3(1.,.49,.14)*bank(reflectRay,sunset)*ao;
  lit+=spec*gloss;
  // Low warm light from the left-field roof and cooler lights opposite.
  lit+=ao*edge*(sun*vec3(.92,.41,.11)+max(dot(N,stands),0.)*vec3(.11,.19,.34));
  if(mat==3||mat==4){
    // The helmet reflects the sky, the dark bowl and two banks of lamps.
    float sky=smoothstep(-.06,.44,-reflectRay.y);
    float lights=smoothstep(.94,.995,abs(sin(atan(reflectRay.z,reflectRay.x)*46.)));
    float band=exp(-1600.*pow(abs(reflectRay.y+.255),2.));
    lit+=ao*(.036+edge*.32)*(vec3(.39,.57,.91)*sky+
      vec3(1.,.81,.62)*band*(.45+lights*3.));
  }
  if(mat==1)lit+=vec3(.082,.018,.009)*sun+vec3(.026,.009,.004)*ao;
  vec3 srgb=sqrt(max(lit,vec3(.0)));
  srgb-=max(vec3(0.),srgb-.85)*.4;
  // Fine, fixed material grain to avoid a plastic sheen on cloth.
  float grain=hash(floor(gl_FragCoord.xy))-.5;
  if(uv.x>=0. && mat==0)grain=hash(floor(uv*vec2(378,681)))-.5;
  srgb+=grain*(mat==0?.038:.015);
  color=vec4(srgb,1.);
}`
