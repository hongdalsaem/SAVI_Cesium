"""Optional browser performance & functional regression. Run npm start first.
BASELINE=1 compares hotfix.8. Synthetic 12,000-record catalog (not real Starlink).
"""
import os,subprocess,json,statistics
from playwright.sync_api import sync_playwright
baseline=os.getenv('BASELINE')=='1'
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),headless=True,args=['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
 try:
  p=b.new_page(viewport={'width':960,'height':640})
  p.set_default_timeout(90000);errors=[]
  p.on('pageerror',lambda e:(errors.append(str(e)),print('page error',e,flush=True)))
  p.on('console',lambda m:print('console error',m.text[:400],flush=True) if m.type=='error' else None)
  p.on('dialog',lambda d:d.accept())
  p.route('https://**/*',lambda r:r.abort())
  def instrument(r):
   response=r.fetch();s=response.text().replace('const gl=v.scene.context._gl','window.qaViewer=v;const gl=v.scene.context._gl',1)
   s=s.replace('S=window.satellite;','S={...window.satellite,propagate:(...a)=>{if(window.qa)qa.vdesCalls++;return window.satellite.propagate(...a)}};',1)
   # Measure actual Cesium entity property changes and individual point writes.
   hook="""window.qa={pointWrites:0,vdesCalls:0,entityAdds:0,entityRemovals:0,draws:{}};for(const method of ['add','removeAll']){const old=C.EntityCollection.prototype[method];C.EntityCollection.prototype[method]=function(...a){qa[method==='add'?'entityAdds':'entityRemovals']++;return old.apply(this,a)}};const pr=WebGL2RenderingContext.prototype,draw=pr.drawArrays;pr.drawArrays=function(mode,first,count){const k=mode+'/'+count;qa.draws[k]=(qa.draws[k]||0)+1;return draw.call(this,mode,first,count)};"""
   s=s.replace('const vdesFootprints=',hook+'const vdesFootprints=',1)
   if not baseline:s=s.replace('const stations=new C.CustomDataSource', 'window.qaNet=()=>commercial.stats();window.qaLos=()=>shipLinks.stats();window.qaOrbit=()=>orbitTracks.stats();const stations=new C.CustomDataSource',1)
   r.fulfill(response=response,body=s)
  p.route('**/js/main.js',instrument)
  def network_instrument(r):
   response=r.fetch();s=response.text()
   if baseline:
    assert 's.point.position=s.cart' in s
    s=s.replace('s.point.position=s.cart','window.qa.pointWrites++;s.point.position=s.cart').replace('s.point.position=s.state.cart','window.qa.pointWrites++;s.point.position=s.state.cart')
   r.fulfill(response=response,body=s)
  p.route('**/js/render/networks.js',network_instrument)
  if os.getenv('FALLBACK'):p.add_init_script("window.Worker=class extends Worker{constructor(u,...a){if(String(u).includes('commercialWorker.js'))throw Error('test blocked');super(u,...a)}}")
  p.goto('http://127.0.0.1:8000/',wait_until='domcontentloaded');p.wait_for_function("document.querySelector('#satlist label') || document.querySelector('#error').textContent!=='Ready'");assert p.locator('#error').inner_text()=='Ready',p.locator('#error').inner_text();p.wait_for_selector('#satlist label');print('Loaded',flush=True)
  p.evaluate("""()=>{qaViewer.clock.shouldAnimate=false;qaViewer.clock.currentTime=Cesium.JulianDate.fromIso8601('2026-12-30T12:00:00Z');document.getElementById('all').click();document.getElementById('closePopups').click();document.getElementById('shipAll').click()}""")
  p.select_option('#imagery','local');p.select_option('#frame','eci');p.uncheck('#coverage');p.uncheck('#orbit')
  p.locator('#shipPopups').click();print('Selected ships',flush=True)
  # Advance with a controlled time step, no network data yet.
  def ticks(on):
   (p.check if on else p.uncheck)('#links')
   return p.evaluate("""async()=>{let t=[];for(let i=0;i<12;i++){qaViewer.clock.currentTime=Cesium.JulianDate.addSeconds(qaViewer.clock.currentTime,60,new Cesium.JulianDate());let start=performance.now();qaViewer.clock.onTick.raiseEvent(qaViewer.clock);t.push(performance.now()-start);await new Promise(r=>setTimeout(r,30))}return t}""")
  p.evaluate('qaViewer.useDefaultRenderLoop=false');before=ticks(False);after=ticks(True);p.evaluate('qaViewer.useDefaultRenderLoop=true')
  print('VDES ship tick median ms LOS off/on',statistics.median(before),statistics.median(after),flush=True)
  if not baseline:
   p.wait_for_function('qaLos().paths>0',timeout=20000)
   l=p.evaluate('qaLos()');print('PASS VDES GPU LOS',l,flush=True)
   p.wait_for_function("qa.draws['1/'+(qaLos().segments*2)]>0")
   p.uncheck('#links');p.wait_for_function('qaLos().paths===0')
  data=subprocess.check_output(['node','--input-type=module','-e',"import {fixtureCatalog} from './tests/helpers/catalog.js';process.stdout.write(fixtureCatalog(12000,new Date('2026-12-30T12:00:00Z')))"])
  p.check('#coverage');p.check('#orbit')
  p.locator('#scenarioOpen').click();p.get_by_role('button',name='STARLINK',exact=True).click()
  f=p.locator('.designerForm');f.locator('input[type=file]').set_input_files({'name':'synthetic12000.tle','mimeType':'text/plain','buffer':data})
  p.wait_for_function("document.querySelector('.designerStatus').textContent.includes('12,000 valid TLE')")
  f.get_by_label('Visible on globe').check();p.get_by_role('button',name='Apply changes',exact=True).click();p.get_by_role('button',name='Cancel',exact=True).click()
  p.wait_for_function("document.querySelector('#footprintStatus').textContent.includes('Networks 12000 (density)')")
  p.wait_for_function("document.querySelector('#popups').textContent.includes('STARLINK:')")
  p.check('#links')
  if not baseline:
   p.wait_for_function("qaNet().points===12000 && qaNet().uploads>=1 && qaLos().paths>=6 && qaOrbit().paths===17 && qa.draws['0/12000']>0")
   print('PASS all 12000 valid points, single GPU point draw, full density, 17 orbit paths and selected ships',p.evaluate('qaNet()'),p.evaluate('qaLos()'),flush=True)
  # Pause (already paused), stable catalog: visibility toggle must not request repropagation.
  p.wait_for_timeout(1400)
  if not baseline:p.wait_for_function('!qaNet().pending')
  old=p.evaluate('qa.pointWrites');vdes=p.evaluate('qa.vdesCalls');req=p.evaluate('qaNet().requests') if not baseline else None
  p.uncheck('#links');p.check('#links');p.locator('#shipClear').click();p.locator('#shipAll').click()
  p.wait_for_timeout(1500)
  if not baseline:p.wait_for_function('!qaNet().pending')
  print('UI toggle/selection point writes:',p.evaluate('qa.pointWrites')-old,'network requests:',p.evaluate('qaNet().requests')-req if not baseline else 'baseline','main-thread SGP4 calls:',p.evaluate('qa.vdesCalls')-vdes,flush=True)
  if not baseline:assert p.evaluate('qaNet().requests')==req and p.evaluate('qa.vdesCalls')==vdes
  # Advance sim 60 s and wait one full network result. Compare exact counts.
  old=p.evaluate('qa.pointWrites')
  if not baseline:accept=p.evaluate('qaNet().accepted')
  p.evaluate("""()=>{qaViewer.clock.currentTime=Cesium.JulianDate.addSeconds(qaViewer.clock.currentTime,60,new Cesium.JulianDate());qaViewer.clock.onTick.raiseEvent(qaViewer.clock)}""")
  if baseline:p.wait_for_function(f'qa.pointWrites>={old+12000}')
  else:p.wait_for_function(f'qaNet().accepted>{accept}')
  print('Full catalog sample individual PointPrimitive writes:',p.evaluate('qa.pointWrites')-old,'status:',p.locator('#performanceStatus').inner_text(),flush=True)
  if not baseline:
   # VDES markers use Cesium entities; commercial GPU points use zero individual setters.
   assert p.evaluate('qa.pointWrites')-old<100
   assert p.evaluate('qaNet().points')==12000
   p.select_option('#frame','ecef');p.wait_for_function('qaNet().points===12000 && qaLos().paths>=6')
   p.locator('#networkList input').nth(3).uncheck();p.wait_for_function('qaNet().points===0')
   p.wait_for_function("!document.querySelector('#popups').textContent.includes('STARLINK:')")
   p.uncheck('#links');p.wait_for_function('qaLos().paths===0')
   if os.getenv('FALLBACK'):assert p.evaluate("qaNet().lanes.some(l=>l.fallback)");print('PASS cooperative commercial Worker fallback',flush=True)
   if os.getenv('MODE_CHECK'):
    p.evaluate('qaViewer.scene.morphTo2D(0)');p.wait_for_function('qaViewer.scene.mode===Cesium.SceneMode.SCENE2D')
    p.evaluate('qaViewer.scene.morphTo3D(0)');p.wait_for_function('qaViewer.scene.mode===Cesium.SceneMode.SCENE3D')
    print('PASS ECEF 2D/3D re-entry',flush=True)
  assert p.locator('#error').inner_text()=='Ready',p.locator('#error').inner_text()
  assert p.locator('.cesium-widget-errorPanel').count()==0
  assert not errors,errors
  print('PASS no browser errors',flush=True)
 finally:b.close()
