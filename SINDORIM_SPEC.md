# Sindorim Station (신도림역) 3D Multi-Level Architecture Specification

Based on:
- Engine: `norio/tokyo-platform` (Three.js 0.187 WebGPU + TSL + VRM + 2026/2126 time travel, MIT License)
- Map layout: Official Seoul Metro / Korail Sindorim Station floor & evacuation diagram (`public/sindorim-map.jpg`)
- Interior visual references (`docs/refs/`):
  - `line1_platform.jpg`, `line1_2023_01.jpg`, `line1_2023_03.jpg` (Korail Line 1 teal-blue space-frame truss roof, navy `#0b3d91` station sign with `(140) 신도림` & yellow arrow, full-height PSDs, StoryWay kiosk, green center tile strip)
  - `line2_2023_01.jpg`, `line2_2023_02.jpg` (Seoul Metro Line 2 white subway-brick pillars, `#00A84D` green-framed white `(234) 신도림` pillar signs, grey granite tile floor, recessed white ceiling LED panels)
  - `dcube_exterior.jpg` (Sunset view of blue corrugated Line 1 roofs + D-Cube City curved teal-glass tower & beige stone podium + brown-grey high-rise apartment towers)

## Master Coordinate System (`Y = up`, `Z = Line 1 N-S`, `X = Line 2 E-W`)

| Floor | Korean Name | Elevation `Y` | Ceiling `Y` | Key Axis / Role |
| :--- | :--- | ---: | ---: | :--- |
| `3F` | 1호선 대합실 (지상 3층) | `+9.4` | `+13.0` | Upper bridge mezzanine over 2F |
| `2F` | 1호선 선상 대합실 (지상 2층) | `+5.2` | `+9.0` | Elevated glass concourse spanning Line 1 tracks (Exits 4, 5, 6) |
| `1F` | 1호선 승강장 (지상 1층) | `0.0` | `+4.1` | Main Korail Line 1 island (`x ∈ [-4.25, 4.25], z ∈ [-54, 54]`) + West Platform 1 (`x=-12.075`) + East Platform 4 (`x=+12.075`); rails at `y=-1.1` |
| `B1` | 2호선 대합실·환승통로 (지하 1층) | `-4.8` | `-1.2` | Large underground transfer hall (`x ∈ [-30, 30], z ∈ [-25, 10]` + south corridor `x ∈ [-5, 5], z ∈ [10, 33]`); Exits 1, 2, 3 |
| `B2` | 2호선 승강장 (지하 2층) | `-9.6` | `-6.0` | Perpendicular Line 2 main island (`z ∈ [-4.5, 3.0], x ∈ [-44, 44]`) + Sinjeong branch island (`z ∈ [-16.0, -9.2], x ∈ [-38, 38]`); rails at `y=-10.7` |
| `B3` | 2호선 도림천 방면 환승통로 (지하 3층) | `-11.8` | `-9.9` | Underpass connecting B2 Main & Sinjeong platforms (`x ∈ [-4, 4], z ∈ [-12, -2]`) |

## Stair & Ramp Connections (Exact Coordinates — Must Match `src/navMesh.ts`)

1. **`1F → B1` North Transfer Stair**: `x ∈ [-1.4, +1.4]`, `z ∈ [-22.0, -12.0]`
   - Top mouth at `z = -12.0` (`y = 0.0`), bottom landing at `z = -22.0` (`y = -4.8`).
2. **`1F → B1` South Transfer Stair**: `x ∈ [-1.4, +1.4]`, `z ∈ [+20.0, +30.0]`
   - Top mouth at `z = +20.0` (`y = 0.0`), bottom landing at `z = +30.0` (`y = -4.8`).
3. **`1F → 2F` Central Concourse Escalator/Stair**: `x ∈ [-1.35, +1.35]`, `z ∈ [-2.0, +8.4]`
   - Bottom mouth at `z = +8.4` (`y = 0.0`), top landing at `z = -2.0` (`y = +5.2`) inside 2F hall.
