// Persistent, instanced Cesium/WebGL footprint renderer (3D).
// Tested against the pinned CesiumJS 1.127 renderer API.
import {footprint,R} from '../model.js';
const specs=[[24,4],[40,8],[64,16]];
export const tierFor=angle=>angle<=.35?0:angle<=.8?1:2;
export function capTemplate(segments,rings){
 const vertices=[1,0,0],fill=[],outline=[];
 for(let r=1;r<=rings;r++)for(let i=0;i<segments;i++){
  const a=2*Math.PI*i/segments;vertices.push(Math.cos(a),Math.sin(a),r/rings);
  if(r===rings)outline.push(1+(r-1)*segments+i);
 }
 outline.push(outline[0]);
 for(let i=0;i<segments;i++){
  const j=(i+1)%segments;fill.push(0,1+i,1+j);
  for(let r=1;r<rings;r++){const a=1+(r-1)*segments+i,b=1+(r-1)*segments+j,c=a+segments,d=b+segments;fill.push(a,c,b,b,c,d);}
 }
 return {vertices:new Float32Array(vertices),fill:new Uint16Array(fill),outline:new Uint16Array(outline)};
}
export function instanceRecord(q,mask,color,density=1){
 const g=q?.geo;if(!g||!Number.isFinite(g.height)||g.height<=0||!Number.isFinite(g.latitude)||!Number.isFinite(g.longitude))return null;
 const angle=footprint(g.height,mask);if(!(angle>0&&Number.isFinite(angle)))return null;
 const c=Math.cos(g.latitude),x=c*Math.cos(g.longitude),y=c*Math.sin(g.longitude),z=Math.sin(g.latitude);
 const vel=q.ecefVelocity||{x:0,y:0,z:0},radial=x*vel.x+y*vel.y+z*vel.z,r=R+g.height;
 const cos=Math.cos(mask*Math.PI/180),factor=R/r*cos;
 const rate=R*cos*radial/(r*r*Math.sqrt(Math.max(1e-12,1-factor*factor)));
 return [x,y,z,angle,(vel.x-radial*x)/r,(vel.y-radial*y)/r,(vel.z-radial*z)/r,rate,color.red,color.green,color.blue,1/Math.max(1,density)];
}
export const densityFactor=(count,angle)=>Math.max(1,count*(1-Math.cos(angle))/10);
export function packFootprints(entries){
 const data=[[],[],[]];for(const e of entries){const a=instanceRecord(e.q,e.mask,e.color,e.density);if(a)data[tierFor(a[3])].push(...a);}
 return data.map(x=>new Float32Array(x));
}
const VS=`
in vec3 a_mesh;
in vec4 a_center;
in vec4 a_rate;
in vec4 a_color;
uniform float u_dt;
out vec4 v_color;
void main(){
 vec3 n=normalize(a_center.xyz+a_rate.xyz*u_dt);
 vec3 ref=abs(n.z)>.99?vec3(1.,0.,0.):vec3(0.,0.,1.);
 vec3 east=normalize(cross(ref,n)),north=cross(n,east);
 float a=clamp(a_center.w+a_rate.w*u_dt,.00001,1.56)*a_mesh.z;
 vec3 normal=normalize(n*cos(a)+(east*a_mesh.x+north*a_mesh.y)*sin(a));
 // WGS84 surface from geodetic normal, with small altitude to avoid depth fighting.
 vec3 k=vec3(1.,1.,0.9933056200098587)*normal;
 vec3 p=6378137.*k/sqrt(dot(k,normal))+25000.*normal;
 gl_Position=czm_modelViewProjection*vec4(p,1.);
 v_color=a_color;
 czm_vertexLogDepth();
}`;
const FS=`
in vec4 v_color;
uniform float u_alpha;
uniform float u_outline;
void main(){
 float a=u_outline>.5 ? .9*sqrt(v_color.a) : u_alpha*v_color.a;
 out_FragColor=vec4(v_color.rgb,a);
 czm_writeLogDepth();
}`;
export function footprintGpuLayer(C,v,earth,$){
 let destroyed=false,time=null,packed=[new Float32Array(),new Float32Array(),new Float32Array()],dirty=true;
 const batches=specs.map(([s,r])=>({mesh:capTemplate(s,r),capacity:0,count:0}));
 let shader=null,renderState=null,dt=0,alpha=.13;
 const matrix=new C.Matrix4(),rotation=new C.Matrix3(),bounds=new C.BoundingSphere(C.Cartesian3.ZERO,6410000);
 function dispose(b){if(b.fillVA)b.fillVA.destroy();if(b.lineVA)b.lineVA.destroy();if(b.instances)b.instances.destroy();if(b.meshBuffer)b.meshBuffer.destroy();b.fillVA=b.lineVA=b.instances=b.meshBuffer=null;b.capacity=0;}
 function create(b,context,count){
  dispose(b);b.capacity=2**Math.ceil(Math.log2(Math.max(1,count)));
  b.instances=C.Buffer.createVertexBuffer({context,sizeInBytes:b.capacity*48,usage:C.BufferUsage.DYNAMIC_DRAW});b.instances.vertexArrayDestroyable=false;
  b.meshBuffer=C.Buffer.createVertexBuffer({context,typedArray:b.mesh.vertices,usage:C.BufferUsage.STATIC_DRAW});b.meshBuffer.vertexArrayDestroyable=false;
  const attributes=[{index:0,vertexBuffer:b.meshBuffer,componentsPerAttribute:3,componentDatatype:C.ComponentDatatype.FLOAT},...Array.from({length:3},(_,i)=>({index:i+1,vertexBuffer:b.instances,componentsPerAttribute:4,componentDatatype:C.ComponentDatatype.FLOAT,offsetInBytes:i*16,strideInBytes:48,instanceDivisor:1}))];
  function command(indices,primitiveType,outline){
   const indexBuffer=C.Buffer.createIndexBuffer({context,typedArray:indices,usage:C.BufferUsage.STATIC_DRAW,indexDatatype:C.IndexDatatype.UNSIGNED_SHORT});
   const va=new C.VertexArray({context,attributes,indexBuffer});
   const cmd=new C.DrawCommand({vertexArray:va,primitiveType,count:indices.length,instanceCount:count,shaderProgram:shader,renderState,uniformMap:{u_dt:()=>dt,u_alpha:()=>alpha,u_outline:()=>outline},modelMatrix:matrix,boundingVolume:bounds,cull:false,pass:C.Pass.TRANSLUCENT,owner:layer});
   return [va,cmd];
  }
  [b.fillVA,b.fill]=command(b.mesh.fill,C.PrimitiveType.TRIANGLES,0);
  [b.lineVA,b.line]=command(b.mesh.outline,C.PrimitiveType.LINE_STRIP,1);
 }
 const layer={
  set(entries,date){packed=packFootprints(entries);time=+date;dirty=true;},
 setPacked(arrays,date){packed=arrays;time=+date;dirty=true;},
  clear(){packed=[new Float32Array(),new Float32Array(),new Float32Array()];dirty=true;},
  get count(){return packed.reduce((n,p)=>n+p.length/12,0);},
  get drawnCount(){return batches.reduce((n,b)=>n+b.count,0);},
  update(fs){
   if(!fs.passes.render||fs.mode!==C.SceneMode.SCENE3D||!$('coverage').checked)return;
   if(!fs.context.instancedArrays)throw Error('WebGL instanced arrays unavailable; use a WebGL2-capable browser');
   if(!shader){shader=C.ShaderProgram.fromCache({context:fs.context,vertexShaderSource:VS,fragmentShaderSource:FS,attributeLocations:{a_mesh:0,a_center:1,a_rate:2,a_color:3}});renderState=C.RenderState.fromCache({depthTest:{enabled:true},depthMask:false,blending:C.BlendingState.ALPHA_BLEND});}
   if(dirty){for(let i=0;i<batches.length;i++){const b=batches[i],p=packed[i],count=p.length/12;b.count=count;if(!count)continue;if(b.capacity<count)create(b,fs.context,count);b.instances.copyFromArrayView(p);b.fill.instanceCount=b.line.instanceCount=count;}dirty=false;}
   // Sample-and-predict only for drawing; no alteration of SGP4/LOS results.
   dt=time==null?0:Math.max(-15,Math.min(15,(+C.JulianDate.toDate(fs.time)-time)/1000));
   alpha=Number($('coverageAlpha').value)/100;
   if(earth.space()){C.Matrix3.transpose(C.Transforms.computeTemeToPseudoFixedMatrix(fs.time),rotation);C.Matrix4.fromRotationTranslation(rotation,C.Cartesian3.ZERO,matrix);}else C.Matrix4.clone(C.Matrix4.IDENTITY,matrix);
   for(const b of batches){if(!b.count)continue;if(alpha>0)fs.commandList.push(b.fill);if($('coverageOutline').checked)fs.commandList.push(b.line);}
  },
  isDestroyed(){return destroyed;},
  destroy(){for(const b of batches)dispose(b);if(shader)shader.destroy();destroyed=true;}
 };
 v.scene.primitives.add(layer);return layer;
}
