import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from 'satellite.js';
import {design,defaults,tle} from '../js/model.js';
import {orbitDue,orbitDescriptor,sameDescriptors,sampleOrbit,packOrbits,buildOrbitBatch} from '../js/simulation/orbitPaths.js';
const date=new Date('2026-12-30T12:00:00Z'),ms=+date;
const d=design(defaults)[0],rec=S.twoline2satrec(...tle(d,0,date));
const sat={...d,rec},green={red:.3,green:.7,blue:.5,alpha:1};
const desc=orbitDescriptor(sat,green,120,1.5);
test('orbit sample matches every former SGP4 point in each frame, within float32 visual precision',()=>{
 for(const frame of ['eci','ecef']){
  const a=sampleOrbit(S,desc,ms,frame);assert.equal(a.points.length,121*3);
  for(let i=0;i<=120;i++){
   const t=new Date(ms+(i/120-.5)*d.period*1000);
   const q=S.propagate({...rec},t),r=frame==='eci'?q.position:S.eciToEcf(q.position,S.gstime(t));
   for(const [j,key] of ['x','y','z'].entries())assert.ok(Math.abs(a.points[i*3+j]-r[key]*1000)<1);
  }
 }
});
test('ECEF is sampled at each time, not a static rotation of the full TEME path',()=>{
 const a=sampleOrbit(S,desc,ms,'eci'),b=sampleOrbit(S,desc,ms,'ecef'),g=S.gstime(date);
 const p={x:a.points[0]/1000,y:a.points[1]/1000,z:a.points[2]/1000},wrong=S.eciToEcf(p,g);
 assert.ok(Math.hypot(wrong.x*1000-b.points[0],wrong.y*1000-b.points[1],wrong.z*1000-b.points[2])>50000);
});
test('line batch retains per-path color and independent endpoints, without connecting satellites',()=>{
 const a=sampleOrbit(S,desc,ms,'eci'),q=orbitDescriptor({...sat,id:'other'}, {...green,alpha:.6},96,1),b=sampleOrbit(S,q,ms,'eci');
 const pack=packOrbits([a,b]);assert.equal(pack.vertices.length,(120+96)*14);assert.equal(pack.spans.length,2);assert.equal(pack.spans[1].offset,240);
 assert.deepEqual([...pack.vertices.slice(0,3)],[...a.points.slice(0,3)]);
 assert.deepEqual([...pack.vertices.slice(7,10)],[...a.points.slice(3,6)]);
 assert.deepEqual([...pack.vertices.slice(240*7,240*7+3)],[...b.points.slice(0,3)]);
 assert.ok(Math.abs(pack.vertices[240*7+6]-.6)<1e-6);
 assert.equal(pack.radius,Math.max(a.radius,b.radius));
 assert.equal(buildOrbitBatch(S,[desc,{...desc,rec:null}],ms,'eci').spans.length,1);
});
test('scheduler caps time-warp requests at 4 Hz, and retains simulation-time threshold',()=>{
 assert.equal(orbitDue(0,0,NaN,-Infinity),true);
 assert.equal(orbitDue(3600000,249,0,0),false);
 assert.equal(orbitDue(3600000,250,0,0),true);
 assert.equal(orbitDue(29999,1000,0,0),false);
 assert.equal(orbitDue(-30000,1000,0,0),true);
 assert.equal(orbitDue(1,1,0,0,true),true);
});
test('config changes are recognized without comparing mutable satellite propagation state',()=>{
 assert.equal(sameDescriptors([desc],[orbitDescriptor(sat,green,120,1.5)]),true);
 assert.equal(sameDescriptors([desc],[{...desc,rec:{...rec}}]),false);
 assert.equal(sameDescriptors([desc],[{...desc,color:[0,0,0,1]}]),false);
 assert.equal(sameDescriptors([desc],[]),false);
});
