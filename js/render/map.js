export async function setupMap(C,v,$,report){
 const globe=v.scene.globe; let base,detail,grid,failed=false,errors=0,pending=0;
 try{base=v.imageryLayers.addImageryProvider(await C.SingleTileImageryProvider.fromUrl('/data/earth.jpg',{rectangle:C.Rectangle.MAX_VALUE,credit:'Natural Earth II'}));}catch(e){report(e);}
 const provider=new C.UrlTemplateImageryProvider({url:'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',tilingScheme:new C.WebMercatorTilingScheme(),maximumLevel:19,credit:'Esri World Imagery'});
 detail=v.imageryLayers.addImageryProvider(provider);detail.show=false;
 provider.errorEvent.addEventListener(e=>{e.retry=false;if(++errors>=3){failed=true;detail.show=false;}});
 grid=v.imageryLayers.addImageryProvider(new C.GridImageryProvider({tilingScheme:new C.GeographicTilingScheme()}));grid.show=false;
 globe.tileLoadProgressEvent.addEventListener(n=>pending=n);
 let previousSpace=false,savedMode='hybrid';
 function update(){const space=$('frame').value==='eci';const select=$('imagery');if(space!==previousSpace){if(space){savedMode=select.value;if(!['local','grid'].includes(select.value))select.value='local';}else select.value=savedMode;previousSpace=space;}for(const option of select.options)option.disabled=space&&['hybrid','esri'].includes(option.value);$('imageryHint').textContent=space?'ECI: Local / Grid only':'ECEF: Hybrid detail below 3,000 km; Esri requires internet.';const h=v.camera.positionCartographic.height,mode=$('imagery').value;if(base)base.show=!space&&mode!=='grid';grid.show=!space&&mode==='grid';detail.show=!space&&!failed&&navigator.onLine&& (mode==='esri'||(mode==='hybrid'&&h<3000000));$('status').textContent=space?`SPACE VIEW · ${mode==='grid'?'GRID':'LOCAL TEXTURE'}`:`${detail.show?'ONLINE DETAIL':grid.show?'GRID':failed?'OFFLINE FALLBACK':'LOCAL BASE'} · ${pending} tiles`; $('height').textContent=`${(h/1000).toFixed(2)} km`;
 const canvas=v.scene.canvas,x=canvas.clientWidth/2,y=canvas.clientHeight/2;const pick=xx=>{const ray=v.camera.getPickRay(new C.Cartesian2(xx,y));return ray?globe.pick(ray,v.scene):undefined;};const a=pick(x-50),b=pick(x+50);$('scale').textContent=!space&&a&&b?`${(C.Cartesian3.distance(a,b)/1000).toPrecision(3)} km / 100 px`:'—';}
 $('imagery').onchange=update;$('frame').addEventListener('change',update);window.addEventListener('online',()=>{failed=false;errors=0;update()});window.addEventListener('offline',update);
 setInterval(()=>{try{update()}catch(e){report(e)}},500);update();
}