4. **`2F → 3F` Upper Mezzanine Stair**: `x ∈ [-11.0, -8.2]`, `z ∈ [-9.9, -1.5]`
   - Bottom mouth at `z = -1.5` (`y = +5.2`), top landing at `z = -9.9` (`y = +9.4`) on 3F deck.
5. **`B1 → B2` West Line 2 Stair**: `x ∈ [-19.6, -10.0]`, `z ∈ [-2.2, +0.6]`
   - Top mouth at `x = -10.0` (`y = -4.8`), bottom landing at `x = -19.6` (`y = -9.6`) on B2 Main platform.
6. **`B1 → B2` East Line 2 Stair**: `x ∈ [+10.0, +19.6]`, `z ∈ [-2.2, +0.6]`
   - Top mouth at `x = +10.0` (`y = -4.8`), bottom landing at `x = +19.6` (`y = -9.6`) on B2 Main platform.
7. **`B1 → B2` Sinjeong Branch Stair**: `x ∈ [+6.0, +15.6]`, `z ∈ [-13.8, -11.2]`
   - Top mouth at `x = +6.0` (`y = -4.8`), bottom landing at `x = +15.6` (`y = -9.6`) on B2 Sinjeong platform.
8. **`B2 Main → B3` West Underpass Stair**: `x ∈ [-8.5, -4.0]`, `z ∈ [-4.2, -2.0]`
   - Top mouth at `x = -8.5` (`y = -9.6`), bottom landing at `x = -4.0` (`y = -11.8`) in B3 underpass.
9. **`B3 → B2 Sinjeong` East Underpass Stair**: `x ∈ [+4.0, +8.5]`, `z ∈ [-12.0, -9.8]`
   - Bottom mouth at `x = +4.0` (`y = -11.8`), top landing at `x = +8.5` (`y = -9.6`) on B2 Sinjeong platform.

## Team File Ownership (Disjoint — Zero Conflicts)

- **Gemini (Coordinator / Engine & Skyline)**:
  - `src/navMesh.ts`, `src/walk.ts`, `src/visibility.ts`, `src/materials.ts`, `src/model.ts`, `src/main.ts`, `src/ui.ts`, `index.html`, `src/city.ts`, `src/cityStreet.ts`, `src/afterCity.ts`, `src/occluders.ts`
- **Claude (1F Line 1 Station, Korean Signage, Props, & Trains)**:
  - `src/deck.ts`, `src/canopy.ts`, `src/station.ts`, `src/stationSigns.ts`, `src/stationDrinks.ts`, `src/stationPrint.ts`, `src/stationArt.ts`, `src/train.ts`, `src/rails.ts`, `src/railsGates.ts`
- **Codex (Multi-Level Sindorim Architecture: 2F, 3F, B1, B2, B3 & 2126 Ruin Adaptation)**:
  - `src/sindorimUpper.ts`, `src/sindorimUnderground.ts`, `src/afterSindorim.ts`, `src/afterStation.ts`, `src/roofDecay.ts`

## Export Contracts

- `src/sindorimUpper.ts` exports: `export function buildSindorimUpper(root: T.Group): T.Group`
- `src/sindorimUnderground.ts` exports: `export function buildSindorimUnderground(root: T.Group): T.Group`
- `src/afterSindorim.ts` exports: `export function afterSindorim(raw: T.Group): void`
- `src/train.ts` exports: `export async function passingTrain(scene: T.Scene, probes: T.Data3DTexture): Promise<(t: number) => void>` (drives BOTH 1F Korail Line 1 train along Z at `x = -5.99, y = 0` AND B2 Seoul Metro Line 2 green train along X at `z = +5.2, y = -9.6`!)
- `src/navMesh.ts` exports: `registerZone`, `registerRamp`, `registerFloorObstacle`, `constrainNav`, `detectFloor`, `floorPresets`, `type FloorId`
