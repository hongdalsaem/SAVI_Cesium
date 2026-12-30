"""Optional visual and large-catalog regression (Python Playwright + Pillow).
Run npm start separately; set CHROMIUM_PATH. LARGE=1 loads 12,000 synthetic TLEs.
FALLBACK=1 simulates a blocked Web Worker and checks cooperative sampling.
"""
import io,os,subprocess
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),headless=True,args=['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
    try:
        p=b.new_page(viewport={'width':1280,'height':800})
        errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
        p.route('https://**/*',lambda r:r.abort())
        def instrument(r):
            response=r.fetch();s=response.text().replace('const gl=v.scene.context._gl','window.qaViewer=v;const gl=v.scene.context._gl',1)
            needle='const epoch=C.JulianDate.clone(v.clock.currentTime);'
            r.fulfill(response=response,body=s.replace(needle,'window.qaOrbits=()=>orbitTracks.stats();'+needle,1))
        p.route('**/js/main.js',instrument)
        if os.environ.get('FALLBACK'):p.add_init_script("window.Worker=class extends Worker {constructor(url,...args){if(String(url).includes('orbitWorker.js'))throw Error('test: blocked orbit worker');super(url,...args)}};")
        p.goto('http://127.0.0.1:8000/',wait_until='domcontentloaded')
        p.wait_for_selector('#satlist label')
        p.evaluate("""()=>{qaViewer.clock.shouldAnimate=false;qaViewer.clock.currentTime=Cesium.JulianDate.fromIso8601('2026-12-30T12:00:00Z');document.getElementById('all').click();document.getElementById('closePopups').click();}""")
        p.select_option('#imagery','local')
        p.uncheck('#coverage');p.uncheck('#links')
        def shot():
            p.evaluate("()=>new Promise(r=>qaViewer.scene.postRender.addEventListener(function once(){qaViewer.scene.postRender.removeEventListener(once);r()}))")
            return Image.open(io.BytesIO(p.locator('#globe canvas').first.screenshot(timeout=40000))).convert('RGB')
        for frame in ['eci','ecef']:
            p.select_option('#frame',frame);p.locator('#isometric').click()
            p.check('#orbit');p.wait_for_function('qaOrbits().paths===16 && qaOrbits().uploads>=1')
            on=shot()
            p.uncheck('#orbit');p.wait_for_function('qaOrbits().paths===0')
            off=shot()
            # Count colored line pixels outside globe disk but near satellite shell.
            w,h=on.size;cx,cy=w/2,h/2;points=0
            for y in range(max(0,int(cy-190)),min(h,int(cy+190))):
                for x in range(max(0,int(cx-190)),min(w,int(cx+190))):
                    r2=(x-cx)**2+(y-cy)**2
                    if not 150**2<=r2<=190**2:continue
                    a=on.getpixel((x,y));c=off.getpixel((x,y))
                    if sum(abs(i-j) for i,j in zip(a,c))>85:points+=1
            assert points>50,(frame,points)
            print('PASS visible orbit pixels',frame,points,flush=True)
            if os.environ.get('PREVIEW'):on.save(os.environ['PREVIEW']+'-'+frame+'.png')
        if os.environ.get('FALLBACK'):
            assert p.evaluate('qaOrbits().workerFailed')
            print('PASS worker-blocked cooperative fallback',flush=True)
        if os.environ.get('LARGE'):
            p.check('#orbit');p.check('#coverage')
            data=subprocess.check_output(['node','--input-type=module','-e',"import {fixtureCatalog} from './tests/helpers/catalog.js';process.stdout.write(fixtureCatalog(12000,new Date('2026-12-30T12:00:00Z')))"])
            p.locator('#scenarioOpen').click();p.get_by_role('button',name='STARLINK',exact=True).click()
            f=p.locator('.designerForm');f.locator('input[type=file]').set_input_files({'name':'synthetic12000.tle','mimeType':'text/plain','buffer':data})
            p.wait_for_function("document.querySelector('.designerStatus').textContent.includes('12,000 valid TLE')")
            f.get_by_label('Visible on globe').check();p.get_by_role('button',name='Apply changes',exact=True).click();p.get_by_role('button',name='Cancel',exact=True).click()
            p.wait_for_function("document.querySelector('#footprintStatus').textContent.includes('Networks 12000 (density)') && qaOrbits().paths===17",timeout=90000)
            p.locator('#shipAll').click();p.locator('#shipPopups').click()
            p.wait_for_function("document.querySelector('#popups').textContent.includes('STARLINK:')",timeout=90000)
            print('PASS 12,000 records + density + representative orbit + vessel LOS',flush=True)
            p.select_option('#frame','eci');p.wait_for_function('qaOrbits().paths===17',timeout=90000)
            p.locator('#networkList input').nth(3).uncheck();p.wait_for_function('qaOrbits().paths===16',timeout=90000)
        assert p.locator('#error').inner_text()=='Ready',p.locator('#error').inner_text()
        assert p.locator('.cesium-widget-errorPanel').count()==0
        assert not errors,errors
        print('PASS no browser errors',flush=True)
    finally:b.close()
