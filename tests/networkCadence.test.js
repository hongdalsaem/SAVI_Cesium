import test from 'node:test';import assert from 'node:assert/strict';
import * as S from 'satellite.js';
import {laneFor,laneInterval,densityInterval,sampleDue,predictionSeconds,predictEcef} from '../js/simulation/networkCadence.js';
import {densityAccum,mixDensity,compositeDensity} from '../js/render/coverageDensity.js';
import {runCommercialSample} from '../js/simulation/commercialSample.js';
import {fixtureCatalog} from './helpers/catalog.js';
import {parseTLE} from '../js/scenario/model.js';
const date=new Date('2026-12-30T12:00:00Z'),ms=+date;
test('user 108+651 and 10308 case uses independent fast/bulk cadence and adaptive headroom',()=>{
 const counts=[108,651,10308];assert.deepEqual(counts.map(laneFor),['fast','fast','bulk']);
 assert.equal(laneInterval(759,10),50);assert.equal(laneInterval(10308,100),1000);assert.equal(laneInterval(10308,600),1800);
 assert.ok(sampleDue(ms+600,100,ms,0,laneInterval(759,10)));assert.ok(!sampleDue(ms+600,100,ms,0,laneInterval(10308,100)));
 assert.equal(densityInterval(10308),2000);assert.equal(densityInterval(759),1000);
});
test('merged density lanes preserve full-catalog weighted color field',()=>{
 const a={color:{red:.3,green:.6,blue:.9},caps:[{lat:.4,lon:.8,angle:.4},{lat:1,lon:-1,angle:.6}]},b={color:{red:.9,green:.5,blue:.1},caps:[{lat:.4,lon:.8,angle:.8},{lat:-.7,lon:2,angle:.2}]};
 assert.deepEqual(mixDensity([densityAccum([a]),densityAccum([b])]),compositeDensity([a,b]));
});
test('full 10308 catalog propagation and LOS stay enabled when density is not due; velocity buffers align',()=>{
 const n=10308,records=parseTLE(fixtureCatalog(n,date)).map(t=>({lines:t.lines}));
 const r=runCommercialSample(S,[{id:'STARLINK',el:10,color:{red:.5,green:.6,blue:.7},records}],{id:1,ms,enabled:['STARLINK'],mode:'density',coverage:true,densityDue:false,mixDensity:true,ships:[{id:'V01',geo:{lat:35.1,lon:129.04}}]});
 assert.equal(r.positions[0].valid,n);assert.equal(r.positions[0].velocities.length,n*3);assert.equal(r.densityUpdated,false);assert.equal(r.accum,null);assert.equal(r.los[0].valid,n);
 const best=r.los[0].best;assert.ok(best);assert.ok(best.velocity.every(Number.isFinite));
});
test('bounded visual-only ECEF prediction matches the sampled coordinate at zero, and is close to LEO SGP4 at 60 seconds',()=>{
 const rec=S.twoline2satrec(...parseTLE(fixtureCatalog(1,date))[0].lines);
 const p=S.propagate(rec,date),g=S.gstime(date),r=S.eciToEcf(p.position,g),v=S.eciToEcf(p.velocity,g),omega=7.292115e-5;
 const xyz=[r.x*1000,r.y*1000,r.z*1000],vel=[(v.x+omega*r.y)*1000,(v.y-omega*r.x)*1000,v.z*1000];
 assert.deepEqual(predictEcef(xyz,vel,0),xyz);assert.equal(predictionSeconds(ms+600000,ms),60);assert.equal(predictionSeconds(ms-600000,ms),-60);assert.equal(predictionSeconds(ms+10000,ms,false),0);
 for(const dt of [60,-60]){
  const t=new Date(ms+dt*1000),q=S.eciToEcf(S.propagate(rec,t).position,S.gstime(t)),p=predictEcef(xyz,vel,dt);
  const error=Math.hypot(p[0]-q.x*1000,p[1]-q.y*1000,p[2]-q.z*1000);
  assert.ok(error<1000,'visual prediction error '+error+' m');
 }
});
