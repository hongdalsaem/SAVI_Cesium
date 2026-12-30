## v0.1.0-alpha.6-dev.2-hotfix.10 — Mixed Constellation Isolation & Diagnostics

- Split commercial SGP4/LOS scheduling into FAST and BULK Workers, independent cadence and results, measured-work headroom and stale-job rejection.
- Rate-limit density independently; exactly merge weighted coverage accumulations from separate snapshots.
- GPU point position/velocity render with bounded visual-only ECEF prediction, matching commercial LOS line endpoints; exact sample option and rotating point-buffer slots.
- Collapsible diagnostics with render-only bulk/all point visibility, render scale, per-lane cost/sample time and frame p95. Default all valid points and prior resolution.
- Preserve full-record LOS, VDES, orbit, scenario and 3D controls. Native Mac FPS requires acceptance testing.

## v0.1.0-alpha.6-dev.2-hotfix.9 — Maritime LOS & Mass Constellation Performance

- One persistent ECEF GPU LOS line batch, cached selection and toggle handling, static route GPU batch.
- One GPU GL_POINTS draw per active commercial network, no per-spacecraft 3D PointPrimitive objects or setters. Full-record coverage and fleet LOS preserved.
- Worker initializes large TLE catalogs, samples every record, directly transfers compact Float32 display positions and exact LOS results. Cooperative fallback; no synchronous full-catalog refresh on selection/frame changes.
- Add point and LOS counts to existing FPS readout and upload timing to tooltip. Preserve prior orbit worker and selection semantics.
- Native 3D LOS/route lines are 1 px; 2D/CV fallbacks preserve compatibility but can be slower.

## v0.1.0-alpha.6-dev.2-hotfix.8 — Orbit Rendering Performance

- Replace synchronous SGP4 trail regeneration/Entity destruction with a dedicated orbit worker and persistent single GPU 3D line batch.
- Keep full 121/97-point SGP4 samples, original frame semantics, VDES selection and commercial representative policy.
- Bound stable-state refresh by both simulation and wall time; discard stale jobs, stop when disabled, time-sliced fallback on Worker failure.
- Preserve ECEF 2D/Columbus polyline fallback; 3D native lines use portable 1-pixel width. Add orbit telemetry to existing FPS status.

## v0.1.0-alpha.6-dev.2-hotfix.7 — ECI Full Globe Compatibility

- Replace ECI generic Primitive geometry splitting with one complete indexed GPU ellipsoid.
- Use explicit seam/pole closure, full-sphere bounds, opaque depth testing without face culling and frame-time TEME rotation.
- Retain X-Ray, Grid and Local texture modes; no SGP4, commercial network or scenario changes.
- Add full-disk raster and mesh regression tests. Native Safari verification pending.

## v0.1.0-alpha.6-dev.2-hotfix.6 — Large Constellation Performance

- Default Auto commercial footprints uses 2° aggregate density above 384 enabled commercial records; all contribute, no LOS sampling. Individual and point-only modes retained.
- Offload dense commercial SGP4, LOS and footprint processing to Web Worker; transferable buffer results, one in-flight job, stale-state rejection, sync fallback.
- Use ECEF point collection with shared per-frame ECI model matrix. Add FPS, main-thread and worker step timings.
- Preserve VDES selection, TLE catalog limits, scenario and UI hierarchy.

## v0.1.0-alpha.6-dev.2-hotfix.5 — GPU Footprints & Panel Layout

- Remove All satellites footprint and VDES search; move SIMULATION under CAMERA.
- Draw all enabled commercial satellites' valid footprints independent of ship selection; keep VDES selection semantics.
- Replace per-tick polygon destruction/recreation with persistent GPU instanced indexed cap meshes, shared buffer updates, short visual prediction and per-frame ECI transforms.
- Add graphics renderer and footprint counts; density-aware opacity; retain CPU SGP4/LOS.
- Footprints in 3D only; native GPU performance depends on hardware.

## v0.1.0-alpha.6-dev.2-hotfix.4 — Unified Network Form

- Use the common network form for VDES TLE mode, matching ONEWEB field labels, order and file input.
- Remove VDES-specific description and bundled-load button. Included TLE still loads on startup; replace/restore through Choose File or reset.
- Network name remains reserved/read-only. Network color retains first-plane semantics.
- Show VDES-only orbital plane editor entry only when Designed orbital planes is selected; preserve existing simulation behavior.

## v0.1.0-alpha.6-dev.2-hotfix.3 — VDES TLE & Settings Hierarchy

- Move SATELLITE NETWORKS above VDES SATELLITES; other sidebar blocks unchanged.
- Remove Orbital planes from common Scenario Designer tabs. Access existing plane editor only through Networks → VDES → Edit VDES orbital planes.
- Add VDES-specific breadcrumb and back navigation; retain draft and selected plane.
- Default VDES reads the bundled TLE file directly at startup and Reset; manual TLE import replaces the active catalog after Apply. Optional designed planes retained under VDES only.
- No changes to orbital propagation, catalog limits, scenario schema or LOS calculations.

