// Generate the baseline 16-satellite synthetic catalog. Output to stdout.
// Usage: node tools/generate-vdes-tle.js 2026-12-11T00:00:00Z > vdes.tle
import {baseline,vdesPlaneSatellites} from '../js/scenario/model.js';
import {tle} from '../js/model.js';
const epoch=new Date(process.argv[2]||'2026-12-11T00:00:00Z');
if(!Number.isFinite(+epoch))throw Error('Invalid UTC epoch');
process.stdout.write(vdesPlaneSatellites(baseline()).map((s,i)=>[s.id,...tle(s,i,epoch)].join('\r\n')).join('\r\n')+'\r\n');
