# alpha.6-dev.2-hotfix.8 PC UI acceptance checklist
Scope: UI / operation / aesthetics / regression. Commercial catalog automation and SD-WAN are not part of this release.
Open http://127.0.0.1:8000 after installation. Test at 1600×900 or 1920×1080, then a smaller window.
Record PASS / FAIL and screenshot with OS, browser, version, elapsed clock, selected ECEF/ECI mode.
Do not overwrite previous version directories.

| ID | Test | Expected |
|---|---|---|
| UI-01 | + next to SATELLITE NETWORKS | One floating Scenario Designer; no top-bar button |
| UI-02 | Minimize, click +, drag, resize | Same draft persists; window remains accessible |
| UI-03 | Switch among four common tabs | Each record list/form, counters, active state legible |
| UI-04 | Change names, values, TLE source | DRAFT; list name/color refresh; no live scene change before Apply |
| UI-05 | Cancel dirty draft | Confirm discard; reopen shows committed settings |
| UI-06 | Apply valid new network (Synthetic demo, Visible on globe) | Network count / checkbox enabled; selected vessels' geometric LOS appears where visible |
| UI-07 | Apply invalid latitude or count | Error message; current simulation not replaced |
| UI-08 | Import TLE file, malformed TLE | Valid pair count or checksum/format error; Apply only |
| UI-09 | Switch tabs with malformed route coordinates | Raw entry retained; Apply rejected until corrected |
| UI-10 | Delete a route used by vessel | Guard message; reassign first |
| UI-11 | Export JSON; import JSON | Draft only; Apply updates; Cancel no changes |
| UI-12 | Reset to baseline / Apply | Two VDES planes, 16 VDES satellites, six ships, no active commercial catalog |
| REG-01 | Open popups for both VDES planes | All selected SAT popups; close retains selection |
| REG-02 | Open ship and SAT popups, change commercial network | Existing popup positions and selections remain |
| REG-03 | Select ECI; group track, changes, X-Ray | Frame selection remains ECI; tracking independent |
| REG-04 | Toggle network in live sidebar while editing station | Unrelated Apply retains live toggle |
| REG-05 | Apply independent plane count / add vessel | Counts update; surviving selections retained |
| REG-06 | Check play/pause, speed, reverse; ECI/ECEF imagery | Clock and vessel motion consistent; ECI local/grid only (unchanged) |
| REG-07 | Toggle footprint, LOS, orbit, routes, camera presets | Rendering and colors as before; no new console errors |
| REG-08 | Zoom online imagery in ECEF with/without network | Hybrid fallback retained; online detail subject to connectivity |

Limitations: geometry only, no provider availability guarantee. Hardware-dependent visual performance,
30,000-record operation, and real online map tests require PC acceptance. Window can overlap the map/panels;
minimize or drag/resize as needed. JSON export is manual persistence.

## Large TLE catalog acceptance
- Import a Starlink TLE file above 1 MB in Networks → STARLINK. Verify count and size.
- Enable Visible on globe, Apply changes, and verify STARLINK count.
- Export JSON and confirm entire catalog is retained.
- Select ships, toggle STARLINK, switch ECEF/ECI; verify independent VDES behavior.
- If valid/total differs, inspect the count tooltip for unavailable propagation records.


## VDES network acceptance
- Confirm SATELLITE NETWORKS is above VDES SATELLITES; 6 network entries, VDES enabled and 16; VDES SATELLITES still has Plane 1/2.
- Select several VDES satellites and ships, open popups, uncheck VDES. No VDES markers, LOS, paths, footprints, or visible SAT popups; ships and other networks remain.
- Check VDES again: selected SAT popups and geometry return.
- Scenario Designer → Networks → VDES: check TLE (manual import) is already active with the bundled file. Load a different file or select the included TLE through Choose File → Apply. Confirm 16 TLE pairs and same names in 2 plane groups, existing selections preserved.
- Select Designed orbital planes in the draft, enter Edit VDES orbital planes and adjust a count. The active TLE count remains 16 until Apply. Apply activates the designed count; switch back to TLE and Apply to restore the loaded catalog.
- Export JSON and import it; the TLE source/data, visibility, design and minimum elevation are retained. Old scenarios without a VDES network entry migrate automatically.

- Verify Orbital planes is absent from the common tabs. Only VDES in Designed orbital planes mode exposes Edit VDES orbital planes; use the breadcrumb back button and confirm edits remain in the draft.

