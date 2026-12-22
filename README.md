# SAVI-Cesium v0.1.0-alpha.6-dev.2-hotfix.7 — ECI Full Globe Compatibility

PC main branch / Windows & macOS / JavaScript · CesiumJS 1.127.0 · satellite.js 5.0.0 · Node.js 20+ (22 recommended). No Python.

## 1. Baseline protection
This hotfix is extracted from alpha.6-dev.2-hotfix.6. Previous source archives remain unchanged.
Stable ancestor SHA-256:
`f3788ef11a3efa8e9362ed19c24e9ec83692271cebe235dc085a6dfc97d6fcab`.
Keep each release in its own directory; stop the active server (Ctrl+C) before switching, since both use port 8000.
To return to the exact previous program, open the backed-up alpha.5-hotfix.3 directory and run its existing start script.
The editor's Reset to baseline followed by Apply restores the bundled TLE-based default *scenario*, not the old rendering/UI code.

## 2. Installation
Unzip into a new folder. Windows PowerShell:
```powershell
.\install_windows.bat
.\run_windows.bat
```
macOS Terminal:
```bash
bash install_macos.sh
bash run_macos.sh
```
Open http://127.0.0.1:8000 in a WebGL-capable desktop browser.
First installation requires npm network access. Setup creates the local Natural Earth II texture from bundled Cesium assets.
The supplied lockfile pins the tested dependency graph. The source archive excludes node_modules and generated earth.jpg.

## 3. Scenario Designer
The editor shows live/draft status and draft counts (networks, VDES satellites, stations, vessels, routes), keeps selected records across tabs, validates range/input errors, and keeps malformed waypoint text available for correction. Route deletion is prevented while assigned to a vessel. The live sidebar visibility change is merged with unrelated draft edits; an explicit draft visibility edit/import/reset takes priority. The window is clamped to the browser viewport when dragged or resized.

The existing top bar is unchanged apart from version text. The right panel is ordered SATELLITE NETWORKS, VDES SATELLITES, ARCTIC VESSELS. SIMULATION is now below CAMERA in the left panel. VDES search and the redundant All satellites footprint switch are removed. The common tabs are Networks, Ground stations, Vessels and Routes; VDES and commercial TLE forms share the same labels, field order and file picker. VDES name remains read-only. VDES orbital planes are a nested page accessible only after choosing Designed orbital planes in VDES. Use the back button to return without losing the draft. Right-hand SATELLITE NETWORKS heading, trailing + button, opens a draggable, resizable, non-modal editor. Minimize (−), reopen with +, close (×), Esc. The simulation continues.
- Networks: create/edit/delete a network; choose TLE import or synthetic demo, name, color, minimum elevation and visibility. VDES is a reserved sixth network, enabled by default; see §4. Five default commercial entries IRIDIUM, INMARSAT, VSAT, STARLINK, ONEWEB are inactive with no TLE data. VSAT is a service category; use the specific spacecraft of the intended provider, not a generic real constellation.
- Networks → VDES → Designed orbital planes → Edit VDES orbital planes: VDES altitude, inclination, satellites per plane, RAAN, phase, name; add/remove each independent plane. Global VDES minimum elevation is editable.
- Ground stations: WGS84 longitude/latitude and antenna height; markers follow Earth's rotation in Space View. No RF/link analysis for ground stations in dev.2.
- Vessels: name, speed in knots, round-trip phase and route assignment; add/remove. Phase 0 is route start, 1 is return departure, 2 is the completed cycle.
- Routes: named longitude,latitude waypoint list; add/remove; assign a valid route to every vessel. Great-circle segment interpolation; **not for real-world route planning or navigation**.
- Apply changes validates model and SGP4 initialization, then updates only affected simulation layers. The simulation clock, frame, display flags, existing selection and unrelated popups/tracking are preserved. VDES changes rebind surviving satellite popups and release SAT tracking; vessel/route changes recreate vessel entities and reopen surviving ship popups (positions may change), releasing Ship tracking. VDES changes or minimum elevation changes reset VDES availability statistics; vessel/route changes also reset affected fleet statistics. Synthetic epoch is fixed to app launch. Cancel/close discards unapplied edits after confirmation. The Apply button is disabled for a clean draft.
- Export JSON downloads the validated draft, including imported TLEs. Import JSON replaces the draft only; Apply to activate. No automatic persistence: export to retain the scenario across restarts.
- Reset to baseline resets the draft to the bundled VDES TLE and default fleet; Apply to activate it.

