import * as T from 'three'
import { obstacles } from './parts'

export type FloorId = '3F' | '2F' | '1F' | 'B1' | 'B2' | 'B3'

export type WalkZone = {
  id: string
  floor: FloorId
  minX: number
  maxX: number
  minZ: number
  maxZ: number
  y: number
}

export type WalkRamp = {
  id: string
  floorFrom: FloorId
  floorTo: FloorId
  minX: number
  maxX: number
  minZ: number
  maxZ: number
  axis: 'x' | 'z'
  yAtMin: number
  yAtMax: number
}

export type FloorObstacle = {
  floor: FloorId
  x: number
  z: number
  w: number // half-width
  d: number // half-depth
  yMin: number
  yMax: number
}

export type FloorPreset = {
  floor: FloorId
  x: number
  y: number
  z: number
  yaw: number
  pitch: number
  ko: string
  en: string
  subKo: string
  subEn: string
  color: string
}

export const FLOOR_Y: Record<FloorId, number> = {
  '3F': 9.4,
  '2F': 5.2,
  '1F': 0.0,
  'B1': -4.8,
  'B2': -9.6,
  'B3': -11.8,
}

export const floorPresets: Record<FloorId, FloorPreset> = {
  '3F': {
    floor: '3F', x: -5.5, y: 9.4, z: -11.5, yaw: -2.4, pitch: -0.14,
    ko: '3F 선상대합실 상층', en: '3F Upper Concourse',
    subKo: '1호선 전망·북부 연결통로', subEn: 'Line 1 Overlook Deck', color: '#3b82f6',
  },
  '2F': {
    floor: '2F', x: 5.5, y: 5.2, z: -5.5, yaw: 1.15, pitch: -0.08,
    ko: '2F 1호선 선상대합실', en: '2F Line 1 Concourse',
    subKo: '4·5·6번 출구 / 개찰구', subEn: 'Exits 4, 5, 6 · Gates', color: '#0052A4',
  },
  '1F': {
    floor: '1F', x: 2.35, y: 0.0, z: 13.0, yaw: 0.06, pitch: -0.06,
    ko: '1F 1호선 승강장', en: '1F Line 1 Platform',
    subKo: '영등포·소요산 / 용산 급행 / 구로·인천', subEn: 'Soyosan · Yongsan Exp · Incheon', color: '#0052A4',
  },
  'B1': {
    floor: 'B1', x: 0.0, y: -4.8, z: -6.0, yaw: 0.0, pitch: -0.04,
    ko: 'B1 2호선 대합실·환승통로', en: 'B1 Transfer Concourse',
    subKo: '1·2·3번 출구 / 1·2호선 환승', subEn: 'Exits 1, 2, 3 · Transfer Hall', color: '#0ea5e9',
  },
  'B2': {
    floor: 'B2', x: 0.0, y: -9.6, z: -0.8, yaw: -1.45, pitch: -0.04,
    ko: 'B2 2호선 승강장', en: 'B2 Line 2 Platform',
    subKo: '대림 ← 신도림 → 문래 · 도림천(까치산)', subEn: 'Daerim ↔ Mullae · Sinjeong Branch', color: '#00A84D',
  },
  'B3': {
    floor: 'B3', x: 0.0, y: -11.8, z: -7.0, yaw: -Math.PI * 0.5, pitch: -0.03,
    ko: 'B3 2호선 도림천 환승통로', en: 'B3 Line 2 Underpass',
    subKo: '본선 ↔ 신정지선(3·4번 승강장) 연결', subEn: 'Main ↔ Sinjeong Branch Underpass', color: '#059669',
  },
}

const zones: WalkZone[] = []
const ramps: WalkRamp[] = []
const floorObstacles: FloorObstacle[] = []

export function registerZone(zone: WalkZone) {
  const idx = zones.findIndex(z => z.id === zone.id)
  if (idx >= 0) zones[idx] = zone
  else zones.push(zone)
}

