import test from 'node:test';import assert from 'node:assert/strict';
import * as S from 'satellite.js';
import {baseline} from '../js/scenario/model.js';
import {fixtureCatalog} from './helpers/catalog.js';
import {prepareNetworks} from '../js/render/networks.js';
import {runCommercialSample,commercialSample} from '../js/simulation/commercialSample.js';
import {commercialVisibility} from '../js/simulation/commercialVisibility.js';
import {fleet,motion} from '../js/simulation/vesselMotion.js';
import {packLinks} from '../js/render/shipLinks.js';
const date=new Date('2026-12-30T12:00:00Z'),ms=+date,color={red:.3,green:.7,blue:.5,alpha:1};
test('12,000 TLEs defer main thread SGP4 preparation and produce a single packed point buffer, full density and exact fleet LOS',()=>{
 const n={...baseline().networks[3],enabled:true,tle:fixtureCatalog(12000,date)};
 const g=prepareNetworks(S,[n],date,()=>{throw Error('large preparation must not propagate')},date,true)[0];
 assert.equal(g.valid,null);assert.equal(g.sats.length,12000);assert.ok(g.sats.every(s=>s.rec===undefined));
 const records=g.sats.map(s=>({lines:s.lines})),ships=fleet.map(s=>({id:s.id,geo:motion(s,0)}));
 const out=runCommercialSample(S,[{id:n.id,el:n.el,color,records}],{id:1,ms,enabled:[n.id],mode:'density',coverage:true,ships});
 const pos=out.positions[0];assert.equal(pos.valid,12000);assert.equal(pos.vertices.length,36000);assert.equal(pos.vertices.byteLength,144000);assert.equal(out.densityCount,12000);assert.equal(out.los.length,6);
 const sid=S.gstime(date),sats=records.map((r,index)=>({index,state:{p:S.eciToEcf(S.propagate(r.rec,date).position,sid)}}));
 for(const row of out.los){
  const geo=ships.find(s=>s.id===row.ship).geo,expected=commercialVisibility(S,geo,sats,n.el);
  assert.equal(row.count,expected.count);assert.equal(row.best?.index,expected.best?.s.index);if(row.best){assert.ok(Math.abs(row.best.e-expected.best.e)<1e-8);for(const [i,k] of ['x','y','z'].entries())assert.ok(Math.abs(row.best.xyz[i]-expected.best.s.state.p[k]*1000)<.001);}
 }
 for(let i=0;i<pos.valid;i++)for(const [j,k] of ['x','y','z'].entries())assert.ok(Math.abs(pos.vertices[3*i+j]-sats[i].state.p[k]*1000)<1);
});
test('cooperative iterator yields, skips invalid records and retains original best index',()=>{
 const n={...baseline().networks[3],tle:fixtureCatalog(130,date)},g=prepareNetworks(S,[n],date,()=>({}))[0];
 const records=g.sats.map(s=>({rec:s.rec}));records[0].rec=null;const iterator=commercialSample(S,[{id:n.id,el:0,color,records}],{id:2,ms,enabled:[n.id],mode:'off',coverage:false,ships:[{id:'V01',geo:{lat:35.1,lon:129.04}}]});
 let r=iterator.next(),yields=0;while(!r.done){yields++;r=iterator.next();}
 assert.ok(yields>=3);assert.equal(r.value.positions[0].first,1);assert.equal(r.value.positions[0].valid,129);assert.equal(r.value.densityCount,0);
});
test('LOS pack is one independent ECEF segment per selected serving link with network color',()=>{
 const a={x:100,y:200,z:300},b={x:400,y:500,z:600},c={x:700,y:800,z:900};
 const p=packLinks([{id:'a',from:a,to:b,color},{id:'b',from:c,to:a,color:{...color,red:1}}]);
 assert.equal(p.spans.length,2);assert.equal(p.vertices.length,28);assert.deepEqual([...p.vertices.slice(0,3)],[100,200,300]);assert.deepEqual([...p.vertices.slice(7,10)],[400,500,600]);assert.deepEqual([...p.vertices.slice(14,17)],[700,800,900]);assert.equal(p.vertices[17],1);
});
