import test from 'node:test';import assert from 'node:assert/strict';
import {coverageGrid,compositeDensity,coverageMode} from '../js/render/coverageDensity.js';
test('auto switches only display mode for dense catalogs',()=>{assert.equal(coverageMode('auto',384),'individual');assert.equal(coverageMode('auto',385),'density');assert.equal(coverageMode('individual',12000),'individual');});
test('grid includes all cap contributions across dateline and poles; matches brute-force dot product',()=>{
 const caps=[{lat:0,lon:Math.PI-.02,angle:.4},{lat:Math.PI/2,lon:0,angle:.41},{lat:-1.4,lon:-2.8,angle:.6},{lat:.3,lon:1,angle:.7},{lat:.3,lon:1,angle:.7}];
 const w=180,h=90,g=coverageGrid(caps,w,h);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const lat=-Math.PI/2+(y+.5)*Math.PI/h,lon=-Math.PI+(x+.5)*2*Math.PI/w;
  const n=caps.filter(p=>Math.sin(lat)*Math.sin(p.lat)+Math.cos(lat)*Math.cos(p.lat)*Math.cos(lon-p.lon)>=Math.cos(p.angle)).length;
  assert.equal(g[y*w+x],n,'cell '+x+','+y);
 }
});
test('12000 caps are counted, not sampled or truncated',()=>{const caps=Array.from({length:12000},()=>({lat:0,lon:0,angle:.3}));const g=coverageGrid(caps);assert.equal(Math.max(...g),12000);const rgba=compositeDensity([{caps,color:{red:1,green:0,blue:0}}]);assert.equal(rgba.length,180*90*4);assert.ok(rgba.some(x=>x>0));});