## 4. VDES network

VDES is now an independent entry under SATELLITE NETWORKS and in the Networks tab of Scenario Designer. It is reserved (cannot be deleted or renamed); disable visibility to hide it. The 16 existing VDES satellite selections, popups, tracking, plane colors, footprints and vessel LOS are retained. The VDES network checkbox hides all VDES satellites, orbits, footprints, LOS and satellite popups, preserves selection, releases SAT tracking, and resets VDES availability statistics. Showing it again restores existing selected popups. Ship popups remain open and show VDES HIDDEN; commercial LOS remains independent. Ship marker LOS color and cumulative availability/handovers remain VDES-specific.

Two source modes:
- **Designed orbital planes (optional)**: same original 2 planes / 8 satellites each / 600 km / 85° inclination / RAAN 0° and 90° / initial phase 0° and 22.5°. Epoch is app launch; Edit VDES orbital planes opens the nested VDES-only plane editor, with a back button to VDES settings.
- **TLE (manual import; default)**: on startup, the program reads the bundled VDES TLE file directly and displays its 16 satellites. No manual action is needed. Use the same Choose File control as the other networks, then Apply changes. To restore the bundled catalog, select the included data file through Choose File, or reset the scenario. A missing, empty or invalid startup file raises an error instead of silently regenerating the design. The bundled `data/VDES_16sat_2planes_20261211.tle` is a synthetic 3LE catalog based on the default design, epoch 2026-12-11 00:00:00 UTC, artificial catalog IDs 90000–90015. It is NOT an observational catalog. Reproduce the file with `node tools/generate-vdes-tle.js` (writes TLE text to stdout). An optional UTC timestamp changes the epoch. Apply changes to activate it. SGP4 uses the imported TLE epochs rather than the app launch epoch; instantaneous satellite positions differ from designed mode if epochs differ. Imported catalog records with unique VDES-Pn-k names retain their satellite identities / named plane groups; other names receive catalog-based IDs and are grouped by exact RAAN and inclination in the TLE. VDES TLE cap is 288 records (the existing 12×24 design limit); records must all initialize successfully at Apply. Stored designed planes are inactive while using TLE source; choose Designed orbital planes in the draft to edit them. Switch back to Designed orbital planes and Apply to reactivate them.

Minimum elevation is shared with the VDES plane editor. Network color controls the first-plane color; other planes retain their distinct palette. VDES is never passed to the commercial rendering engine. JSON export retains the source mode, TLE text and stored planes. Older schema-1 scenarios missing VDES network settings are migrated with VDES enabled and original design planes intact.

## 5. Commercial network demonstration
1. Click + in SATELLITE NETWORKS.
2. Select a network. Choose Synthetic demo, set orbit parameters, enable Visible on globe.
3. Apply. The right list shows DEMO and actual point count. Alternatively paste valid 2-line/3-line TLEs or load a local TLE file, then Apply.
4. Select individual ships or All Ship. The Selected Ship LOS control shows the highest-elevation geometrically visible satellite in each enabled network, separately colored by network. The existing VDES LOS retains its plane color.
5. Footprint (selected VDES / enabled networks) displays geometric coverage for every selected VDES satellite and every valid satellite of enabled commercial networks, regardless of ship selection. Commercial rendering uses Auto density/individual or user-selected mode. It is not a service-beam map. Selected orbit shows representative trajectories (one per synthetic plane; first TLE satellite per imported network). All network satellites are rendered as points when that network is checked. Click the network checkbox to hide the network and its links, footprints, trajectories.
6. Open Ship popups to see network-by-network instantaneous geometric LOS, visible count and best elevation. No per-satellite commercial popup or commercial selection is created. Existing VDES satellite popups remain.

