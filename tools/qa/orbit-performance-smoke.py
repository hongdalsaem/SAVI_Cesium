"""Optional Chromium orbit regression. pip install playwright; playwright install chromium.
Run npm start separately; CHROMIUM_PATH overrides executable. BASELINE=1
instruments hotfix.7 to measure the former main-thread path. No production hooks.
"""
import os,json,statistics
from playwright.sync_api import sync_playwright
baseline=os.environ.get('BASELINE')=='1'
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),headless=True,args=['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
    try:
        p=b.new_page(viewport={'width':1280,'height':800})
        p.set_default_timeout(90000)
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.on('dialog',lambda d:d.accept())
        p.route('https://**/*',lambda r:r.abort())
        def instrument(r):
            response=r.fetch()
            s=response.text()
            assert 'S=window.satellite;' in s
            s=s.replace('S=window.satellite;','S={...window.satellite,propagate:(...a)=>{window.qaPropagations++;return window.satellite.propagate(...a)}};',1)
            s=s.replace('const gl=v.scene.context._gl','window.qaViewer=v;const gl=v.scene.context._gl',1)
            if not baseline:
                needle='const epoch=C.JulianDate.clone(v.clock.currentTime);'
                assert needle in s
                s=s.replace(needle,'window.qaOrbits=()=>orbitTracks.stats();'+needle,1)
            r.fulfill(response=response,body=s)
        p.route('**/js/main.js',instrument)
        p.add_init_script("""window.qaPropagations=0;window.qaLineDraws={};const pr=WebGL2RenderingContext.prototype,draw=pr.drawArrays;pr.drawArrays=function(mode,first,count){if(mode===1)window.qaLineDraws[count]=(window.qaLineDraws[count]||0)+1;return draw.call(this,mode,first,count)};""")
        p.goto('http://127.0.0.1:8000/',wait_until='domcontentloaded')
        p.wait_for_selector('#satlist label')
        p.evaluate("""()=>{qaViewer.clock.shouldAnimate=false;qaViewer.clock.currentTime=Cesium.JulianDate.fromIso8601('2026-12-30T12:00:00Z');document.getElementById('all').click();}""")
        p.select_option('#imagery','local')
        p.uncheck('#coverage');p.uncheck('#links')
        p.select_option('#frame','eci')
        if not baseline:
            p.wait_for_function('qaOrbits().paths===16 && qaOrbits().uploads>=1&&qaLineDraws[3840]>0')
            assert p.evaluate('qaOrbits().worker'),p.evaluate('qaOrbits()')
            print('PASS 16 VDES paths, 1920 segments in a single GPU line draw; dedicated worker active',p.evaluate('qaOrbits()'),flush=True)
        # Isolate synchronous tick work. Advance 60 simulated seconds for each
        # step and yield after each step so the browser and worker can run.
        def measure():
            return p.evaluate("""async()=>{let count=0,durations=[];for(let i=0;i<12;i++){
              qaViewer.clock.currentTime=Cesium.JulianDate.addSeconds(qaViewer.clock.currentTime,60,new Cesium.JulianDate());
              let n=qaPropagations,t=performance.now();qaViewer.clock.onTick.raiseEvent(qaViewer.clock);
              durations.push(performance.now()-t);count+=qaPropagations-n;
              await new Promise(r=>setTimeout(r,35));
            }return {calls:count,ms:durations}}""")
        on=measure()
        p.uncheck('#orbit')
        if not baseline:
            p.wait_for_function('qaOrbits().paths===0')
            before=p.evaluate('qaOrbits().requested')
        off=measure()
        print('MEASURE',json.dumps({'baseline':baseline,'on_calls':on['calls'],'off_calls':off['calls'],'on_median_ms':statistics.median(on['ms']),'off_median_ms':statistics.median(off['ms'])}),flush=True)
        if not baseline:
            assert on['calls']==off['calls'],(on,off)
            assert p.evaluate('qaOrbits().requested')==before
            print('PASS disabled: no orbit processing; enabled: no extra main-thread SGP4 calls',flush=True)
            p.check('#orbit')
            p.wait_for_function('qaOrbits().paths===16')
            p.select_option('#frame','ecef')
            p.wait_for_function('qaOrbits().paths===16 && qaOrbits().resultMs!==null && !qaViewer.scene.globe.translucency.enabled')
            p.select_option('#frame','eci');p.wait_for_function('qaOrbits().paths===16')
            p.locator('#clear').click();p.wait_for_function('qaOrbits().paths===0')
            p.locator('#all').click();p.wait_for_function('qaOrbits().paths===16')
            print('PASS toggle, ECI/ECEF, clear/restore all; no stale orbit batch',flush=True)
            # Commercial synthetic planes: same old representative policy.
            p.locator('#scenarioOpen').click()
            p.get_by_role('button',name='STARLINK',exact=True).click()
            f=p.locator('.designerForm')
            f.get_by_label('Orbit source').select_option('synthetic')
            f.get_by_label('Visible on globe').check()
            f.get_by_label('Demo planes').fill('2')
            p.get_by_role('button',name='Apply changes',exact=True).click()
            p.get_by_role('button',name='Cancel',exact=True).click()
            p.wait_for_function('qaOrbits().paths===18 && qaLineDraws[4224]>0')
            p.locator('#shipAll').click();p.locator('#shipPopups').click()
            p.wait_for_function("document.querySelector('#popups').textContent.includes('STARLINK')")
            assert p.evaluate('qaOrbits().paths')==18
            print('PASS 2 commercial representative paths + 16 VDES; ship LOS popup retained',flush=True)
            p.locator('#networkList input').nth(3).uncheck()
            p.wait_for_function('qaOrbits().paths===16')
            # Verify 2D fallback and return to 3D using ECEF.
            p.select_option('#frame','ecef')
            p.wait_for_function('qaOrbits().paths===16')
            p.evaluate('qaViewer.scene.morphTo2D(0)')
            p.wait_for_function('qaViewer.scene.mode===Cesium.SceneMode.SCENE2D')
            p.wait_for_timeout(500)
            p.evaluate('qaViewer.scene.morphTo3D(0)')
            p.wait_for_function('qaViewer.scene.mode===Cesium.SceneMode.SCENE3D')
            print('PASS commercial hide; ECEF 2D/3D mode re-entry',flush=True)
            if os.environ.get('PREVIEW'):p.screenshot(path=os.environ['PREVIEW'])
        assert p.locator('#error').inner_text()=='Ready',p.locator('#error').inner_text()
        assert p.locator('.cesium-widget-errorPanel').count()==0
        assert not errors,errors
        print('PASS no browser errors',flush=True)
    finally:b.close()
