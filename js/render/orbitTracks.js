import {orbitDue,orbitDescriptor,sameDescriptors,sampleOrbit,packOrbits} from '../simulation/orbitPaths.js';
const VS=`
in vec3 a_position;
in vec4 a_color;
out vec4 v_color;
void main(){
 gl_Position=czm_modelViewProjection*vec4(a_position,1.);
 v_color=a_color;
 czm_vertexLogDepth();
}`;
const FS=`
in vec4 v_color;
void main(){out_FragColor=v_color;czm_writeLogDepth();}`;
export function orbitGpuLayer(C,v,earth=null){
 let batch=null,dirty=false,capacity=0,va=null,buffer=null,shader=null,cmd=null,destroyed=false,uploads=0,uploadMs=0;
 // Native GPU line segments: one draw, width=1 for portability. The 2D/CV
 // path retains the previous polyline width and color. No per-frame rebuild.
 const bounds=new C.BoundingSphere(C.Cartesian3.ZERO,1),matrix=new C.Matrix4(),rotation=new C.Matrix3();
 const fallback=v.scene.primitives.add(new C.PolylineCollection());fallback.show=false;
 let fallbackBatch=null,fallbackMode=null;
 function clearFallback(){fallback.show=false;if(fallbackBatch){fallback.removeAll();fallbackBatch=null;fallbackMode=null;}}
 function syncFallback(mode){
  if(mode===C.SceneMode.SCENE3D||mode===C.SceneMode.MORPHING||!batch){if(fallback.show)fallback.show=false;return;}
  if(fallbackBatch!==batch||fallbackMode!==mode){
   fallback.removeAll();
   const a=batch.vertices;
   for(const s of batch.spans){
    const positions=[];
    for(let i=0;i<=s.segments;i++){const k=(s.offset+(i===s.segments?2*i-1:2*i))*7;positions.push(new C.Cartesian3(a[k],a[k+1],a[k+2]));}
    const color=new C.Color(...s.color);
    fallback.add({positions,width:s.width,material:C.Material.fromType('Color',{color})});
   }
   fallbackBatch=batch;fallbackMode=mode;
  }
  fallback.show=true;
 }
 const layer={
  set(next){batch=next;dirty=true;},
  clear(){batch=null;dirty=false;clearFallback();},
  syncFallback,
  stats:()=>({paths:batch?.spans.length||0,segments:(batch?.vertices.length||0)/14,uploads,uploadMs}),
  update(fs){
   if(!fs.passes.render||fs.mode!==C.SceneMode.SCENE3D||!batch?.vertices.length)return;
   const start=performance.now(),context=fs.context,a=batch.vertices;
   if(earth?.space()){C.Matrix3.transpose(C.Transforms.computeTemeToPseudoFixedMatrix(fs.time),rotation);C.Matrix4.fromRotationTranslation(rotation,C.Cartesian3.ZERO,matrix);}else C.Matrix4.clone(C.Matrix4.IDENTITY,matrix);
   if(!shader)shader=C.ShaderProgram.fromCache({context,vertexShaderSource:VS,fragmentShaderSource:FS,attributeLocations:{a_position:0,a_color:1}});
   if(!va||capacity<a.byteLength){
    if(va)va.destroy();
    capacity=2**Math.ceil(Math.log2(Math.max(1024,a.byteLength)));
    buffer=C.Buffer.createVertexBuffer({context,sizeInBytes:capacity,usage:C.BufferUsage.DYNAMIC_DRAW});
    va=new C.VertexArray({context,attributes:[
     {index:0,vertexBuffer:buffer,componentsPerAttribute:3,componentDatatype:C.ComponentDatatype.FLOAT,strideInBytes:28,offsetInBytes:0},
     {index:1,vertexBuffer:buffer,componentsPerAttribute:4,componentDatatype:C.ComponentDatatype.FLOAT,strideInBytes:28,offsetInBytes:12}
    ]});
    cmd=new C.DrawCommand({vertexArray:va,primitiveType:C.PrimitiveType.LINES,shaderProgram:shader,
     renderState:C.RenderState.fromCache({depthTest:{enabled:true},depthMask:false,blending:C.BlendingState.ALPHA_BLEND,lineWidth:1}),
     boundingVolume:bounds,modelMatrix:matrix,cull:false,occlude:false,pass:C.Pass.TRANSLUCENT,owner:layer});
    dirty=true;
   }
   if(dirty){buffer.copyFromArrayView(a);cmd.count=a.length/7;bounds.radius=batch.radius+1000;dirty=false;uploads++;uploadMs=performance.now()-start;}
   fs.commandList.push(cmd);
  },
  isDestroyed(){return destroyed;},
  destroy(){va?.destroy();shader?.destroy();if(!fallback.isDestroyed()&&v.scene.primitives.contains(fallback))v.scene.primitives.remove(fallback);destroyed=true;}
 };
 v.scene.primitives.add(layer);return layer;
}
export function orbitController(C,S,v,$){
 const layer=orbitGpuLayer(C,v);
 let channels={vdes:[],commercial:[]},descriptors=[],config=0,sentConfig=-1,token=0,serial=0,pending=null,
     enabled=false,frame=null,lastMs=NaN,lastWall=-Infinity,worker=null,workerFailed=false,workMs=0,resultMs=null,
     requested=0,accepted=0,discarded=0,fallbackTimer=null;
 function invalidate(){
  token++;lastMs=NaN;lastWall=-Infinity;resultMs=null;layer.clear();
  if(fallbackTimer!==null){clearTimeout(fallbackTimer);fallbackTimer=null;pending=null;}
 }
 function setChannel(key,list){
  if(sameDescriptors(channels[key],list))return;
  channels[key]=list;descriptors=[...channels.vdes,...channels.commercial];config++;invalidate();
 }
 function makeWorker(){
  if(worker||workerFailed)return;
  try{
   worker=new Worker('/js/simulation/orbitWorker.js');
   worker.onmessage=e=>{const m=e.data;if(m.type==='error'){fail(m.message);return;}if(m.type==='sample')receive(m);};
   worker.onerror=e=>fail(e.message);
  }catch(e){fail(e.message);}
 }
 function fail(message){
  console.warn('Orbit worker unavailable; switching to time-sliced fallback:',message);
  worker?.terminate();worker=null;workerFailed=true;pending=null;sentConfig=-1;lastMs=NaN;lastWall=-Infinity;
 }
 function receive(m){
  if(!pending||pending.id!==m.id)return;
  const job=pending;pending=null;
  if(m.token!==token||job.token!==token||!$('orbit').checked||$('frame').value!==m.frame){discarded++;return;}
  layer.set(m.batch);workMs=m.workerMs;resultMs=m.ms;accepted++;v.scene.requestRender();
 }
 function cooperative(job,list){
  const paths=[];let i=0;const start=performance.now();
  function slice(){
   fallbackTimer=null;
   if(!pending||pending.id!==job.id||job.token!==token){if(pending?.id===job.id)pending=null;return;}
   const until=performance.now()+6;
   do{const p=sampleOrbit(S,list[i++],job.ms,job.frame);if(p)paths.push(p);}while(i<list.length&&performance.now()<until);
   if(i<list.length){fallbackTimer=setTimeout(slice,0);return;}
   const batch=packOrbits(paths);receive({...job,batch,workerMs:performance.now()-start});
  }
  fallbackTimer=setTimeout(slice,0);
 }
 function update(){
  const on=$('orbit').checked,nextFrame=$('frame').value;
  if(on!==enabled||nextFrame!==frame){enabled=on;frame=nextFrame;invalidate();}
  layer.syncFallback(frame==='eci'&&v.scene.mode!==C.SceneMode.SCENE3D?C.SceneMode.MORPHING:v.scene.mode);
  if(!enabled||!descriptors.length||pending)return;
  const ms=+C.JulianDate.toDate(v.clock.currentTime),wall=performance.now();
  if(!orbitDue(ms,wall,lastMs,lastWall))return;
  makeWorker();
  lastMs=ms;lastWall=wall;const job={type:'sample',id:++serial,token,config,ms,frame};pending=job;requested++;
  if(worker){
   try{
    if(sentConfig!==config){worker.postMessage({type:'configure',config,descriptors});sentConfig=config;}
    worker.postMessage(job);
   }catch(e){fail(e.message);}
  }else {
   // A blocked Worker must not reintroduce the original synchronous stall.
   cooperative(job,descriptors);
  }
 }
 // preUpdate uses the same active simulation time as the Earth and satellites.
 v.scene.preUpdate.addEventListener(update);
 return {setVdes:(sats,color)=>setChannel('vdes',sats.map(s=>orbitDescriptor(s,color(s),120,1.5))),
  setCommercial:list=>setChannel('commercial',list),stats:()=>({...layer.stats(),requested,accepted,discarded,workMs,resultMs,worker:!!worker,workerFailed,pending:!!pending,configured:descriptors.length})};
}
