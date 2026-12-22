import test from 'node:test';import assert from 'node:assert/strict';import {motion,fleet,length,position,candidates} from '../js/simulation/vesselMotion.js';
test('six ships, both directions',()=>{assert.equal(fleet.length,6);assert.equal(motion(fleet[0],0).forward,true);assert.equal(motion(fleet[3],0).forward,false)});
test('distance and reverse clock',()=>{const s=fleet[0];assert.ok(Math.abs(motion(s,3600).progress*length-15*1852)<.001);assert.ok(motion(s,-3600).progress>0);assert.deepEqual(motion(s,0),motion(s,0));});
test('route endpoints',()=>{assert.ok(Math.abs(position(0).lon-129.04)<1e-8);assert.ok(Math.abs(position(length).lat-51.95)<1e-8)});
test('LOS mask and sorting',()=>{const S={ecfToLookAngles:(_,p)=>({elevation:p.e*Math.PI/180,azimuth:0,rangeSat:1000})};const a=candidates(S,{lon:0,lat:0},[5,20,40].map(e=>({state:{p:{e}}})),10);assert.equal(a.length,2);assert.ok(a[0].e>a[1].e)});
