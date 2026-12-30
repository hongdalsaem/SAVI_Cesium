// Shared full-catalog sampler: same computation in Worker and cooperative fallback.
import {footprint} from '../model.js';
import {packFootprints,densityFactor} from '../render/footprintGpu.js';
import {compositeDensity,densityAccum} from '../render/coverageDensity.js';
const RAD=Math.PI/180;
function observers(S,ships,mask){
 return ships.map(ship=>{const lat=ship.geo.lat*RAD,lon=ship.geo.lon*RAD;
  return {ship:ship.id,obs:S.geodeticToEcf({latitude:lat,longitude:lon,height:.02}),ux:Math.cos(lat)*Math.cos(lon),uy:Math.cos(lat)*Math.sin(lon),uz:Math.sin(lat),limit:Math.sin(mask*RAD),count:0,bestSin:-Infinity,best:null};
 });
}
function observe(rows,p,index,vx,vy,vz){
 for(const r of rows){const x=p.x-r.obs.x,y=p.y-r.obs.y,z=p.z-r.obs.z,range=Math.sqrt(x*x+y*y+z*z);if(!(range>0))continue;
  const sin=(x*r.ux+y*r.uy+z*r.uz)/range;
  if(sin>=r.limit){r.count++;if(sin>r.bestSin){r.bestSin=sin;r.best={index,xyz:[p.x*1000,p.y*1000,p.z*1000],velocity:[vx,vy,vz]};}}
 }
}
export function recordFor(S,r){
 if(r.rec===undefined){try{r.rec=r.lines?S.twoline2satrec(...r.lines):null;}catch{r.rec=null;}}
 return r.rec;
}
// Yield between batches of 128 records to make the fallback cooperative.
// Worker drains the same iterator synchronously in its own thread.
export function* commercialSample(S,groups,m){
 const start=performance.now(),date=new Date(m.ms),gmst=S.gstime(date),positions=[],densityGroups=[],entries=[],los=[];
 for(const n of groups){
  if(!m.enabled.includes(n.id))continue;
  const records=n.records,vertices=new Float32Array(records.length*3),velocities=new Float32Array(records.length*3),rows=observers(S,m.ships,n.el),caps=[],individual=[];
  let valid=0,first=-1,radius=0;
  for(let i=0;i<records.length;i++){
   if(i&&i%128===0)yield;
   const rec=recordFor(S,records[i]);let q=null;try{q=rec?S.propagate(rec,date):null;}catch{}
   if(!q?.position||!q.velocity||rec.error)continue;
   const p=S.eciToEcf(q.position,gmst),v=S.eciToEcf(q.velocity,gmst),omega=7.292115e-5;
   if(![p.x,p.y,p.z,v.x,v.y,v.z].every(Number.isFinite))continue;
   const ecefVelocity={x:v.x+omega*p.y,y:v.y-omega*p.x,z:v.z};
   if(first<0)first=i;
   const x=p.x*1000,y=p.y*1000,z=p.z*1000,k=valid*3;vertices[k]=x;vertices[k+1]=y;vertices[k+2]=z;valid++;radius=Math.max(radius,Math.hypot(x,y,z));
   const vx=ecefVelocity.x*1000,vy=ecefVelocity.y*1000,vz=ecefVelocity.z*1000;
   velocities[k]=vx;velocities[k+1]=vy;velocities[k+2]=vz;
   observe(rows,p,i,vx,vy,vz);
   if(m.coverage&&m.mode!=='off'&&(m.mode!=='density'||m.densityDue!==false)){
    const geo=S.eciToGeodetic(q.position,gmst),angle=footprint(geo.height,n.el);
    if(!(angle>0&&geo.height>0))continue;
    if(m.mode==='density')caps.push({lat:geo.latitude,lon:geo.longitude,angle});
    else{
     individual.push({q:{geo,ecefVelocity},mask:n.el,color:n.color,angle});
    }
   }
  }
  positions.push({id:n.id,vertices:valid===records.length?vertices:vertices.slice(0,valid*3),velocities:valid===records.length?velocities:velocities.slice(0,valid*3),valid,first,radius});
  for(const item of individual){item.density=densityFactor(valid,item.angle);entries.push(item);}
  if(caps.length)densityGroups.push({color:n.color,caps});
  for(const r of rows)los.push({ship:r.ship,network:n.id,count:r.count,best:r.best?{...r.best,e:Math.asin(Math.max(-1,Math.min(1,r.bestSin)))/RAD}:null,valid});
  yield;
 }
 const packed=packFootprints(entries);yield;
 const densityUpdated=m.coverage&&m.mode==='density'&&m.densityDue!==false;
 const densityCount=densityGroups.reduce((n,x)=>n+x.caps.length,0),pixels=densityCount&&!m.mixDensity?compositeDensity(densityGroups):null,accum=densityCount&&m.mixDensity?densityAccum(densityGroups):null;
 return {type:'sample',id:m.id,ms:m.ms,mode:m.mode,positions,los,packed,pixels,accum,densityUpdated,densityCount,workerMs:performance.now()-start};
}
export function runCommercialSample(S,groups,m){const job=commercialSample(S,groups,m);let r;do{r=job.next();}while(!r.done);return r.value;}
