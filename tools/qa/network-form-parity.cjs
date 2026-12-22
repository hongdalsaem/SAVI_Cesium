// Verify the actual rendered geometry of the two shared network forms.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
try{
 const page=await b.newPage({viewport:{width:1600,height:950}});page.on('dialog',d=>d.accept());
 const click=name=>page.getByRole('button',{name,exact:true}).click();
 await page.goto('http://127.0.0.1:8000/',{waitUntil:'domcontentloaded',timeout:45000});await page.waitForSelector('#satlist label',{timeout:45000});await page.locator('#imagery').selectOption('local');await page.locator('#scenarioOpen').click();
 const form=page.locator('.designerForm');
 const geometry=()=>form.evaluate(f=>[...f.querySelectorAll('[data-field],input[type=file]')].map(n=>{const r=n.getBoundingClientRect(),p=f.getBoundingClientRect();return [n.dataset.field||'file',r.x-p.x,r.y-p.y+f.scrollTop,r.width,r.height].map(x=>typeof x==='number'?Math.round(x):x)}));
 await click('ONEWEB');const one=await geometry();await click('VDES');const vd=await geometry();assert.deepEqual(vd,one);
 if(process.env.FORM_PREVIEW)await form.screenshot({path:process.env.FORM_PREVIEW});
 await form.getByLabel('Orbit source').selectOption('planes');await click('Edit VDES orbital planes');
 await click('Cancel');await page.locator('#scenarioOpen').click();assert.equal(await form.getByLabel('Orbit source').inputValue(),'tle');assert.equal(await page.locator('.designerSubnav').isHidden(),true);
 assert.deepEqual(await geometry(),one);
 console.log('PASS exact pixel-rounded TLE field geometry; cancel/reopen returns from discarded design mode to uniform VDES TLE form');
}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