export function registerRamp(ramp: WalkRamp) {
  const idx = ramps.findIndex(r => r.id === ramp.id)
  if (idx >= 0) ramps[idx] = ramp
  else ramps.push(ramp)
}

export function registerFloorObstacle(floor: FloorId, x: number, z: number, width: number, depth: number, height = 3.2) {
  const base = FLOOR_Y[floor]
  floorObstacles.push({ floor, x, z, w: width * 0.5, d: depth * 0.5, yMin: base - 0.5, yMax: base + height })
}

// Pre-register the canonical Sindorim Station multi-level walkable graph so
// navigation always matches SINDORIM_SPEC.md from frame 0.
function seedCanonicalNav() {
  // === 1F: Line 1 Main Island Platform (y = 0.0) ===
  // Split cleanly around the 3 open stairwells:
  //   North down stair: x in [-1.4, 1.4], z in [-22.0, -12.0]
  //   Central up stair: x in [-1.35, 1.35], z in [-2.0, +8.4]
  //   South down stair: x in [-1.4, 1.4], z in [+20.0, +30.0]
  registerZone({ id: '1f-far-north', floor: '1F', minX: -3.45, maxX: 3.45, minZ: -53.2, maxZ: -22.05, y: 0 })
  registerZone({ id: '1f-n-west', floor: '1F', minX: -3.45, maxX: -1.45, minZ: -22.1, maxZ: -11.95, y: 0 })
  registerZone({ id: '1f-n-east', floor: '1F', minX: 1.45, maxX: 3.45, minZ: -22.1, maxZ: -11.95, y: 0 })
  registerZone({ id: '1f-mid-north', floor: '1F', minX: -3.45, maxX: 3.45, minZ: -12.0, maxZ: -2.05, y: 0 })
  registerZone({ id: '1f-c-west', floor: '1F', minX: -3.45, maxX: -1.4, minZ: -2.1, maxZ: 8.45, y: 0 })
  registerZone({ id: '1f-c-east', floor: '1F', minX: 1.4, maxX: 3.45, minZ: -2.1, maxZ: 8.45, y: 0 })
  registerZone({ id: '1f-mid-south', floor: '1F', minX: -3.45, maxX: 3.45, minZ: 8.4, maxZ: 20.0, y: 0 })
  registerZone({ id: '1f-s-west', floor: '1F', minX: -3.45, maxX: -1.45, minZ: 19.95, maxZ: 30.1, y: 0 })
  registerZone({ id: '1f-s-east', floor: '1F', minX: 1.45, maxX: 3.45, minZ: 19.95, maxZ: 30.1, y: 0 })
  registerZone({ id: '1f-far-south', floor: '1F', minX: -3.45, maxX: 3.45, minZ: 30.05, maxZ: 53.2, y: 0 })

  // === 2F: Line 1 Elevated Concourse (y = +5.2) ===
  // Spans x in [-17.2, 17.2], z in [-13.2, 3.2] with clean cutout around 1F->2F stair (x in [-1.45, 1.45], z in [-2.0, 3.5])
  registerZone({ id: '2f-north', floor: '2F', minX: -17.2, maxX: 17.2, minZ: -13.2, maxZ: -2.0, y: 5.2 })
  registerZone({ id: '2f-south-west', floor: '2F', minX: -17.2, maxX: -1.45, minZ: -2.05, maxZ: 3.2, y: 5.2 })
  registerZone({ id: '2f-south-east', floor: '2F', minX: 1.45, maxX: 17.2, minZ: -2.05, maxZ: 3.2, y: 5.2 })

  // === 3F: Line 1 Upper Concourse Deck (y = +9.4) ===
  registerZone({ id: '3f-deck', floor: '3F', minX: -13.2, maxX: 7.2, minZ: -13.2, maxZ: -9.85, y: 9.4 })
  registerZone({ id: '3f-east-balcony', floor: '3F', minX: -8.0, maxX: 7.2, minZ: -13.2, maxZ: -5.2, y: 9.4 })

  // === B1: Line 2 Transfer Concourse (y = -4.8) ===
  // Main hall x in [-29.5, 29.5], z in [-24.5, 9.8], split neatly around the 3 B1->B2 stair cutouts:
  //   West B1->B2 stair: x in [-19.6, -10.0], z in [-2.2, 0.6]
  //   East B1->B2 stair: x in [+10.0, +19.6], z in [-2.2, 0.6]
  //   Sinjeong B1->B2 stair: x in [+6.0, +15.6], z in [-13.8, -11.2]
  registerZone({ id: 'b1-north-strip', floor: 'B1', minX: -29.5, maxX: 29.5, minZ: -24.5, maxZ: -13.9, y: -4.8 })
  registerZone({ id: 'b1-sinjeong-west', floor: 'B1', minX: -29.5, maxX: 6.0, minZ: -13.95, maxZ: -11.15, y: -4.8 })
  registerZone({ id: 'b1-sinjeong-east', floor: 'B1', minX: 15.7, maxX: 29.5, minZ: -13.95, maxZ: -11.15, y: -4.8 })
  registerZone({ id: 'b1-mid-strip', floor: 'B1', minX: -29.5, maxX: 29.5, minZ: -11.2, maxZ: -2.25, y: -4.8 })
  registerZone({ id: 'b1-center-between-stairs', floor: 'B1', minX: -10.0, maxX: 10.0, minZ: -2.3, maxZ: 0.7, y: -4.8 })
  registerZone({ id: 'b1-far-west', floor: 'B1', minX: -29.5, maxX: -19.7, minZ: -2.3, maxZ: 0.7, y: -4.8 })
  registerZone({ id: 'b1-far-east', floor: 'B1', minX: 19.7, maxX: 29.5, minZ: -2.3, maxZ: 0.7, y: -4.8 })
  registerZone({ id: 'b1-south-strip', floor: 'B1', minX: -29.5, maxX: 29.5, minZ: 0.65, maxZ: 9.8, y: -4.8 })
  registerZone({ id: 'b1-south-corridor', floor: 'B1', minX: -4.6, maxX: 4.6, minZ: 9.7, maxZ: 32.5, y: -4.8 })

  // === B2: Line 2 Main Platform (y = -9.6) ===
  registerZone({ id: 'b2-main-west', floor: 'B2', minX: -43.5, maxX: -8.5, minZ: -4.2, maxZ: 2.65, y: -9.6 })
  registerZone({ id: 'b2-main-north-band', floor: 'B2', minX: -8.6, maxX: 43.5, minZ: -1.95, maxZ: 2.65, y: -9.6 })
  registerZone({ id: 'b2-main-east', floor: 'B2', minX: -3.9, maxX: 43.5, minZ: -4.2, maxZ: 2.65, y: -9.6 })

  // === B2: Line 2 Sinjeong Branch Platform (y = -9.6) ===
  registerZone({ id: 'b2-sinjeong-west', floor: 'B2', minX: -37.5, maxX: 3.9, minZ: -15.65, maxZ: -9.5, y: -9.6 })
  registerZone({ id: 'b2-sinjeong-south-band', floor: 'B2', minX: 3.8, maxX: 37.5, minZ: -15.65, maxZ: -12.05, y: -9.6 })
  registerZone({ id: 'b2-sinjeong-east', floor: 'B2', minX: 8.5, maxX: 37.5, minZ: -15.65, maxZ: -9.5, y: -9.6 })

  // === B3: Underpass between B2 Main & Sinjeong Platforms (y = -11.8) ===
  registerZone({ id: 'b3-underpass', floor: 'B3', minX: -4.0, maxX: 4.0, minZ: -12.0, maxZ: -2.0, y: -11.8 })

  // === Walkable Stairs / Escalators (Ramps) ===
  registerRamp({ id: 'ramp-1f-b1-north', floorFrom: '1F', floorTo: 'B1', minX: -1.35, maxX: 1.35, minZ: -22.0, maxZ: -12.0, axis: 'z', yAtMin: -4.8, yAtMax: 0.0 })
  registerRamp({ id: 'ramp-1f-b1-south', floorFrom: '1F', floorTo: 'B1', minX: -1.35, maxX: 1.35, minZ: 20.0, maxZ: 30.0, axis: 'z', yAtMin: 0.0, yAtMax: -4.8 })
  registerRamp({ id: 'ramp-1f-2f-center', floorFrom: '1F', floorTo: '2F', minX: -1.3, maxX: 1.3, minZ: -2.0, maxZ: 8.4, axis: 'z', yAtMin: 5.2, yAtMax: 0.0 })
  registerRamp({ id: 'ramp-2f-3f', floorFrom: '2F', floorTo: '3F', minX: -10.9, maxX: -8.3, minZ: -9.9, maxZ: -1.5, axis: 'z', yAtMin: 9.4, yAtMax: 5.2 })
  registerRamp({ id: 'ramp-b1-b2-west', floorFrom: 'B1', floorTo: 'B2', minX: -19.6, maxX: -10.0, minZ: -2.15, maxZ: 0.55, axis: 'x', yAtMin: -9.6, yAtMax: -4.8 })
  registerRamp({ id: 'ramp-b1-b2-east', floorFrom: 'B1', floorTo: 'B2', minX: 10.0, maxX: 19.6, minZ: -2.15, maxZ: 0.55, axis: 'x', yAtMin: -4.8, yAtMax: -9.6 })
  registerRamp({ id: 'ramp-b1-b2-sinjeong', floorFrom: 'B1', floorTo: 'B2', minX: 6.0, maxX: 15.6, minZ: -13.75, maxZ: -11.25, axis: 'x', yAtMin: -4.8, yAtMax: -9.6 })
  registerRamp({ id: 'ramp-b2-b3-west', floorFrom: 'B2', floorTo: 'B3', minX: -8.5, maxX: -4.0, minZ: -4.15, maxZ: -2.05, axis: 'x', yAtMin: -9.6, yAtMax: -11.8 })
  registerRamp({ id: 'ramp-b3-b2-east', floorFrom: 'B3', floorTo: 'B2', minX: 4.0, maxX: 8.5, minZ: -11.95, maxZ: -9.85, axis: 'x', yAtMin: -11.8, yAtMax: -9.6 })
}
seedCanonicalNav()

