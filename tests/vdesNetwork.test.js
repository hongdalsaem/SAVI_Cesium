import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as S from 'satellite.js';
import {baseline,validate,vdesNetwork,vdesSatellites,commercialNetworks,parseTLE,MAX_VDES_RECORDS} from '../js/scenario/model.js';
import {tle} from '../js/model.js';
import {vdesOrbitChanged,mergeLiveVisibility} from '../js/scenario/editSession.js';
import {prepareNetworks} from '../js/render/networks.js';
import {fixtureCatalog} from './helpers/catalog.js';
const text=readFileSync(new URL('../data/VDES_16sat_2planes_20261211.tle',import.meta.url),'utf8');
const epoch=new Date('2026-12-11T00:00:00Z');
test('bundled 16 TLEs exactly match the two baseline design planes at the stated epoch',()=>{
 const s=baseline(),records=parseTLE(text),designed=vdesSatellites(s);
 assert.equal(records.length,16);
 for(const [i,d] of designed.entries()){
  assert.equal(records[i].name,d.id);
  assert.deepEqual(records[i].lines,tle(d,i,epoch));
  const q=S.propagate(S.twoline2satrec(...records[i].lines),epoch);
  assert.ok(q.position&&Number.isFinite(q.position.x));
 }
 const vd=vdesNetwork(s);vd.source='tle';vd.tle=text;
 const imported=vdesSatellites(validate(s));
 assert.deepEqual(imported.map(x=>x.id),designed.map(x=>x.id));
 assert.deepEqual(imported.map(x=>x.plane),designed.map(x=>x.plane));
 for(const [i,sat] of imported.entries())for(const date of [epoch,new Date(+epoch+3600000)]){
  const p=S.propagate(S.twoline2satrec(...sat.lines),date).position;
  const q=S.propagate(S.twoline2satrec(...tle(designed[i],i,epoch)),date).position;
  assert.deepEqual(p,q);
 }
});
test('VDES network reserved, legacy schema-1 migration and commercial exclusion',()=>{
 const s=baseline();assert.equal(s.networks.length,6);assert.equal(vdesNetwork(s).enabled,true);
 s.networks=commercialNetworks(s);s.planes[0].count=4;
 const migrated=validate(s);assert.equal(vdesNetwork(migrated).source,'planes');assert.equal(vdesSatellites(migrated).length,12);
 assert.equal(prepareNetworks(S,migrated.networks,epoch,()=>({})).length,5);
});
test('VDES source change rebuilds satellites; hiding and mask changes do not',()=>{
 const a=baseline(),b=baseline();vdesNetwork(b).enabled=false;b.el=15;
 assert.equal(vdesOrbitChanged(a,b),false);
 assert.equal(vdesNetwork(mergeLiveVisibility(a,a,b)).enabled,false);
 vdesNetwork(b).source='tle';vdesNetwork(b).tle=text;assert.equal(vdesOrbitChanged(a,b),true);
 const c=validate(b);c.planes[0].count=1;assert.equal(vdesOrbitChanged(b,c),false);
 assert.equal(vdesSatellites(c).length,16);
 vdesNetwork(c).source='planes';assert.equal(vdesSatellites(c).length,9);
});
test('VDES arbitrary TLEs retain catalog ID, group by orbital elements, and enforce cap',()=>{
 const s=baseline(),n=vdesNetwork(s);n.source='tle';n.tle=fixtureCatalog(2,epoch);
 const sats=vdesSatellites(validate(s));assert.equal(sats.length,2);assert.ok(sats.every(x=>x.id.startsWith('VDES-TLE-')));
 n.tle=fixtureCatalog(MAX_VDES_RECORDS+1,epoch);assert.throws(()=>validate(s),/288 TLE records/);
});

test('startup/reset baseline can be built from actual TLE file, without regenerating epoch',()=>{
 const s=validate(baseline(text));assert.equal(vdesNetwork(s).source,'tle');assert.equal(vdesNetwork(s).tle,text);
 assert.equal(vdesSatellites(s).length,16);assert.ok(vdesSatellites(s).every(x=>x.lines?.length===2));
});