Networks with no TLE data have a disabled visibility checkbox and a No TLE label. Load TLE data or select a Synthetic demo in the editor to enable it. No current commercial TLE catalog is bundled. (Only the synthetic VDES reference catalog is included.) Imported data must correspond to the intended network and date; checksum validation does not guarantee provenance or freshness. All synthetic parameters are illustrative, NOT actual provider specifications. TLE paths use SGP4; LOS is geometric elevation above the horizon threshold, not a service availability guarantee. Commercial coverage, authorization, gateways, terminal capability, beam steering, link budget, weather, actual handovers and SD-WAN policy are not modeled. No current provider performance claims are implied.
Large catalog import (hotfix.1):
- TLE file / text: up to 10 MiB (10,485,760 bytes).
- Up to 20,000 records per network; 30,000 commercial records total across configured networks. No automatic truncation or satellite sampling.
- Scenario JSON import limit: 64 MiB. Large TLE text (>256 Ki characters) has a read-only compact preview. The complete original text is retained for Apply and Export JSON. Choose another file or clear the draft catalog to paste a replacement. UTF-8 BOM and CRLF/LF/CR line endings are supported. TLE syntax, duplicate ID and checksum errors remain strict, with line-number diagnostics.
- An individual SGP4-unavailable TLE does not invalidate the entire catalog. Sidebar valid/total count and tooltip indicate the last evaluated unavailable count; raw TLE data remains intact. Invalid points and LOS are excluded while unavailable.
- For active counts 1,000–9,999, commercial positions and LOS are updated at most every 500 ms wall time; 10,000+ at most every 1,000 ms (except explicit UI changes); <1,000 retain prior cadence. VDES and ship simulation clock remain independent. All valid commercial records participate at each network update.
- Test catalog: 12,000 synthetic unique-ID TLEs, all propagated; not actual provider data. Limits are capacity settings, not an FPS guarantee. Actual provider file compatibility and native PC GPU performance depend on data and hardware.

## 6. Validation
See TEST_RESULTS.txt, UI_ACCEPTANCE.md and tools/qa/large-catalog-smoke.cjs. The editor was visually inspected at 1600×950 and 1024×700; final PC hardware, Windows/macOS native install, online tiles and large-constellation performance remain acceptance tests.
Existing ECI online imagery limitations are intentionally unchanged.
Historical notes: HISTORY_README.md, ALPHA4.md, ALPHA5.md and CHANGELOG.md.

## 7. GPU footprint rendering (hotfix.5)
- CesiumJS 1.127 retains its WebGL GPU pipeline for the Earth (including ECI textured ellipsoid and its rotation matrix), point primitives, billboards, orbit/axis lines and camera views. SGP4, Earth-frame position calculation, ship motion, LOS and camera controls remain CPU operations. The browser is requested to prefer a high-performance graphics renderer; browser/OS drivers decide the actual device. The SIMULATION WebGL indicator reports the renderer where available, including software fallback; hover for its reported name.
- New persistent instanced footprint draw commands share indexed radial-cap meshes and reuse GPU instance buffers rather than removing and recreating individual polygons. The vertex shader calculates the WGS84 geodetic surface cap (25 km display lift) from center/radius; the small/medium/large angle meshes use 24×4, 40×8, and 64×16 azimuth×radial divisions. The old spherical angular approximation and minimum elevation remain. Per-instance position/radius rates enable short visual extrapolation (up to ±15 simulated seconds), recalibrated each SGP4 sample. ECI transformation is updated per render frame. At extreme time multipliers, orbital samples still change in steps; extrapolation is not an ephemeris or LOS calculation.
- DISPLAY Footprint is the single master control. All SAT / Clear SAT controls VDES selection; enabled commercial networks include all valid footprint contributions without sampling or requiring ship selection (see performance modes below). The SIMULATION counter reports eligible footprint instances, including those occluded by the globe; only the visible portion is rendered. Footprint caps are for 3D globe mode (ECEF/ECI); they are not drawn in Cesium 2D or Columbus View.
- Fill opacity and outline are independent shader controls. Dense commercial constellations automatically attenuate per-cap opacity based on the approximate average overlap, preserving colors rather than saturating the globe. Counts are not reduced. Use Fill opacity = 0 for outline-only rendering, or turn off Footprint for high-density point-only views.
- Rendering all dense footprints can substantially increase GPU fill/overdraw load. Actual FPS, driver/device selection, and 30,000-cap performance require native Windows/macOS hardware testing. The included synthetic test catalogs are not actual provider TLEs.

