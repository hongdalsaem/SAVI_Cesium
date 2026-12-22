import fs from 'node:fs';
import jpeg from 'jpeg-js';
const root=new URL('../node_modules/cesium/Build/Cesium/Assets/Textures/NaturalEarthII/2/',import.meta.url);
const width=2048,height=1024,data=Buffer.alloc(width*height*4);
for(let x=0;x<8;x++)for(let y=0;y<4;y++){
 const tile=jpeg.decode(fs.readFileSync(new URL(`${x}/${y}.jpg`,root)));
 if(tile.width!==256||tile.height!==256)throw Error('Unexpected tile dimensions');
 for(let r=0;r<256;r++)tile.data.copy(data,((3-y)*256+r)*width*4+x*1024,r*1024,(r+1)*1024);
}
fs.mkdirSync(new URL('../data/',import.meta.url),{recursive:true});
fs.writeFileSync(new URL('../data/earth.jpg',import.meta.url),jpeg.encode({data,width,height},95).data);
console.log('Earth texture: 2048 x 1024, 32 TMS tiles');