- Compare ONEWEB and VDES in TLE mode: same fields in the same order; VDES name is read-only and no extra VDES-specific TLE controls.

## GPU footprint and layout acceptance
- DISPLAY has no All satellites footprint. SIMULATION follows CAMERA on the left; no search in VDES SATELLITES.
- Select All SAT: VDES count 16. Clear SAT: VDES count 0. Activate a commercial network without selecting ships: its eligible catalog count appears in Footprints.
- At 1x, observe smooth cap motion in ECEF and ECI without remove/recreate flicker. Switch outline and fill opacity; hide/show a network and toggle Footprint.
- Verify WebGL renderer in SIMULATION; hover to inspect the device. Software fallback is not proof of hardware acceleration.
- Dense catalogs: test point-only and outline-only rendering, then fill; record FPS/device. No guaranteed FPS or actual provider RF coverage.

## Dense catalog performance
- Load >384 commercial satellites: Auto shows density, not overlapping cap polygons. Confirm count equals valid eligible records; verify LOS without sampling.
- Switch All individual, Coverage density and Off. Off preserves commercial points and selected ship LOS. VDES independent.
- Load >=1,000 satellites: check worker time and latest sample UTC in SIMULATION. Toggle ECI/ECEF, network visibility and pause. Confirm no stale visible network after hiding.
- Compare FPS and Network step using the actual PC; hardware acceleration is browser/OS dependent.

### ECI full globe (hotfix.7)
- On Safari/macOS, set ECI and Local, then test all six axis presets.
- Rotate Earth through a full simulated day, zoom and rotate the camera; no missing hemisphere, pole gap or date-line hole.
- Change to Grid, toggle X-Ray and return to opaque. Switch ECEF/ECI twice.
- Verify selected ship and VDES LOS/popups and commercial density unchanged.


### Selected orbit performance (hotfix.8)
- ECI and ECEF: All SAT, toggle Selected orbit; confirm all 16 VDES trails, individual selection and clear. At stable clock compare FPS 1×, 60×, 600×, 3600× and reverse 60×. Check current orbit sample UTC; high acceleration may show a delayed sample.
- Activate a commercial TLE network; verify its one representative orbit and the existing full-catalog positions, coverage and vessel LOS. Toggle network/frames quickly; stale paths must disappear, stable geometry must persist between samples.
- ECEF 2D/Columbus switches back to 3D; verify original polyline width in 2D and native line in 3D.
- Native Windows/macOS GPU and Safari performance acceptance remain required.

### Maritime LOS / dense constellation (hotfix.9)
- With 16 VDES and six ships, compare 1×, 60×, 600×, 3600×, ECI/ECEF, Selected Ship LOS off/on. Check lines on selected vessels only; verify color and best satellite, popups/availability and handover behavior.
- Load a 10,000+ real TLE catalog in Scenario Designer; wait for initial sample. Auto density, all SAT points, selected representative orbit, all ships + LOS/popup. Verify count, no truncation, no stray links when a network is hidden.
- Pause: click Selected Ship LOS, All/Clear Ship, switch frame. Confirm no new commercial sample from display-only actions; the point and LOS counts update. Hover the FPS text for sample UTC and GPU upload stats.
- With native PC hardware compare FPS, especially Safari/macOS. 2D/CV fallback is not optimized to the same degree as 3D; All individual commercial footprints may still reduce FPS.

### Mixed constellation isolation (hotfix.10)
- Load the three actual catalogs (IRIDIUM 108, ONEWEB 651, STARLINK 10,308) and default VDES 16. Start with FAST only and select all ships; enable STARLINK and confirm FAST retains independent cadence, BULK gets its own result, all valid commercial points and geometric LOS counts retained.
- On 1×, 60×, 600× and 3,600× compare FPS, FAST/BULK interval and timestamps, Smooth vs Exact SGP4 samples. Smooth is visual-only limited to ±60 simulated seconds; extreme acceleration still steps.
- Under Performance diagnostics change Commercial points to Hide bulk / Hide all / All points; analysis continues for all enabled networks. Set render scale 0.75, then restore 1.0. Compare FPS/Frame p95 with Auto commercial footprint, then Footprint off. Record actual GPU renderer, drawing buffer, Worker cost, sample timestamps and browser/OS.
- Turn STARLINK off, ECI/ECEF switch, then turn it on again. Check smaller network results and LOS still available; density/point counters accurate after sample. No stale links after hide.
