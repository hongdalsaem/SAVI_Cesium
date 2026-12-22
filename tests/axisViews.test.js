import {test} from 'node:test';import assert from 'node:assert/strict';import {viewBasis} from '../js/render/axisViews.js';
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
test('all six view bases are nondegenerate',()=>{for(const k of ['axisPlus','axisMinus','equatorEdge','eclipticNormal','eclipticEdge','isometric']){const [p,u]=viewBasis(k);assert.ok(Math.abs(dot(p,u))<Math.hypot(...p)*Math.hypot(...u));}});
test('ecliptic normal and edge are orthogonal and tilt is 23.44 degrees',()=>{const [n]=viewBasis('eclipticNormal'),[e]=viewBasis('eclipticEdge');assert.ok(Math.abs(dot(n,e))<1e-12);assert.ok(Math.abs(Math.acos(n[2])*180/Math.PI-23.44)<1e-10);});
