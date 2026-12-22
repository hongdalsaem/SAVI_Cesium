// Classic worker: pinned satellite.js UMD library, no external network requests.
importScripts('/node_modules/satellite.js/dist/satellite.min.js');
const S=self.satellite;
const modules=Promise.all([import('../render/coverageDensity.js'),import('../render/footprintGpu.js'),import('../model.js'),import('./commercialVisibility.js')]);
let groups=[];
self.onmessage=async ({data:m})=>{
 try{
  if(m.type==='init'){groups=m.groups;return;}
  const [{compositeDensity},{packFootprints,densityFactor},{footprint},{commercialVisibility}]=await modules;
  const start=performance.now(),date=new Date(m.ms),g=S.gstime(date),positions=[],densityGroups=[],entries=[],los=[];
  for(const n of groups){
   if(!m.enabled.includes(n.id))continue;
   const sats=[],xyz=new Float64Array(n.recs.length*3);xyz.fill(NaN);let valid=0;
   for(let i=0;i<n.recs.length;i++){
    const rec=n.recs[i];let q=null;try{q=rec?S.propagate(rec,date):null;}catch{}
    if(!q?.position||!q.velocity||rec.error){sats.push({index:i,state:null});continue;}
    const p=S.eciToEcf(q.position,g);if(![p.x,p.y,p.z].every(Number.isFinite)){sats.push({index:i,state:null});continue;}
    xyz.set([p.x*1000,p.y*1000,p.z*1000],i*3);valid++;
    const state={p};if(m.coverage&&m.mode!=='off'){state.geo=S.eciToGeodetic(q.position,g);if(m.mode==='individual'){const v=S.eciToEcf(q.velocity,g),omega=7.292115e-5;state.ecefVelocity={x:v.x+omega*p.y,y:v.y-omega*p.x,z:v.z};}}
    sats.push({index:i,state});
   }
   positions.push({id:n.id,xyz,valid});
   const caps=[];if(m.coverage&&m.mode!=='off')for(const s of sats){
    const q=s.state?.geo;if(!q)continue;const angle=footprint(q.height,n.el);if(!(angle>0&&q.height>0))continue;
    if(m.mode==='density')caps.push({lat:q.latitude,lon:q.longitude,angle});else entries.push({q:s.state,mask:n.el,color:n.color,density:densityFactor(valid,angle)});
   }
   if(caps.length)densityGroups.push({color:n.color,caps});
   for(const ship of m.ships){const {count,best}=commercialVisibility(S,ship.geo,sats,n.el);los.push({ship:ship.id,network:n.id,count,best:best?{index:best.s.index,e:best.e}:null,valid});}
  }
  const packed=packFootprints(entries),densityCount=densityGroups.reduce((n,x)=>n+x.caps.length,0),pixels=densityCount?compositeDensity(densityGroups):null;
  const transfer=[...positions.map(x=>x.xyz.buffer),...packed.map(x=>x.buffer)];if(pixels)transfer.push(pixels.buffer);
  self.postMessage({type:'sample',id:m.id,ms:m.ms,mode:m.mode,positions,los,packed,pixels,densityCount,workerMs:performance.now()-start},transfer);
 }catch(e){self.postMessage({type:'error',id:m.id,message:e.message||String(e)});}
};
