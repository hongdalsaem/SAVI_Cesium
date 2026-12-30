import {predictionSeconds} from '../simulation/networkCadence.js';
// One native GPU draw per active commercial network. Three buffer slots
// avoid writing into the same buffer the previous GPU frame may still read.
const VS=`
in vec3 a_position;
in vec3 a_velocity;
uniform float u_size;
uniform float u_dt;
void main(){
 vec3 r=a_position,v=a_velocity;
 float h=.5*u_dt*u_dt,omega=7.292115e-5,rad=length(r);
 float k=-3.986004418e14/(rad*rad*rad);
 vec3 a=k*r+vec3(2.*omega*v.y+omega*omega*r.x,-2.*omega*v.x+omega*omega*r.y,0.);
 vec3 p=r+v*u_dt+a*h;
 gl_Position=czm_modelViewProjection*vec4(p,1.);
 gl_PointSize=max(1.,u_size*czm_pixelRatio);
 czm_vertexLogDepth();
}`;
const FS=`
uniform vec4 u_color;
void main(){
 vec2 p=gl_PointCoord*2.-1.;
 if(dot(p,p)>1.)discard;
 out_FragColor=u_color;
 czm_writeLogDepth();
}`;
export function networkPointLayer(C,v,earth,$){
 const batches=new Map(),matrix=new C.Matrix4(),rotation=new C.Matrix3();
 let shader=null,destroyed=false,uploads=0,uploadMs=0,fallbackUpdates=0,bufferRotations=0,bytes=0;
 const fallback=v.scene.primitives.add(new C.PointPrimitiveCollection());fallback.show=false;
 let fallbackDirty=true,lastPolicy='all';
 const policy=()=>$('networkPoints')?.value||'all';
 const visible=b=>policy()==='all'||(policy()==='fast'&&!b.bulk);
 function dispose(b){for(const slot of b.slots||[])slot?.va.destroy();b.slots=[];b.slot=-1;}
 function clear(){for(const b of batches.values())dispose(b);batches.clear();if(!fallback.isDestroyed()){fallback.removeAll();fallback.show=false;}fallbackDirty=true;}
 function syncFallback(){
  const mode=v.scene.mode,p=policy(),show=p!=='none'&&mode!==C.SceneMode.SCENE3D&&mode!==C.SceneMode.MORPHING&&!earth.space();
  if(p!==lastPolicy){lastPolicy=p;fallbackDirty=true;}
  fallback.show=show;if(!show||!fallbackDirty)return;
  fallback.removeAll();
  for(const b of batches.values())if(b.show&&b.vertices&&visible(b)){
   const a=b.vertices;for(let i=0;i<a.length;i+=3)fallback.add({position:new C.Cartesian3(a[i],a[i+1],a[i+2]),color:b.color,pixelSize:b.size});
  }
  fallbackUpdates++;fallbackDirty=false;
 }
 function createSlot(C,context,capacity){
  const position=C.Buffer.createVertexBuffer({context,sizeInBytes:capacity,usage:C.BufferUsage.DYNAMIC_DRAW}),velocity=C.Buffer.createVertexBuffer({context,sizeInBytes:capacity,usage:C.BufferUsage.DYNAMIC_DRAW});
  const va=new C.VertexArray({context,attributes:[{index:0,vertexBuffer:position,componentsPerAttribute:3,componentDatatype:C.ComponentDatatype.FLOAT},{index:1,vertexBuffer:velocity,componentsPerAttribute:3,componentDatatype:C.ComponentDatatype.FLOAT}]});
  return {position,velocity,va};
 }
 const layer={
  set(id,data,color,size,ms){
   let b=batches.get(id);if(!b){b={show:true,capacity:0,slots:[],slot:-1,bounds:new C.BoundingSphere(C.Cartesian3.ZERO,1)};batches.set(id,b);}
   b.vertices=data.vertices;b.velocities=data.velocities;b.radius=data.radius;b.color=color;b.size=size;b.bulk=size===3;b.ms=ms;b.show=true;b.dirty=true;fallbackDirty=true;
  },
  hide(id){const b=batches.get(id);if(b?.show){b.show=false;fallbackDirty=true;}},
  clear,syncFallback,
  stats:()=>({points:[...batches.values()].reduce((n,b)=>n+(b.show?b.vertices.length/3:0),0),batches:[...batches.values()].filter(b=>b.show&&b.vertices.length).length,uploads,uploadMs,fallbackUpdates,bufferRotations,bytes,drawing:policy()!=='none',pointPolicy:policy(),renderedPoints:[...batches.values()].reduce((n,b)=>n+(b.show&&visible(b)?b.vertices.length/3:0),0)}),
  update(fs){
   if(!fs.passes.render||fs.mode!==C.SceneMode.SCENE3D||policy()==='none')return;
   if(earth.space()){C.Matrix3.transpose(C.Transforms.computeTemeToPseudoFixedMatrix(fs.time),rotation);C.Matrix4.fromRotationTranslation(rotation,C.Cartesian3.ZERO,matrix);}else C.Matrix4.clone(C.Matrix4.IDENTITY,matrix);
   const context=fs.context,start=performance.now(),ms=+C.JulianDate.toDate(fs.time),smooth=$('networkMotion')?.value!=='exact';let uploaded=false;
   for(const b of batches.values()){
    if(!b.show||!b.vertices.length||!visible(b))continue;
    b.dt=predictionSeconds(ms,b.ms,smooth);
    if(!shader)shader=C.ShaderProgram.fromCache({context,vertexShaderSource:VS,fragmentShaderSource:FS,attributeLocations:{a_position:0,a_velocity:1}});
    if(!b.slots.length||b.capacity<b.vertices.byteLength){
     dispose(b);b.capacity=2**Math.ceil(Math.log2(Math.max(1024,b.vertices.byteLength)));
     b.slots=Array.from({length:3},()=>createSlot(C,context,b.capacity));
     b.cmd=new C.DrawCommand({vertexArray:b.slots[0].va,primitiveType:C.PrimitiveType.POINTS,shaderProgram:shader,
      uniformMap:{u_color:()=>b.color,u_size:()=>b.size,u_dt:()=>b.dt},modelMatrix:matrix,boundingVolume:b.bounds,
      renderState:C.RenderState.fromCache({depthTest:{enabled:true},depthMask:true}),cull:false,occlude:false,pass:C.Pass.OPAQUE,owner:layer});b.dirty=true;
    }
    if(b.dirty){
     b.slot=(b.slot+1)%b.slots.length;const slot=b.slots[b.slot];slot.position.copyFromArrayView(b.vertices);slot.velocity.copyFromArrayView(b.velocities);
     b.cmd.vertexArray=slot.va;b.cmd.count=b.vertices.length/3;b.bounds.radius=b.radius+600000;b.dirty=false;uploads++;bufferRotations++;bytes+=b.vertices.byteLength+b.velocities.byteLength;uploaded=true;
    }
    fs.commandList.push(b.cmd);
   }
   if(uploaded)uploadMs=performance.now()-start;
  },
  isDestroyed(){return destroyed;},destroy(){clear();shader?.destroy();if(!fallback.isDestroyed()&&v.scene.primitives.contains(fallback))v.scene.primitives.remove(fallback);destroyed=true;}
 };
 v.scene.primitives.add(layer);v.scene.preUpdate.addEventListener(syncFallback);return layer;
}
