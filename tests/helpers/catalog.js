import {defaults,design,tle,checksum} from '../../js/model.js';
// Synthetic test catalog; not actual Starlink data. Unique IDs and phases.
export function fixtureCatalog(count,epoch=new Date('2026-12-11T00:00:00Z'),newline='\n'){
 const base=design(defaults)[0],rows=[];
 for(let i=0;i<count;i++){
  const lines=tle({...base,raan:(i*37)%360,anomaly:(i*11)%360},0,epoch),id=String(10000+i).padStart(5,'0');
  rows.push('TEST SAT '+id, ...lines.map(l=>checksum(l.slice(0,2)+id+l.slice(7,68))));
 }
 return rows.join(newline)+newline;
}
