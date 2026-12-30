"""User-reported 108 + 651 + 10308 constellation mix (synthetic TLE fixtures).
Optional Playwright, npm start in another shell. NO real provider data.
CHROMIUM_PATH overrides browser. Delays only the bulk worker to verify isolation.
"""
import os,subprocess,json
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),headless=True,args=['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
 try:
  p=b.new_page(viewport={'width':1000,'height':660})
  p.set_default_timeout(90000);errors=[]
  p.on('pageerror',lambda e:(errors.append(str(e)),print('PAGE ERROR',e,flush=True)))
  p.on('console',lambda m:print('CONSOLE ERROR',m.text[:400],flush=True) if m.type=='error' else None)
  p.on('dialog',lambda d:d.accept());p.route('https://**/*',lambda r:r.abort())
  def instrument(r):
   response=r.fetch();s=response.text().replace('const gl=v.scene.context._gl','window.qaViewer=v;const gl=v.scene.context._gl',1)
   s=s.replace('const stations=new C.CustomDataSource','window.qaNet=()=>commercial.stats();window.qaLos=()=>shipLinks.stats();window.qaOrbits=()=>orbitTracks.stats();const stations=new C.CustomDataSource',1)
   r.fulfill(response=response,body=s)
  p.route('**/js/main.js',instrument)
  p.add_init_script("""window.qaDraws={};const w=WebGL2RenderingContext.prototype,old=w.drawArrays;w.drawArrays=function(m,f,n){const k=m+'/'+n;qaDraws[k]=(qaDraws[k]||0)+1;return old.call(this,m,f,n)};
  const original=Worker.prototype.postMessage;Worker.prototype.postMessage=function(m,...args){if(m.type==='init'&&m.groups){this.qaBulk=m.groups.reduce((n,g)=>n+g.records.length,0)>=10000;}if(this.qaBulk&&m.type==='sample'&&window.qaDelayBulk){setTimeout(()=>original.call(this,m,...args),1500);return;}return original.call(this,m,...args)};""")
  p.goto('http://127.0.0.1:8000/',wait_until='domcontentloaded')
  p.wait_for_function("document.querySelector('#satlist label')||document.querySelector('#error').textContent!=='Ready'")
  assert p.locator('#error').inner_text()=='Ready',p.locator('#error').inner_text()
  p.evaluate("""()=>{qaViewer.clock.shouldAnimate=false;qaViewer.clock.currentTime=Cesium.JulianDate.fromIso8601('2026-12-30T12:24:00Z');document.getElementById('all').click();document.getElementById('shipAll').click()}""")
  p.select_option('#imagery','local');p.select_option('#frame','eci')
  data=subprocess.check_output(['node','--input-type=module','-e',"""import fs from 'node:fs';import {baseline} from './js/scenario/model.js';import {fixtureCatalog} from './tests/helpers/catalog.js';const s=baseline(fs.readFileSync('data/VDES_16sat_2planes_20261211.tle','utf8'));for(const [id,n] of [['IRIDIUM',108],['ONEWEB',651],['STARLINK',10308]]){const g=s.networks.find(x=>x.id===id);g.tle=fixtureCatalog(n,new Date('2026-12-30T12:00:00Z'));g.enabled=id!=='STARLINK';}process.stdout.write(JSON.stringify(s));"""])
  p.locator('#scenarioOpen').click();p.locator('input[aria-label="Import scenario JSON"]').set_input_files({'name':'mixed-synthetic.json','mimeType':'application/json','buffer':data})
  p.get_by_role('button',name='Apply changes',exact=True).click();p.get_by_role('button',name='Cancel',exact=True).click()
  p.locator('#shipPopups').click()
  p.wait_for_function("qaNet().points===759&&qaDraws['0/108']>0&&qaDraws['0/651']>0")
  p.wait_for_function("document.querySelector('#footprintStatus').textContent.includes('Networks 759 (density)')")
  pre=p.evaluate('qaNet()');print('PASS 108 IRIDIUM + 651 ONEWEB before STARLINK',pre,flush=True)
  p.evaluate('window.qaDelayBulk=true;qaViewer.useDefaultRenderLoop=false')
  # Paused enables a new bulk lane without resetting the fast scientific sample.
  p.locator('#networkList input').nth(3).check()
  p.wait_for_function("qaNet().lanes.find(x=>x.id==='bulk').pending")
  f0=p.evaluate("qaNet().lanes.find(x=>x.id==='fast').accepted")
  p.evaluate("""async()=>{for(let i=0;i<10;i++){qaViewer.clock.currentTime=Cesium.JulianDate.addSeconds(qaViewer.clock.currentTime,1,new Cesium.JulianDate());qaViewer.clock.onTick.raiseEvent(qaViewer.clock);await new Promise(r=>setTimeout(r,65));}}""")
  f1=p.evaluate("qaNet().lanes.find(x=>x.id==='fast').accepted")
  print('FAST accepted while artificially delayed BULK pending:',f1-f0,p.evaluate('qaNet().lanes'),flush=True)
  assert f1>f0
  assert p.evaluate("qaNet().lanes.find(x=>x.id==='bulk').pending")
  p.evaluate('window.qaDelayBulk=false;qaViewer.useDefaultRenderLoop=true')
  p.wait_for_function("qaNet().points===11067 && qaOrbits().paths===19 && qaDraws['0/10308']>0")
  p.wait_for_function("document.querySelector('#footprintStatus').textContent.includes('Networks 11067 (density)')")
  p.wait_for_function("document.querySelector('#popups').textContent.includes('STARLINK:')")
  print('PASS all 11067 commercial points, VDES 16 + 3 representative orbits, density, LOS',p.evaluate('qaNet()'),p.evaluate('qaLos()'),flush=True)
  p.locator('#perfDetails summary').click()
  p.wait_for_function('!qaNet().pending')
  req=p.evaluate('qaNet().requests')
  p.select_option('#networkPoints','fast');p.wait_for_function('qaNet().renderedPoints===759 && qaNet().points===11067')
  p.select_option('#networkPoints','none');p.wait_for_function('!qaNet().drawing && qaNet().points===11067 && qaNet().renderedPoints===0')
  p.select_option('#networkPoints','all');p.select_option('#networkMotion','exact');p.select_option('#networkMotion','smooth')
  p.select_option('#renderScale','0.75');p.wait_for_function('qaViewer.resolutionScale===.75')
  p.wait_for_function('!qaNet().pending')
  assert p.evaluate('qaNet().requests')==req
  print('PASS render-only diagnostics and exact/smooth switch preserve analysis',flush=True)
  p.select_option('#frame','ecef');p.wait_for_function("qaNet().points===11067")
  p.locator('#networkList input').nth(3).uncheck()
  p.wait_for_function("qaNet().points===759 && qaOrbits().paths===18")
  p.wait_for_function("!document.querySelector('#popups').textContent.includes('STARLINK:')")
  p.wait_for_function("document.querySelector('#footprintStatus').textContent.includes('Networks 759 (density)')")
  assert p.locator('#error').inner_text()=='Ready',p.locator('#error').inner_text()
  assert p.locator('.cesium-widget-errorPanel').count()==0
  assert not errors,errors
  print('PASS ECEF, STARLINK hide, lower network density/LOS still available, no render/page errors',flush=True)
 finally:b.close()
