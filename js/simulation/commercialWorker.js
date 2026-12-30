// Classic worker: pinned satellite.js UMD library, no external network requests.
importScripts('/node_modules/satellite.js/dist/satellite.min.js');
const S=self.satellite,modules=import('./commercialSample.js');let groups=[];
self.onmessage=async ({data:m})=>{
 try{
  if(m.type==='init'){groups=m.groups;return;}
  if(m.type!=='sample')return;
  const snapshot=groups,{runCommercialSample}=await modules;
  const result=runCommercialSample(S,snapshot,m);
  const transfer=[...result.positions.flatMap(x=>[x.vertices.buffer,x.velocities.buffer]),...result.packed.map(x=>x.buffer)];if(result.pixels)transfer.push(result.pixels.buffer);if(result.accum)transfer.push(result.accum.buffer);
  self.postMessage(result,transfer);
 }catch(e){self.postMessage({type:'error',id:m.id,message:e.message||String(e)});}
};