## v0.1.0-alpha.6-dev.2-hotfix.2 — VDES Network Integration

- Register VDES as a reserved network alongside five commercial networks.
- VDES source modes: designed orbital planes or imported TLE; preserve VDES popup, selection, tracking and per-plane colors.
- Bundle validated 16-entry synthetic TLE catalog with 2026-12-11 UTC epoch and local artificial IDs.
- Independent VDES visibility and LOS; preserve selected popups while hidden, restore when shown.
- Migrate older schema-1 scenarios; retain stored orbital designs when using TLEs.
- Retain hotfix.1 large commercial catalog support.

## v0.1.0-alpha.6-dev.2-hotfix.1 — Large TLE Catalog

- Remove legacy 1 MB / 5,000 commercial satellite bottleneck. New 10 MiB / 20,000 per network / 30,000 total limits.
- Full TLE retention with compact preview, explicit count and size, line-number error diagnostics, BOM and varied line endings.
- Keep individual unpropagatable records in catalog; exclude from current rendering/LOS and show valid/total.
- Commercial update cadence throttled for large active catalogs; optimized observer elevation, shared sidereal time and ECI matrix. VDES cadence unchanged.
- 36 automated Node tests; 12,000-record synthetic catalog test with SGP4 and LOS comparison.

## v0.1.0-alpha.6-dev.2 — Scenario Designer UI Validation

- Preserve alpha.5-hotfix.3 and alpha.6-dev.1 ZIPs.
- Improve editor visual hierarchy, metric strip, LIVE/DRAFT state, list color swatches, numeric constraints, import status, tab selection, viewport containment.
- Apply updates only changed simulation layers; unrelated popup, tracking, frame, clock and selection remain. Rebind surviving SAT popups; retain ship selection and reopen surviving ship popups on fleet rebuild.
- Guard route deletion while in use, preserve invalid waypoint text across tabs, prevent vessel/SAT ID collision, merge live sidebar toggles.
- Empty network visibility disabled until orbit data is loaded. No real catalog bundled.
- 30 unit tests and browser smoke checks; see TEST_RESULTS.txt.

## v0.1.0-alpha.6-dev.1 — Scenario Designer Edition

- Separate branch from alpha.5-hotfix.3, original archive unchanged.
- Right SATELLITE NETWORKS + trigger; non-modal, movable editor.
- Five CRUD tabs for networks, VDES orbital planes, stations, vessels and routes.
- Draft validation, Apply/Cancel, JSON import/export, baseline reset.
- Local TLE import, synthetic demo, network visibility, representative orbits, serving footprints and per-network vessel geometric LOS.
- No commercial satellite popups; existing VDES controls retained.
- Dependency lockfile; 23 automated tests; PC browser acceptance pending.

## alpha.5-hotfix.1
- Simplified panels; SAT/Ship button labels; independent Close Ship popups.
- Removed unused ion terrain/building and manual retry controls.

# 0.1.0-alpha.2-hotfix.1
- 기존 alpha.2 모델, TLE 생성, Node 서버, 설치 스크립트 유지.
- Hybrid 지도, 타일 대기 상태, 고도/100px 지표 거리, ion 옵션.
- 자전축, 적도/황도 개념선, 격자, TEME 근사 관성 카메라.
- 다중 선택, 독립 팝업, 그룹 카메라, 선택별 궤도/커버리지/LOS.
- 검증 범위 및 미구현 사항은 README 참조.

## alpha.4
Experimental direct Earth model, unified camera, uncapped tiled popups. See ALPHA4.md.

## alpha.4-hotfix.1
- ECI X-Ray: separate translucent textured ellipsoid, same rotation matrix; ECEF globe translucency retained.
- Remove Tile popups button and automatic tiling; random initial placement, drag/pin retained, compact text, no count cap.
- Existing popup positions retained on opening more; clamp on viewport resize.

## alpha.4-hotfix.2
- Replace geographic camera presets with six axis/plane views.
- Preserve frame selection; release tracking on preset selection.

## alpha.4-hotfix.3
- SC-ISSUE-013/014: ECI imagery controls and footprint restoration.
- SC-FEAT-056–064: frame-aware coverage, all-satellite scope, opacity/outline, Local/Grid texture and mode-aware controls. X-Ray coexistence implemented but untested.
- SC-FEAT-065: online ECI imagery deferred.

## alpha.5
Ship motion, geometric LOS, geographic mesh, vessel selection and popups.

## alpha.5-hotfix.2
- Dark controls, panel and popup styling; remove designer and plane toggles.
- Ship all/clear, selected-only LOS and plane color matching.
- Earth-fixed prime meridian and reference color legend.


## alpha.5-hotfix.3 — UI Refinement
- Prime meridian before Graticule.
- Collapsible vessel list, initially expanded; selection and controls retained.
- Header title 23px; header height 56px.
- ECI imagery restriction intentionally unchanged.
