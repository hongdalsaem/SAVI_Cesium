// Dedicated to orbit trails; independent of the existing commercial LOS worker.
importScripts('/node_modules/satellite.js/dist/satellite.min.js');
const S=self.satellite,modules=import('./orbitPaths.js');
let config=0,descriptors=[];
self.onmessage=async({data:m})=>{
 try{
  if(m.type==='configure'){config=m.config;descriptors=m.descriptors;return;}
  if(m.type!=='sample')return;
  // Capture configuration synchronously, even before the module resolves.
  const d=descriptors,version=config;
  const {buildOrbitBatch}=await modules;
  if(version!==m.config)throw Error('Orbit worker configuration mismatch');
  const start=performance.now(),batch=buildOrbitBatch(S,d,m.ms,m.frame);
  self.postMessage({type:'sample',id:m.id,token:m.token,frame:m.frame,ms:m.ms,batch,workerMs:performance.now()-start},[batch.vertices.buffer]);
 }catch(e){self.postMessage({type:'error',id:m.id,message:String(e.message||e)});}
};
