import test from 'node:test';
import assert from 'node:assert/strict';
import {globeMesh} from '../js/render/eciGlobe.js';

test('one mesh spans the full longitude/latitude domain and fits 16 bit indices',()=>{
 const n=192,m=96,{uv,indices}=globeMesh(n,m);
 assert.equal(uv.length,2*(n+1)*(m+1));assert.equal(indices.length,6*n*m);
 assert.equal(Math.max(...indices), (n+1)*(m+1)-1);
 for(let j=0;j<=m;j++){const a=2*j*(n+1),b=a+2*n;assert.equal(uv[a],0);assert.equal(uv[b],1);assert.equal(uv[a+1],uv[b+1]);}
 for(let i=0;i<=n;i++){assert.equal(uv[2*i+1],0);assert.equal(uv[2*(m*(n+1)+i)+1],1);}
 assert.deepEqual([...indices.slice(0,6)],[0,1,n+1,1,n+2,n+1]);
 assert.throws(()=>globeMesh(512,256));
});
test('outward triangle winding on both longitude hemispheres',()=>{
 const n=24,m=12,{uv,indices}=globeMesh(n,m);
 const p=i=>{const lon=(uv[2*i]*2-1)*Math.PI,lat=(uv[2*i+1]-.5)*Math.PI;return [Math.cos(lat)*Math.cos(lon),Math.cos(lat)*Math.sin(lon),Math.sin(lat)];};
 let pos=0;for(let i=0;i<indices.length;i+=3){const [a,b,c]=[p(indices[i]),p(indices[i+1]),p(indices[i+2])];const u=b.map((x,j)=>x-a[j]),v=c.map((x,j)=>x-a[j]);const d=(u[1]*v[2]-u[2]*v[1])*a[0]+(u[2]*v[0]-u[0]*v[2])*a[1]+(u[0]*v[1]-u[1]*v[0])*a[2];assert.ok(d>=-1e-10);if(d>1e-10)pos++;}
 assert.equal(pos,2*n*(m-1));
});
