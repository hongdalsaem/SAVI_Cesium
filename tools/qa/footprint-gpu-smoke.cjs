const {chromium}=require('playwright');const assert=require('node:assert/strict');
(async()=>{
 const {fixtureCatalog}=await import('../../tests/helpers/catalog.js');
 const count=Number(process.env.FOOTPRINT_TEST_COUNT||120),fullFill=count<1000||process.env.FOOTPRINT_FULL_FILL==='1';
 const data=fixtureCatalog(count,new Date());
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
 try{
 const p=await b.newPage({viewport:{width:1280,height:800}}),errors=[];
 p.on('pageerror',e=>errors.push(String(e)));p.on('console',m=>{if(m.type()==='error'&&/shader|rendering|DeveloperError/i.test(m.text()))errors.push(m.text())});p.on('dialog',d=>d.accept());p.setDefaultTimeout(90000);
 await p.addInitScript(()=>{window.instanceDraws={};const proto=WebGL2RenderingContext.prototype,old=proto.drawElementsInstanced;proto.drawElementsInstanced=function(mode,n,type,offset,instances){const k=[mode,n,instances].join('/');window.instanceDraws[k]=(window.instanceDraws[k]||0)+1;return old.call(this,mode,n,type,offset,instances)};});
 await p.goto('http://127.0.0.1:8000/',{waitUntil:'domcontentloaded'});await p.waitForSelector('#satlist label');await p.locator('#imagery').selectOption('local');
 assert.equal(await p.locator('#coverageAll,#search').count(),0);
 assert.deepEqual(await p.locator('main > aside').first().locator('h3').allTextContents(),['DISPLAY','EARTH / FRAME','REFERENCE COLORS','CAMERA','SIMULATION']);
 assert.deepEqual(await p.locator('main > aside').last().locator('h3').allTextContents(),['SATELLITE NETWORKS+','VDES SATELLITES','ARCTIC VESSELS']);
 assert.match(await p.locator('#gpuStatus').innerText(),/WebGL2/);
 await p.locator('#all').click();await p.waitForFunction(()=>document.querySelector('#footprintStatus').textContent.includes('VDES 16'));
 await p.waitForFunction(()=>Object.keys(window.instanceDraws).some(k=>k.endsWith('/16')&&k.startsWith('4/')));
 console.log('PASS layout, WebGL2, selected 16 VDES fill issued on instanced draw');
 await p.locator('#clear').click();
 await p.locator('#commercialFootprints').selectOption('individual');
 if(!fullFill){await p.locator('#coverageAlpha').evaluate(x=>{x.value=0;x.dispatchEvent(new Event('input',{bubbles:true}))});}
 await p.locator('#scenarioOpen').click();await p.getByRole('button',{name:'STARLINK',exact:true}).click();
 const form=p.locator('.designerForm');await form.locator('input[type=file]').setInputFiles({name:'test-network.tle',mimeType:'text/plain',buffer:Buffer.from(data)});await p.waitForFunction(()=>document.querySelector('.designerStatus').textContent.includes('valid TLE pairs imported'));
 await form.getByLabel('Visible on globe').check();await p.getByRole('button',{name:'Apply changes',exact:true}).click();
 await p.waitForFunction(n=>document.querySelector('#footprintStatus').textContent.endsWith('Networks '+n),count);
 await p.waitForFunction(n=>Object.keys(window.instanceDraws).some(k=>k.endsWith('/'+n)&&k.startsWith('3/')),count);
 if(fullFill)await p.waitForFunction(n=>Object.keys(window.instanceDraws).some(k=>k.endsWith('/'+n)&&k.startsWith('4/')),count);
 assert.equal(await p.locator('#shiplist input:checked').count(),0);
 console.log('PASS all '+count+' enabled-network footprints submitted to WebGL without ship selection ('+(fullFill?'fill + outline':'outline only')+')');
 if(count>=1000&&fullFill){await p.locator('#coverageAlpha').evaluate(x=>{x.value=0;x.dispatchEvent(new Event('input',{bubbles:true}))});}
 await p.getByRole('button',{name:'Cancel',exact:true}).click();await p.locator('#frame').selectOption('eci');await p.waitForTimeout(700);
 if(process.env.FOOTPRINT_PREVIEW)await p.screenshot({path:process.env.FOOTPRINT_PREVIEW});
 await p.locator('#coverage').uncheck();await p.waitForFunction(()=>document.querySelector('#footprintStatus').textContent.endsWith('Networks 0'));
 await p.locator('#coverage').check();await p.waitForFunction(n=>document.querySelector('#footprintStatus').textContent.endsWith('Networks '+n),count);
 await p.locator('#networkList input').nth(3).uncheck();await p.waitForFunction(()=>document.querySelector('#footprintStatus').textContent.endsWith('Networks 0'));await p.locator('#frame').selectOption('ecef');
 assert.equal(await p.locator('.cesium-widget-errorPanel').count(),0);assert.equal(await p.locator('#error').innerText(),'Ready');assert.deepEqual(errors,[]);
 console.log('PASS ECI/ECEF, footprint toggle, network hide, no render/shader errors');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
