import loadJolt from 'jolt-physics/wasm-compat'
import { BALL_RADIUS } from './physics.js'
import { profile } from './batProfile.js'

// Constructing JoltInterface registers the collision dispatch functions.
// Keep one instance for the page lifetime. No bodies, gravity or simulation
// steps are needed to query two shapes in the rotating bat frame.
function registerShapes(J){
  const settings=new J.JoltSettings()
  settings.mMaxBodies=8
  settings.mMaxBodyPairs=8
  settings.mMaxContactConstraints=8
  settings.mMaxWorkerThreads=0
  const broad=new J.BroadPhaseLayerInterfaceTable(1,1)
  const pair=new J.ObjectLayerPairFilterTable(1)
  const layer=new J.BroadPhaseLayer(0)
  broad.MapObjectToBroadPhaseLayer(0,layer)
  settings.mBroadPhaseLayerInterface=broad
  settings.mObjectLayerPairFilter=pair
  settings.mObjectVsBroadPhaseLayerFilter=new J.ObjectVsBroadPhaseLayerFilterTable(broad,1,pair,1)
  new J.JoltInterface(settings) // Owns all three tables.
  J.destroy(settings)
  J.destroy(layer)
}

function makeBat(J,zero,unit){
  const position=new J.Vec3()
  const identity=new J.Quat(0,0,0,1)
  const settings=new J.StaticCompoundShapeSettings()
  for(let i=1;i<profile.length;i++){
    const [a,ra]=profile[i-1], [b,rb]=profile[i]
    position.Set(0,(a+b)/2,0)
    // Compound settings take ownership of their child shape settings.
    settings.AddShape(position,identity,new J.TaperedCylinderShapeSettings((b-a)/2,rb,ra,0),0)
  }
  const result=settings.Create()
  if(!result.IsValid())throw new Error(result.GetError().c_str())
  const bat=new J.TransformedShape()
  bat.mShape=result.Get()
  bat.SetWorldTransform(zero,identity,unit)
  result.Clear()
  J.destroy(settings)
  J.destroy(identity)
  J.destroy(position)
  return bat
}

function setup(J){
  registerShapes(J)
  const zero=new J.RVec3(0,0,0), unit=new J.Vec3(1,1,1)
  const bat=makeBat(J,zero,unit), ball=new J.SphereShape(BALL_RADIUS)
  const settings=new J.ShapeCastSettings(), filter=new J.ShapeFilter()
  settings.mUseShrunkenShapeAndConvexRadius=true
  settings.mCollisionTolerance=1e-6 // Keep grazing impact normals stable.
  settings.mReturnDeepestPoint=true
  const collector=new J.CastShapeClosestHitCollisionCollector()
  const transform=J.RMat44.prototype.sIdentity()
  const origin=new J.RVec3(), direction=new J.Vec3()

  // X is knob to cup in the game. Jolt's tapered cylinders run along Y.
  return function castBarrel(start,end){
    origin.Set(start.y,start.x,start.z)
    direction.Set(end.y-start.y,end.x-start.x,end.z-start.z)
    transform.SetTranslation(origin)
    collector.Reset()
    // RShapeCast caches its initial bounding box on construction.
    const query=new J.RShapeCast(ball,unit,transform,direction)
    try{
      bat.CastShape(query,settings,zero,collector,filter)
    }finally{
      J.destroy(query)
    }
    if(!collector.HadHit())return null
    const hit=collector.mHit,axis=hit.mPenetrationAxis
    // The penetration axis points from the ball into the bat.
    const x=axis.GetY(),y=axis.GetX(),z=axis.GetZ(),length=Math.hypot(x,y,z)
    if(!length)return null
    return {fraction:hit.mFraction,normal:{x:-x/length,y:-y/length,z:-z/length}}
  }
}

let ready
export function initJolt(){
  if(!globalThis.WebAssembly)return Promise.reject(new Error('WebAssembly unavailable'))
  return ready??=loadJolt().then(setup)
}
