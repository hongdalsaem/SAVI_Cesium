# SAVI-Cesium v0.1.0-alpha.2-hotfix.1
JavaScript / CesiumJS 1.127 / satellite.js 5.0 / Node.js 20+ (22 권장). Python 불필요.

## 설치 및 실행
Windows PowerShell: 압축 해제 후 프로젝트 폴더에서 ` .\install_windows.bat` 실행, 성공 후 ` .\run_windows.bat` 실행. macOS Terminal: `bash install_macos.sh`, `bash run_macos.sh`. 브라우저에서 http://127.0.0.1:8000 접속. 최초 npm 설치는 인터넷 필요. 기존 버전 서버는 먼저 종료(Ctrl+C). 설치 후 기본 지도는 로컬 파일로 동작. 설치 스크립트는 Cesium 내장 Natural Earth II 타일을 2048×1024 JPEG로 합성한다.

## 조작
- Hybrid 기본: 3,000 km 미만 Esri 상세 영상, 그 이상 로컬 지도. 온라인 타일 오류 3회 누적 시 상세 레이어 숨김; Retry online map으로 복구. 극점은 로컬 지도 유지. Esri 이용 조건 및 네트워크에 따름.
- Terrain / 3D Buildings: 본인 Cesium ion token 입력 후 선택. 토큰은 저장하지 않음. 초기 로딩 실패 시 기본 지형/건물 없음. 실행 중 지형 타일 장애 자동 복구는 미검증.
- ECEF: 지구 고정. ECI: TEME/pseudo-fixed 근사 관성 카메라, 시뮬레이션 Clock 연동. 황도면은 23.44도 고정 경사 개념선(정밀 천문력 아님). 카메라 이동/추적 버튼은 ECEF 복귀. 2D에서는 관성 카메라 비활성.
- 위성 목록 체크박스, 궤도면 Toggle plane, All/Clear. 3D 클릭 단일 선택, Ctrl/Shift 클릭 다중 선택, macOS Command 클릭은 구현했으나 미검증. 팝업 최대 8개, 닫아도 선택 유지, Open selected popups로 재표시. 제목줄 드래그, ◇ 고정, − 최소화, × 닫기. 우측 선택 요약은 텍스트 비교 목록.
- Fit selected / Group track / Track-release. 지구 반대편은 가려질 수 있음. X-Ray globe는 지구 반투명 옵션이며 모든 위성 투과 표시를 보장하지 않음.
- 궤도, 반투명 커버리지, 부산 GS LOS는 선택 위성별 표시. LOS는 최소 앙각 기반 기하학적 가시성이지 RF 통신 성공이 아님. 커버리지는 구형 지구 근사. 궤도는 ECEF 시간별 궤적 또는 현재 시각 기준 TEME 궤적. 궤적은 30 시뮬레이션 초 간격으로 재계산.
- 기본 600 km, 85도, 2×8, RAAN 간격 90도, 위상 22.5도, 최소 앙각 10도. 합성 TLE이며 실제 위성 궤도 자료 아님. JSON 저장/로드는 설계 파라미터만 저장.

## 검증 및 제한
Node 문법 검사 및 기존 모델 단위시험 4건 통과. 제작 환경의 npm DNS 오류(EAI_AGAIN)로 의존성 설치, 실제 SGP4 실행, WebGL, Windows/macOS 및 온라인 지도 시험 미수행. 개발 빌드이며 26개 요구사항 전체 합격본 아님. 영역 드래그 선택, 팝업 자동 충돌 회피, 정량 커버리지 중첩, 정밀 ICRF/EOP, 대규모 위성군 최적화는 후속. 그룹 추적/팝업 지시선/극지 렌더링은 현장 시험 필요.

## alpha.4
See ALPHA4.md for changes and limitations.

## alpha.4-hotfix.1
ECI X-Ray 및 자유 배치형 소형 팝업 개선. 기존 설치/실행 명령 동일. X-Ray 투명도 35% (불투명도). 실제 WebGL 렌더링 및 16개 팝업 배치는 사용자 환경에서 검증 필요. 랜덤 배치 특성상 일부 창이 겹칠 수 있음. 모바일 브랜치 변경 없음.

## alpha.4-hotfix.2 — Axis camera presets
Six 3D presets replace geographic camera buttons. ECI/TEME basis is converted to ECEF at the instant of selection when needed. Presets release tracking, preserve frame selection, and set a fixed 28,000 km geocentric camera distance. They are one-shot views, not continuous plane locks. Ecliptic is the same fixed 23.44° approximation as the existing ring. Browser rendering not tested.

## alpha.4-hotfix.3 (PC)
DISPLAY: Selected footprint enables coverage; All satellites footprint overrides selected-only scope while enabled. Fill opacity 0–70%, outline independent. ECI and ECEF use the same spherical angular cap mapped to WGS84, transformed with Earth rotation. Render geometry is elevated 15 km for visibility (not a physical coverage altitude). ECI supports Local/Grid; Hybrid/Esri and terrain/building controls disabled; previous ECEF imagery restored on return. Grid replaces the base map. Online high-resolution ECI imagery deferred. Existing X-Ray, camera and popup code retained. Browser/WebGL, X-Ray compositing, texture orientation, terrain occlusion and performance not verified. Geometry is rebuilt on simulation ticks; large constellation performance not guaranteed.

## alpha.5
See ALPHA5.md for maritime controls and limitations.

## alpha.5-hotfix.1 (current)
Removed fixed SAT detail and maritime connectivity summaries; live details remain in popups. Removed ion token, terrain, buildings and manual map retry; online event still resets fallback. Separate SAT/Ship close buttons preserve selection and tracking. Earlier sections describe historical versions.

### alpha.5-hotfix.2 — Premium Dark UI
Default constellation is generated automatically from model.js. Designer/import/export controls removed pending alpha.6 scenario editor. Select ships individually or All Ship to show serving LOS; Clear Ship hides links without stopping calculations. LOS inherits serving satellite plane color. Prime meridian is the 0°/180° Earth-fixed great circle, transformed in ECI. Reference rings remain outlines. Existing orbital trajectories are retained (not filled orbital planes). Browser visual verification pending.


## alpha.5-hotfix.3 — UI Refinement
- Prime meridian before Graticule.
- Collapsible vessel list, initially expanded; selection and controls retained.
- Header title 23px; header height 56px.
- ECI imagery restriction intentionally unchanged.
