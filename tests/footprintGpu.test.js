import test from 'node:test';import assert from 'node:assert/strict';
import {capTemplate,instanceRecord,tierFor,packFootprints,densityFactor} from '../js/render/footprintGpu.js';
const color={red:.4,green:.8,blue:.5};
test('instanced cap meshes have valid indexed radial fill and closed outlines',()=>{
 for(const [s,r] of [[24,4],[40,8],[64,16]]){const m=capTemplate(s,r);assert.equal(m.vertices.length/3,1+s*r);assert.equal(m.fill.length,3*s*(2*r-1));assert.equal(m.outline.length,s+1);assert.equal(m.outline[0],m.outline.at(-1));assert.ok(m.fill.every(i=>i<m.vertices.length/3));}
});
test('footprint record uses actual geodetic position, angle and tangent rate',()=>{
 const q={geo:{latitude:0,longitude:0,height:600},ecefVelocity:{x:0,y:7,z:0}};const a=instanceRecord(q,10,color);assert.equal(a[0],1);assert.ok(a[3]>0&&a[3]<.35);assert.equal(a[4],0);assert.ok(a[5]>0);assert.equal(a[7],0);assert.equal(tierFor(a[3]),0);
 assert.equal(instanceRecord({geo:{height:-1}},10,color),null);
});
test('12k catalog packs every valid footprint with no sampling; density adapts only opacity',()=>{
 const q={geo:{latitude:0,longitude:0,height:600}};const e={q,mask:10,color,density:densityFactor(12000,.25)};
 const p=packFootprints(Array.from({length:12000},()=>e));assert.equal(p.reduce((n,b)=>n+b.length/12,0),12000);assert.ok(p[0][11]<1&&p[0][11]>0);
});