function rampHeight(r: WalkRamp, x: number, z: number): number {
  const t = r.axis === 'z'
    ? T.MathUtils.clamp((z - r.minZ) / Math.max(0.001, r.maxZ - r.minZ), 0, 1)
    : T.MathUtils.clamp((x - r.minX) / Math.max(0.001, r.maxX - r.minX), 0, 1)
  return T.MathUtils.lerp(r.yAtMin, r.yAtMax, t)
}

function inside(minX: number, maxX: number, minZ: number, maxZ: number, x: number, z: number, pad = 0): boolean {
  return x >= minX - pad && x <= maxX + pad && z >= minZ - pad && z <= maxZ + pad
}

function closestPointOnRect(minX: number, maxX: number, minZ: number, maxZ: number, x: number, z: number) {
  const cx = T.MathUtils.clamp(x, minX, maxX)
  const cz = T.MathUtils.clamp(z, minZ, maxZ)
  const dx = x - cx
  const dz = z - cz
  return { cx, cz, distSq: dx * dx + dz * dz }
}

/**
 * Constrain a 3D player position `(x, y, z)` to the connected Sindorim multi-level
 * walkable surface graph, updating `pos.y` smoothly across ramps and pushing out
 * of floor-local obstacles.
 */
export function constrainNav(pos: T.Vector3): FloorId {
  const maxStep = 1.05
  const r = 0.248

  // 1. Prioritize any reachable ramp first so flat floor zones overlapping
  //    below/above stair footprints (e.g. 2F->3F, B2->B1) never pin the player
  //    to the lower slab when ascending/descending.
  let bestY: number | null = null
  let bestDelta = Infinity
  const rampCapture = 0.72

  for (const rm of ramps) {
    if (inside(rm.minX, rm.maxX, rm.minZ, rm.maxZ, pos.x, pos.z, 0.03)) {
      const y = rampHeight(rm, pos.x, pos.z)
      const dy = Math.abs(y - pos.y)
      if (dy <= rampCapture && dy < bestDelta) {
        bestDelta = dy
        bestY = y
      }
    }
  }
  if (bestY === null) {
    for (const zn of zones) {
      if (inside(zn.minX, zn.maxX, zn.minZ, zn.maxZ, pos.x, pos.z, 0.02)) {
        const dy = Math.abs(zn.y - pos.y)
        if (dy <= maxStep && dy < bestDelta) {
          bestDelta = dy
          bestY = zn.y
        }
      }
    }
  }

  // 2. If outside walkable surfaces at this elevation, project onto the nearest reachable surface.
  if (bestY === null) {
    let bestDistSq = Infinity
    let bestX = pos.x
    let bestZ = pos.z
    let projY = pos.y

    for (const rm of ramps) {
      const { cx, cz, distSq } = closestPointOnRect(rm.minX, rm.maxX, rm.minZ, rm.maxZ, pos.x, pos.z)
      const y = rampHeight(rm, cx, cz)
      if (Math.abs(y - pos.y) <= maxStep + 0.35 && distSq < bestDistSq) {
        bestDistSq = distSq
        bestX = cx
        bestZ = cz
        projY = y
      }
    }
    for (const zn of zones) {
      const { cx, cz, distSq } = closestPointOnRect(zn.minX, zn.maxX, zn.minZ, zn.maxZ, pos.x, pos.z)
      if (Math.abs(zn.y - pos.y) <= maxStep + 0.35 && distSq < bestDistSq) {
        bestDistSq = distSq
        bestX = cx
        bestZ = cz
        projY = zn.y
      }
    }
    pos.x = bestX
    pos.z = bestZ
    bestY = projY
  }

  pos.y = bestY

  // 3. Push out of 1F legacy obstacles (only when standing on 1F).
  if (Math.abs(pos.y) < 1.2) {
    for (const { x, z, w, d } of obstacles) {
      const dx = pos.x - T.MathUtils.clamp(pos.x, x - w, x + w)
      const dz = pos.z - T.MathUtils.clamp(pos.z, z - d, z + d)
      const dist = dx * dx + dz * dz
      if (dist >= r * r || dist === 0) continue
      const push = r / Math.sqrt(dist) - 1
      pos.x += dx * push
      pos.z += dz * push
    }
  }

  // 4. Push out of floor-scoped obstacles.
  for (const ob of floorObstacles) {
    if (pos.y < ob.yMin || pos.y > ob.yMax) continue
    const dx = pos.x - T.MathUtils.clamp(pos.x, ob.x - ob.w, ob.x + ob.w)
    const dz = pos.z - T.MathUtils.clamp(pos.z, ob.z - ob.d, ob.z + ob.d)
    const dist = dx * dx + dz * dz
    if (dist >= r * r || dist === 0) continue
    const push = r / Math.sqrt(dist) - 1
    pos.x += dx * push
    pos.z += dz * push
  }

  return detectFloor(pos.y)
}

export function detectFloor(y: number): FloorId {
  if (y >= 7.3) return '3F'
  if (y >= 2.6) return '2F'
  if (y >= -2.4) return '1F'
  if (y >= -7.2) return 'B1'
  if (y >= -10.7) return 'B2'
  return 'B3'
}
