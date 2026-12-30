// Pure orbit sampling, shared by the worker and cooperative fallback.
// Exactly the former one-period, time-centered, SGP4 path in the requested
// frame. ECEF uses the GMST of EACH sample; it is not a rotated ECI ellipse.
export const ORBIT_SIM_INTERVAL_MS=30_000;
export const ORBIT_WALL_INTERVAL_MS=250;
export function orbitDue(ms,wall,lastMs,lastWall,force=false){
 return force||(!Number.isFinite(lastMs)||Math.abs(ms-lastMs)>=ORBIT_SIM_INTERVAL_MS)&&wall-lastWall>=ORBIT_WALL_INTERVAL_MS;
}
export function orbitDescriptor(s,color,segments,width){
 return {id:s.id,rec:s.rec,period:s.period,segments,width,color:[color.red,color.green,color.blue,color.alpha??1]};
}
export function sameDescriptors(a,b){
 return a.length===b.length&&a.every((p,i)=>{const q=b[i];return p.id===q.id&&p.rec===q.rec&&p.period===q.period&&p.segments===q.segments&&p.width===q.width&&p.color.every((c,j)=>c===q.color[j]);});
}
export function sampleOrbit(S,d,ms,frame){
 if(!d.rec||!Number.isFinite(d.period)||d.period<=0||!Number.isInteger(d.segments)||d.segments<2)return null;
 // SGP4 satrec mutable error/temporary fields are isolated from live propagation.
 const rec={...d.rec},p=new Float32Array((d.segments+1)*3);
 let radius=0;
 for(let i=0;i<=d.segments;i++){
  const date=new Date(ms+(i/d.segments-.5)*d.period*1000);
  let q;try{q=S.propagate(rec,date);}catch{return null;}
  if(!q?.position||!q.velocity||rec.error)return null;
  const r=frame==='eci'?q.position:S.eciToEcf(q.position,S.gstime(date));
  if(![r.x,r.y,r.z].every(Number.isFinite))return null;
  const j=i*3;p[j]=r.x*1000;p[j+1]=r.y*1000;p[j+2]=r.z*1000;
  radius=Math.max(radius,Math.hypot(p[j],p[j+1],p[j+2]));
 }
 return {id:d.id,points:p,color:d.color,width:d.width,radius};
}
// Interleave endpoints and RGBA, in a single line batch. No inter-orbit
// connecting segment. Metadata also permits the 2D/Columbus fallback.
export function packOrbits(paths){
 const n=paths.reduce((sum,p)=>sum+(p.points.length/3-1)*2,0);
 const vertices=new Float32Array(n*7),spans=[];let k=0,radius=0;
 for(const p of paths){
  const segments=p.points.length/3-1,offset=k/7;radius=Math.max(radius,p.radius);
  for(let i=0;i<segments;i++)for(let j=0;j<2;j++){
   const t=3*(i+j);
   vertices[k++]=p.points[t];vertices[k++]=p.points[t+1];vertices[k++]=p.points[t+2];
   for(let c=0;c<4;c++)vertices[k++]=p.color[c];
  }
  spans.push({id:p.id,offset,segments,color:p.color,width:p.width});
 }
 return {vertices,spans,radius};
}
export function buildOrbitBatch(S,descriptors,ms,frame){
 const paths=[];for(const d of descriptors){const p=sampleOrbit(S,d,ms,frame);if(p)paths.push(p);}
 return packOrbits(paths);
}
