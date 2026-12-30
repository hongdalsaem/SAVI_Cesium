// Aggregate every valid cap onto a 2-degree geodetic grid. Range increments
// avoid drawing thousands of overlapping transparent meshes every frame.
const PI=Math.PI,TAU=2*PI;
export const WIDTH=180,HEIGHT=90,DETAIL_LIMIT=384;
export const coverageMode=(mode,count)=>mode==='auto'?(count>DETAIL_LIMIT?'density':'individual'):mode;
export function coverageGrid(caps,w=WIDTH,h=HEIGHT){
 const dx=TAU/w,dy=PI/h,diff=new Int32Array(h*(w+1)),sins=[],cosines=[];
 for(let y=0;y<h;y++){const lat=-PI/2+(y+.5)*dy;sins[y]=Math.sin(lat);cosines[y]=Math.cos(lat);}
 const mod=x=>((x%w)+w)%w;
 function add(y,a,b){if(b<a)return;const off=y*(w+1);if(b-a+1>=w){diff[off]++;diff[off+w]--;return;}
  a=mod(a);b=mod(b);if(a<=b){diff[off+a]++;diff[off+b+1]--;}else{diff[off+a]++;diff[off+w]--;diff[off]++;diff[off+b+1]--;}}
 for(const {lat,lon,angle} of caps){
  if(![lat,lon,angle].every(Number.isFinite)||angle<=0)continue;
  const s=Math.sin(lat),c=Math.cos(lat),limit=Math.cos(angle);
  const lo=Math.max(0,Math.ceil((lat-angle+PI/2)/dy-.5)),hi=Math.min(h-1,Math.floor((lat+angle+PI/2)/dy-.5));
  for(let y=lo;y<=hi;y++){
   const denom=c*cosines[y],v=limit-s*sins[y];
   if(denom<1e-12){if(v<=0)add(y,0,w-1);continue;}
   const x=v/denom;if(x>1)continue;if(x<=-1){add(y,0,w-1);continue;}
   const half=Math.acos(x);add(y,Math.ceil((lon-half+PI)/dx-.5),Math.floor((lon+half+PI)/dx-.5));
  }
 }
 const out=new Uint32Array(w*h);
 for(let y=0;y<h;y++){let n=0;for(let x=0;x<w;x++){n+=diff[y*(w+1)+x];out[y*w+x]=n;}}
 return out;
}
// Premultiplied RGB sums plus *unclamped* weight. Independent lanes can
// contribute asynchronously while preserving the original color mixture.
export function densityAccum(groups,w=WIDTH,h=HEIGHT){
 const n=w*h,out=new Float32Array(n*4);
 for(const group of groups){const grid=coverageGrid(group.caps,w,h),scale=Math.max(1,group.caps.reduce((sum,p)=>sum+(1-Math.cos(p.angle))/2,0)/2);
  for(let i=0;i<n;i++){const a=1-Math.exp(-grid[i]/scale),j=4*i;out[j]+=group.color.red*a;out[j+1]+=group.color.green*a;out[j+2]+=group.color.blue*a;out[j+3]+=a;}
 }
 return out;
}
export function mixDensity(parts,w=WIDTH,h=HEIGHT){
 const out=new Uint8Array(w*h*4),valid=parts.filter(Boolean);
 for(let j=0;j<out.length;j+=4){let r=0,g=0,b=0,a=0;for(const p of valid){r+=p[j];g+=p[j+1];b+=p[j+2];a+=p[j+3];}
  if(a>0){out[j]=Math.round(255*r/a);out[j+1]=Math.round(255*g/a);out[j+2]=Math.round(255*b/a);out[j+3]=Math.round(255*Math.min(1,a));}
 }
 return out;
}
export function compositeDensity(groups,w=WIDTH,h=HEIGHT){return mixDensity([densityAccum(groups,w,h)],w,h);}
const VS=`
in vec2 a_uv;
out vec2 v_uv;
void main(){
 float lon=(a_uv.x*2.-1.)*3.141592653589793;
 float lat=(a_uv.y-.5)*3.141592653589793;
 vec3 normal=vec3(cos(lat)*cos(lon),cos(lat)*sin(lon),sin(lat));
 vec3 k=normal*vec3(1.,1.,.9933056200098587);
 vec3 p=6378137.*k/sqrt(dot(k,normal))+25000.*normal;
 gl_Position=czm_modelViewProjection*vec4(p,1.);v_uv=a_uv;czm_vertexLogDepth();
}`;
const FS=`
in vec2 v_uv;uniform sampler2D u_density;uniform float u_alpha;
void main(){vec4 c=texture(u_density,v_uv);if(c.a<.001)discard;out_FragColor=vec4(c.rgb,c.a*u_alpha);czm_writeLogDepth();}
`;
export function densityLayer(C,v,earth,$){
 let data=null,count=0,dirty=false,texture=null,va=null,shader=null,cmd=null,destroyed=false,alpha=0;
 const matrix=new C.Matrix4(),rotation=new C.Matrix3();
 const layer={
 set(groups){count=groups.reduce((n,g)=>n+g.caps.length,0);data=count?compositeDensity(groups):null;dirty=true;},
 setPixels(pixels,n){count=n;data=pixels;dirty=true;},
 clear(){count=0;data=null;dirty=false;},
 get count(){return count;},
 update(fs){
  if(!count||!fs.passes.render||fs.mode!==C.SceneMode.SCENE3D||!$('coverage').checked)return;
  // A density field has no per-satellite outline; it uses the fill slider.
  alpha=Number($('coverageAlpha').value)/100;if(alpha<=0)return;
  if(!cmd){
   const context=fs.context,uv=[],indices=[],w=180,h=90;
   for(let y=0;y<=h;y++)for(let x=0;x<=w;x++)uv.push(x/w,y/h);
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){const a=y*(w+1)+x,b=a+1,c=a+w+1,d=c+1;indices.push(a,b,c,b,d,c);}
   const vb=C.Buffer.createVertexBuffer({context,typedArray:new Float32Array(uv),usage:C.BufferUsage.STATIC_DRAW});
   const ib=C.Buffer.createIndexBuffer({context,typedArray:new Uint16Array(indices),usage:C.BufferUsage.STATIC_DRAW,indexDatatype:C.IndexDatatype.UNSIGNED_SHORT});
   va=new C.VertexArray({context,attributes:[{index:0,vertexBuffer:vb,componentsPerAttribute:2,componentDatatype:C.ComponentDatatype.FLOAT}],indexBuffer:ib});
   shader=C.ShaderProgram.fromCache({context,vertexShaderSource:VS,fragmentShaderSource:FS,attributeLocations:{a_uv:0}});
   texture=new C.Texture({context,width:WIDTH,height:HEIGHT,pixelFormat:C.PixelFormat.RGBA,pixelDatatype:C.PixelDatatype.UNSIGNED_BYTE,flipY:false,sampler:new C.Sampler({wrapS:C.TextureWrap.REPEAT,wrapT:C.TextureWrap.CLAMP_TO_EDGE,minificationFilter:C.TextureMinificationFilter.LINEAR,magnificationFilter:C.TextureMagnificationFilter.LINEAR})});
   cmd=new C.DrawCommand({vertexArray:va,primitiveType:C.PrimitiveType.TRIANGLES,count:indices.length,shaderProgram:shader,renderState:C.RenderState.fromCache({depthTest:{enabled:true},depthMask:false,blending:C.BlendingState.ALPHA_BLEND}),uniformMap:{u_density:()=>texture,u_alpha:()=>alpha},modelMatrix:matrix,boundingVolume:new C.BoundingSphere(C.Cartesian3.ZERO,6410000),cull:false,pass:C.Pass.TRANSLUCENT,owner:layer});dirty=true;
  }
  if(dirty){texture.copyFrom({source:{width:WIDTH,height:HEIGHT,arrayBufferView:data}});dirty=false;}
  if(earth.space()){C.Matrix3.transpose(C.Transforms.computeTemeToPseudoFixedMatrix(fs.time),rotation);C.Matrix4.fromRotationTranslation(rotation,C.Cartesian3.ZERO,matrix);}else C.Matrix4.clone(C.Matrix4.IDENTITY,matrix);
  fs.commandList.push(cmd);
 },
 isDestroyed(){return destroyed;},destroy(){va?.destroy();shader?.destroy();texture?.destroy();destroyed=true;}
 };
 v.scene.primitives.add(layer);return layer;
}
