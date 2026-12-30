Optional browser functional smoke checks. These are not dependencies of the application.
Requires Playwright and a Chromium installation; run npm start in another terminal.
With Playwright available to Node (e.g. npm install --no-save --package-lock=false playwright in a disposable copy,
then npx playwright install chromium), run:
  node tools/qa/ui-smoke.cjs
  node tools/qa/import-smoke.cjs
Optionally set CHROMIUM_PATH to your Chromium executable. Uses localhost port 8000.
The scripts use fresh browser contexts and do not write or change saved scenarios.

Optional large-catalog test: node tools/qa/large-catalog-smoke.cjs (12,000 synthetic TLEs, not real Starlink data).

VDES network source / visibility / bundled and local TLE / scenario export: node tools/qa/vdes-network-smoke.cjs

Uniform TLE form geometry and navigation: node tools/qa/network-form-parity.cjs

GPU footprints and real instanced WebGL draws: node tools/qa/footprint-gpu-smoke.cjs
Set FOOTPRINT_TEST_COUNT=12000 for a large synthetic outline-only test (software WebGL is slow).
For a 12,000-record fill + outline draw-call check, additionally set FOOTPRINT_FULL_FILL=1.

Dense coverage and worker smoke: node tools/qa/density-smoke.cjs (12,000 synthetic TLEs; software-WebGL timings are not hardware benchmarks).

ECI full-disk raster checks: python tools/qa/eci-globe-smoke.py (optional Python test only; install playwright and pillow). The application remains pure JavaScript.

Orbit worker and GPU path regression: python tools/qa/orbit-performance-smoke.py
(BASELINE=1 when running against hotfix.7). Visual test: python tools/qa/orbit-visual-smoke.py
(LARGE=1 for 12,000 synthetic TLEs; FALLBACK=1 to simulate blocked Worker).
These Python scripts are optional QA only; the app remains pure JavaScript.

Maritime LOS / dense point regression: python tools/qa/los-network-performance.py
(BASELINE=1 against hotfix.8; FALLBACK=1 simulates blocked commercial Worker;
MODE_CHECK=1 checks ECEF 2D/3D reentry). 12,000 synthetic TLEs, all 6 ships.
Playwright instruments the baseline setter in memory; no production test hooks.

Mixed constellation isolation: python tools/qa/mixed-constellation-smoke.py. Synthetic catalogs of the user's counts (108/651/10,308), artificial bulk Worker delay, actual WebGL draw counts, render-only diagnostics, ECI/ECEF and hide. Not an FPS benchmark.