## 8. Large constellation performance (hotfix.6)
- DISPLAY → Commercial footprints: Auto (default) renders individual caps for up to 384 enabled commercial records and an aggregate coverage-density field above 384. Coverage density uses all valid caps on a 180×90 (2°) geodetic grid. Each cell counts all caps intersecting its center; the color/intensity is an illustrative normalized mixture of network colors. The texture is updated at network sample times and rotates with the Earth every frame. It is not exact per-satellite boundary rendering, a service-availability map, nor RF coverage.
- Coverage density forces the aggregate mode; All individual restores the hotfix.5 full per-satellite fill/outline rendering (can be expensive); Off (points only) disables only commercial footprints. VDES selection, points and LOS are independent. Density uses Fill opacity; Footprint outline has no individual outlines in density mode. Set nonzero fill opacity to see density.
- The density mesh has 32,400 triangles total, independent of catalog size, and one translucent draw command. At 12,000 LEO caps, the previous 24×4 mesh tier submits 2,016,000 triangles before visibility/depth processing, not counting outlines; texture rasterization substantially reduces geometry and overdraw. No cap is sampled out of the density computation.
- With 1,000 or more active commercial satellites, a dedicated Web Worker computes every enabled record's SGP4 position, LOS at the sampled ship positions, and footprint data. Transferable typed arrays return positions and footprint buffers/texture. The main thread applies results, draws the map, and retains the interactive UI. Only one job is in flight; stale jobs after UI/state changes are discarded. If worker initialization fails, synchronous calculation is used as a fallback (may stutter). Import and initial catalog validation still run on the main thread.
- Commercial point positions remain ECEF; a shared collection model matrix rotates the entire collection for ECI each frame. Network sample cadence and LOS scope are unchanged. Worker results are tied to the sample timestamp, so the latest displayed result can lag the live clock (especially at high multipliers); no speculative coordinates are used for LOS.
- SIMULATION displays FPS, main-thread Network step time and Worker time when in use. Hover shows the latest sample UTC. Actual hardware FPS depends on device, graphics driver, browser, scene, camera and enabled layers; software-WebGL test is not a hardware benchmark.


## 9. ECI full globe compatibility (hotfix.7)
- For the Safari/macOS report of a partial ECI globe, replace the generic Cesium Primitive with one full WGS84 indexed mesh (36,864 triangles) and explicit GPU shaders. No longitude clipping, geometry projection into 2D, split hemisphere bounding volumes, or CPU geometry regeneration. ECI is a 3D view.
- A single conservative world bound encloses the entire ellipsoid; opaque mode uses depth testing/writes with face culling disabled. X-Ray uses front faces with alpha blending. The GPU rotation matrix uses the current frame time; local Natural Earth II and grid textures use the original geodetic UV convention with explicit pole and seam closure.
- ECEF imagery and the commercial network worker/density, VDES, ship LOS and scenario functions are unchanged. If the local texture cannot load, the ECI grid remains visible rather than disappearing.
- Regression checks on Linux Chromium/WebGL2 software rendering; native Safari/macOS hardware verification is still required.
