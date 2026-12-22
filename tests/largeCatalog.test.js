import test from 'node:test';import assert from 'node:assert/strict';
import * as S from 'satellite.js';
import {baseline,validate,parseTLE,MAX_TLE_BYTES,MAX_TLE_RECORDS} from '../js/scenario/model.js';
import {prepareNetworks} from '../js/render/networks.js';
import {commercialVisibility,commercialInterval} from '../js/simulation/commercialVisibility.js';
import {candidates} from '../js/simulation/vesselMotion.js';
import {fixtureCatalog} from './helpers/catalog.js';
const epoch=new Date('2026-12-11T00:00:00Z');
test('12,000 valid 3LE records > 1 MB are imported without truncation, serialized and propagated',()=>{
 const t=fixtureCatalog(12000,epoch,'\r\n');assert.ok(Buffer.byteLength(t)>1000000);
 const s=baseline(),n=s.networks.find(n=>n.id==='STARLINK');n.tle='\ufeff'+t;n.enabled=true;
 const parsed=parseTLE(n.tle);assert.equal(parsed.length,12000);assert.equal(parsed.at(-1).id,'21999');
 const data=validate(JSON.parse(JSON.stringify(s)));assert.equal(data.networks[3].tle,n.tle);
 const start=performance.now(),state=(s,date,g)=>{const q=S.propagate(s.rec,date);if(!q.position||s.rec.error||!Number.isFinite(q.position.x))return null;return {p:S.eciToEcf(q.position,g)};};
 const g=prepareNetworks(S,data.networks,epoch,state)[3];assert.equal(g.sats.length,12000);assert.equal(g.valid,12000);
 const time=new Date(+epoch+60000),sid=S.gstime(time);for(const sat of g.sats)sat.state=state(sat,time,sid);assert.equal(g.sats.filter(s=>s.state).length,12000);
 const geo={lat:35.1,lon:129.04},old=candidates(S,geo,g.sats,10),fast=commercialVisibility(S,geo,g.sats,10);assert.equal(fast.count,old.length);assert.equal(fast.best?.s.id,old[0]?.s.id);if(fast.best)assert.ok(Math.abs(fast.best.e-old[0].e)<1e-8);
 console.log('12k catalog preparation, second propagation and LOS comparison:',Math.round(performance.now()-start),'ms (not GPU benchmark)');
});
test('TLE limits do not silently truncate and report exact cause',()=>{
 assert.throws(()=>parseTLE('x'.repeat(MAX_TLE_BYTES+1)),/10 MiB/);
 assert.throws(()=>parseTLE(fixtureCatalog(MAX_TLE_RECORDS+1,epoch)),/20,000 records/);
 const t=fixtureCatalog(16000,epoch),s=baseline();s.networks[0].tle=t;s.networks[1].tle=t;assert.throws(()=>validate(s),/30,000/);
});
test('TLE checksum diagnostics include line and malformed record is rejected',()=>{
 const lines=fixtureCatalog(1,epoch).trimEnd().split('\n');const l=lines[2];lines[2]=l.slice(0,68)+(l[68]==='0'?'1':'0');assert.throws(()=>parseTLE(lines.join('\n')),/checksum.*line 3/);
 assert.throws(()=>parseTLE('NAME\n'+lines[1]),/pair near line 2/);
});
test('one unpropagatable catalog entry does not discard the other records',()=>{
 const n={...baseline().networks[3],tle:fixtureCatalog(3,epoch)};
 const g=prepareNetworks(S,[n],epoch,s=>s.name.includes('10001')?null:{})[0];
 assert.equal(g.sats.length,3);assert.equal(g.valid,2);
});
test('mass catalog cadence does not change small network interval',()=>{
 assert.deepEqual([0,999,1000,9999,10000,30000].map(commercialInterval),[0,0,500,500,1000,1000]);
});
test('20,000 per-network and 30,000 aggregate boundaries are accepted',()=>{
 const a=fixtureCatalog(20000,epoch),b=fixtureCatalog(10000,epoch),s=baseline();s.networks[3].tle=a;s.networks[4].tle=b;assert.equal(parseTLE(a).length,20000);const result=validate(s);assert.equal(result.networks[3].tle,a);assert.equal(result.networks[4].tle,b);
});
