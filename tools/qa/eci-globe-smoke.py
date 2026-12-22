"""Optional raster regression. pip install playwright pillow; playwright install chromium.
Run npm start in a separate terminal; CHROMIUM_PATH may override executable.
Uses a fixed camera/clock and checks pixels in all four quadrants of globe.
"""
import io, os
from PIL import Image
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),
        headless=True, args=['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
    try:
        page=browser.new_page(viewport={'width':1280,'height':800}, device_scale_factor=1)
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.route('https://**/*', lambda route:route.abort())
        def instrument(route):
            response=route.fetch()
            source=response.text()
            assert 'const gl=v.scene.context._gl' in source
            route.fulfill(response=response,body=source.replace('const gl=v.scene.context._gl','window.qaViewer=v;const gl=v.scene.context._gl',1))
        page.route('**/js/main.js',instrument)
        page.add_init_script("""window.globeDraws=0;const proto=WebGL2RenderingContext.prototype,old=proto.drawElements;proto.drawElements=function(mode,n,...args){if(mode===4&&n===110592)window.globeDraws++;return old.call(this,mode,n,...args)};""")
        page.goto('http://127.0.0.1:8000/',wait_until='domcontentloaded')
        page.wait_for_selector('#satlist label')
        page.evaluate("""()=>{const v=qaViewer;v.clock.shouldAnimate=false;document.getElementById('clear').click();document.getElementById('shipClear').click();document.getElementById('axis').click();}""")
        page.select_option('#frame','eci')
        page.select_option('#imagery','grid')
        page.wait_for_function('window.globeDraws>0')
        def screenshot():
            page.evaluate("()=>new Promise(r=>qaViewer.scene.postRender.addEventListener(function once(){qaViewer.scene.postRender.removeEventListener(once);r()}))")
            data=page.locator('#globe canvas').first.screenshot(timeout=30000)
            return Image.open(io.BytesIO(data)).convert('RGB')
        def interior(img,ghost=False):
            w,h=img.size
            # Axis views are centered at the origin at 28,000 km. This sample
            # square is well inside the projected ellipsoid, not at its limb.
            for sx,sy in [(-1,-1),(1,-1),(-1,1),(1,1)]:
                pixels=[img.getpixel((w//2+sx*x,h//2+sy*y)) for x in range(12,61,8) for y in range(12,61,8)]
                good=sum((b>r+5 and g>r+3 and b>(16 if ghost else 30)) or (max(r,g,b)>55 and b>20) for r,g,b in pixels)
                assert good>=len(pixels)*.82,(sx,sy,good,len(pixels),img.size)
        for hour in ((0,18) if os.environ.get("QUICK") else (0,6,12,18)):
            page.evaluate("(h)=>{qaViewer.clock.currentTime=Cesium.JulianDate.fromIso8601('2026-12-12T'+String(h).padStart(2,'0')+':00:00Z');}",hour)
            for view in (['isometric'] if os.environ.get('QUICK') else ['axisPlus','axisMinus','equatorEdge','eclipticNormal','eclipticEdge','isometric'] if hour==0 else ['equatorEdge','isometric']):
                page.locator('#'+view).click()
                img=screenshot()
                interior(img)
                print('PASS grid full disk',hour,view,flush=True)
        page.select_option('#imagery','local')
        page.wait_for_timeout(1500)
        img=screenshot();interior(img)
        page.evaluate("()=>{qaViewer.clock.currentTime=Cesium.JulianDate.fromIso8601('2026-12-13T00:00:00Z')}")
        # Compare Earth texture across different TEME rotation angles.
        after=screenshot();interior(after)
        assert any(img.getpixel((img.width//2+x,img.height//2+y))!=after.getpixel((after.width//2+x,after.height//2+y)) for x in (-30,0,30) for y in (-30,0,30))
        print('PASS local texture and rotation',flush=True)
        page.check('#xray');page.select_option('#imagery','grid');interior(screenshot(),True)
        print('PASS X-Ray grid full disk',flush=True)
        page.uncheck('#xray')
        assert page.evaluate('()=>{const s=qaViewer.scene,p=s.pick(new Cesium.Cartesian2(s.canvas.clientWidth/2,s.canvas.clientHeight/2));return !!p?.primitive}')
        print('PASS opaque globe depth/pick',flush=True)
        page.uncheck('#xray');page.select_option('#frame','ecef')
        page.wait_for_function('qaViewer.scene.globe.show')
        page.select_option('#frame','eci');page.wait_for_function('!qaViewer.scene.globe.show')
        interior(screenshot())
        assert page.locator('#error').inner_text()=='Ready',page.locator('#error').inner_text()
        assert page.locator('.cesium-widget-errorPanel').count()==0
        assert not errors,errors
        print('PASS ECEF/ECI reentry; no script/render errors',flush=True)
        if os.environ.get('PREVIEW'):screenshot().save(os.environ['PREVIEW'])
    finally:
        browser.close()
