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

export type BoxCollider = {
  minX: number
  maxX: number
  minY: number
  maxY: number
  minZ: number
  maxZ: number
  ignoreOnRamp?: string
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
    floor: '3F', x: -5.5, y: 9.4, z: -11.5, yaw: -2.4, pitch: -0.1,
    ko: '3F 선상대합실 상층', en: '3F Upper Concourse',
    subKo: '1호선 전망·북부 연결통로', subEn: 'Line 1 Overlook Deck', color: '#3b82f6',
  },
  '2F': {
    floor: '2F', x: 5.5, y: 5.2, z: -6.5, yaw: 1.25, pitch: -0.06,
    ko: '2F 1호선 선상대합실', en: '2F Line 1 Concourse',
    subKo: '4·5·6번 출구 / 개찰구', subEn: 'Exits 4, 5, 6 · Gates', color: '#0052A4',
  },
  '1F': {
    // Open sunlit golden-hour vista looking down the 1F Line 1 platform toward the
    // Korail signs, passing train, D-Cube City skyline, and 2F glass skybridge.
    floor: '1F', x: 2.35, y: 0.0, z: -27.5, yaw: Math.PI - 0.08, pitch: -0.04,
    ko: '1F 1호선 승강장', en: '1F Line 1 Platform',
    subKo: '영등포·소요산 / 용산 급행 / 구로·인천', subEn: 'Soyosan · Yongsan Exp · Incheon', color: '#0052A4',
  },
  'B1': {
    floor: 'B1', x: 0.0, y: -4.8, z: -6.0, yaw: 0.0, pitch: -0.04,
    ko: 'B1 2호선 대합실·환승통로', en: 'B1 Transfer Concourse',
    subKo: '1·2·3번 출구 / 1·2호선 환승', subEn: 'Exits 1, 2, 3 · Transfer Hall', color: '#0ea5e9',
  },
  'B2': {
    floor: 'B2', x: -1.2, y: -9.6, z: -0.75, yaw: -Math.PI * 0.5 + 0.06, pitch: -0.03,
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
const boxColliders: BoxCollider[] = []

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

/**
 * Register a solid 3D AABB collider (walls, stair balustrades, railings, pillars,
 * ticket gates, kiosks, PSD glass walls). Players and swept steps cannot pass through.
 */
export function registerBoxCollider(
  minX: number, maxX: number,
  minY: number, maxY: number,
  minZ: number, maxZ: number,
  ignoreOnRamp?: string
) {
  boxColliders.push({
    minX: Math.min(minX, maxX),
    maxX: Math.max(minX, maxX),
    minY: Math.min(minY, maxY),
    maxY: Math.max(minY, maxY),
    minZ: Math.min(minZ, maxZ),
    maxZ: Math.max(minZ, maxZ),
    ignoreOnRamp,
  })
}

export function registerFloorObstacle(floor: FloorId, x: number, z: number, width: number, depth: number, height = 3.2) {
  const base = FLOOR_Y[floor]
  registerBoxCollider(
    x - width * 0.5, x + width * 0.5,
    base - 0.15, base + height,
    z - depth * 0.5, z + depth * 0.5
  )
}

export function getBoxColliders(): readonly BoxCollider[] {
  return boxColliders
}

// Add solid side-wall colliders along every staircase so a player can NEVER
// walk sideways through stair glass balustrades or under low stair undersides.
function addStairSideWalls(r: WalkRamp) {
  const t = 0.16
  const lowY = Math.min(r.yAtMin, r.yAtMax) - 0.1
  const highY = Math.max(r.yAtMin, r.yAtMax) + 1.35
  if (r.axis === 'z') {
    registerBoxCollider(r.minX - t, r.minX + 0.02, lowY, highY, r.minZ + 0.18, r.maxZ - 0.18)
    registerBoxCollider(r.maxX - 0.02, r.maxX + t, lowY, highY, r.minZ + 0.18, r.maxZ - 0.18)
  } else {
    registerBoxCollider(r.minX + 0.18, r.maxX - 0.18, lowY, highY, r.minZ - t, r.minZ + 0.02)
    registerBoxCollider(r.minX + 0.18, r.maxX - 0.18, lowY, highY, r.maxZ - 0.02, r.maxZ + t)
  }
}

function seedCanonicalNav() {
  // === 1F: Line 1 Main Island Platform (y = 0.0) ===
  // Keep inner margin safely inside the Line 1 PSD glass walls (x = +-3.88) and end fences (z = +-53.7)
  registerZone({ id: '1f-far-north', floor: '1F', minX: -3.45, maxX: 3.45, minZ: -53.1, maxZ: -22.2, y: 0 })
  registerZone({ id: '1f-n-west', floor: '1F', minX: -3.45, maxX: -1.62, minZ: -22.3, maxZ: -11.9, y: 0 })
  registerZone({ id: '1f-n-east', floor: '1F', minX: 1.62, maxX: 3.45, minZ: -22.3, maxZ: -11.9, y: 0 })
  registerZone({ id: '1f-mid-north', floor: '1F', minX: -3.45, maxX: 3.45, minZ: -12.0, maxZ: -2.2, y: 0 })
  registerZone({ id: '1f-c-west', floor: '1F', minX: -3.45, maxX: -1.55, minZ: -2.3, maxZ: 8.5, y: 0 })
  registerZone({ id: '1f-c-east', floor: '1F', minX: 1.55, maxX: 3.45, minZ: -2.3, maxZ: 8.5, y: 0 })
  registerZone({ id: '1f-mid-south', floor: '1F', minX: -3.45, maxX: 3.45, minZ: 8.4, maxZ: 20.0, y: 0 })
  registerZone({ id: '1f-s-west', floor: '1F', minX: -3.45, maxX: -1.62, minZ: 19.9, maxZ: 30.2, y: 0 })
  registerZone({ id: '1f-s-east', floor: '1F', minX: 1.62, maxX: 3.45, minZ: 19.9, maxZ: 30.2, y: 0 })
  registerZone({ id: '1f-far-south', floor: '1F', minX: -3.45, maxX: 3.45, minZ: 30.1, maxZ: 53.1, y: 0 })

  // 1F back-end stair guardrails (prevent walking into stairwell pits from closed ends)
  registerBoxCollider(-1.62, 1.62, -0.2, 1.5, -22.35, -21.95)
  registerBoxCollider(-1.62, 1.62, -0.2, 1.5, 29.95, 30.35)
  // 1F under-stair solid bulkhead for 1F->2F escalator (ignored while walking on the ramp itself)
  registerBoxCollider(-1.55, 1.55, -0.2, 2.2, -2.2, 4.4, 'ramp-1f-2f-center')

  // === 2F: Line 1 Elevated Concourse (y = +5.2) ===
  // Split around BOTH the 1F->2F stairwell cutout (x in [-1.55, 1.55], z in [-2.0, 3.5])
  // AND the 2F->3F ascending stair footprint (x in [-11.1, -8.1], z in [-9.9, -1.5]).
  registerZone({ id: '2f-far-north', floor: '2F', minX: -17.0, maxX: 17.0, minZ: -13.0, maxZ: -9.9, y: 5.2 })
  registerZone({ id: '2f-stair3-west', floor: '2F', minX: -17.0, maxX: -11.15, minZ: -10.0, maxZ: -1.4, y: 5.2 })
  registerZone({ id: '2f-stair3-east', floor: '2F', minX: -8.05, maxX: 17.0, minZ: -10.0, maxZ: -1.9, y: 5.2 })
  registerZone({ id: '2f-south-west', floor: '2F', minX: -17.0, maxX: -1.58, minZ: -2.0, maxZ: 3.0, y: 5.2 })
  registerZone({ id: '2f-south-east', floor: '2F', minX: 1.58, maxX: 17.0, minZ: -2.0, maxZ: 3.0, y: 5.2 })
  // 2F stairwell railing at z = +3.5 (closed south edge of 1F->2F stair pit)
  registerBoxCollider(-1.6, 1.6, 5.0, 6.6, 3.1, 3.65, 'ramp-1f-2f-center')
  // 2F under-stair solid bulkhead behind 2F->3F stair
  registerBoxCollider(-11.15, -8.05, 5.0, 7.2, -10.0, -5.2, 'ramp-2f-3f')

  // === 3F: Line 1 Upper Concourse Deck (y = +9.4) ===
  registerZone({ id: '3f-deck', floor: '3F', minX: -13.0, maxX: 7.0, minZ: -13.0, maxZ: -9.85, y: 9.4 })
  registerZone({ id: '3f-east-balcony', floor: '3F', minX: -7.85, maxX: 7.0, minZ: -13.0, maxZ: -5.3, y: 9.4 })
  // 3F overlook railings (stop at x = -11.05 to keep the 2F->3F stair landing open!)
  registerBoxCollider(-13.3, -11.05, 9.2, 10.7, -10.0, -9.7)
  registerBoxCollider(-8.15, -7.85, 9.2, 10.7, -9.9, -5.0)
  registerBoxCollider(-8.0, 7.3, 9.2, 10.7, -5.2, -4.9)

  // === B1: Line 2 Transfer Concourse (y = -4.8) ===
  // Split cleanly around all 3 B1->B2 stair cutouts and the 2 ascending 1F->B1 stair footprints
  registerZone({ id: 'b1-north-strip', floor: 'B1', minX: -29.3, maxX: 29.3, minZ: -24.4, maxZ: -14.0, y: -4.8 })
  registerZone({ id: 'b1-sinjeong-west', floor: 'B1', minX: -29.3, maxX: 6.0, minZ: -14.1, maxZ: -11.0, y: -4.8 })
  registerZone({ id: 'b1-sinjeong-east', floor: 'B1', minX: 15.85, maxX: 29.3, minZ: -14.1, maxZ: -11.0, y: -4.8 })
  registerZone({ id: 'b1-mid-strip', floor: 'B1', minX: -29.3, maxX: 29.3, minZ: -11.1, maxZ: -2.4, y: -4.8 })
  registerZone({ id: 'b1-center-between', floor: 'B1', minX: -10.0, maxX: 10.0, minZ: -2.5, maxZ: 0.85, y: -4.8 })
  registerZone({ id: 'b1-far-west', floor: 'B1', minX: -29.3, maxX: -19.85, minZ: -2.5, maxZ: 0.85, y: -4.8 })
  registerZone({ id: 'b1-far-east', floor: 'B1', minX: 19.85, maxX: 29.3, minZ: -2.5, maxZ: 0.85, y: -4.8 })
  registerZone({ id: 'b1-south-strip', floor: 'B1', minX: -29.3, maxX: 29.3, minZ: 0.75, maxZ: 9.5, y: -4.8 })
  registerZone({ id: 'b1-south-corridor', floor: 'B1', minX: -4.45, maxX: 4.45, minZ: 9.4, maxZ: 32.4, y: -4.8 })
  // Closed back-end guardrails on B1 around the 3 B1->B2 stair wells
  registerBoxCollider(-19.85, -19.55, -5.0, -3.4, -2.4, 0.8)
  registerBoxCollider(19.55, 19.85, -5.0, -3.4, -2.4, 0.8)
  registerBoxCollider(15.55, 15.85, -5.0, -3.4, -14.0, -11.0)
  // Solid stair-bulkhead behind the ascending 1F->B1 stairs on B1
  registerBoxCollider(-1.55, 1.55, -5.0, -1.6, -15.5, -11.8, 'ramp-1f-b1-north')
  registerBoxCollider(-1.55, 1.55, -5.0, -1.6, 19.8, 23.5, 'ramp-1f-b1-south')

  // === B2: Line 2 Main Platform (y = -9.6) ===
  // Split around B2->B3 west stair (x in [-8.5, -4.0], z in [-4.2, -2.0])
  // AND keep solid clearance around the B1->B2 descending stair undersides
  registerZone({ id: 'b2-main-west', floor: 'B2', minX: -43.2, maxX: -8.5, minZ: -4.1, maxZ: 2.5, y: -9.6 })
  registerZone({ id: 'b2-main-north-band', floor: 'B2', minX: -8.6, maxX: 43.2, minZ: -1.85, maxZ: 2.5, y: -9.6 })
  registerZone({ id: 'b2-main-east', floor: 'B2', minX: -3.75, maxX: 43.2, minZ: -4.1, maxZ: 2.5, y: -9.6 })
  registerBoxCollider(-4.05, -3.75, -9.8, -8.3, -4.3, -1.85)
  // Under-stair solid bulkheads on B2 for B1->B2 stairs (ignored while walking on the ramp itself)
  registerBoxCollider(-15.5, -10.0, -9.8, -7.2, -2.3, 0.7, 'ramp-b1-b2-west')
  registerBoxCollider(10.0, 15.5, -9.8, -7.2, -2.3, 0.7, 'ramp-b1-b2-east')

  // === B2: Line 2 Sinjeong Branch Platform (y = -9.6) ===
  registerZone({ id: 'b2-sinjeong-west', floor: 'B2', minX: -37.2, maxX: 3.75, minZ: -15.5, maxZ: -9.65, y: -9.6 })
  registerZone({ id: 'b2-sinjeong-south-band', floor: 'B2', minX: 3.65, maxX: 37.2, minZ: -15.5, maxZ: -12.15, y: -9.6 })
  registerZone({ id: 'b2-sinjeong-east', floor: 'B2', minX: 8.5, maxX: 37.2, minZ: -15.5, maxZ: -9.65, y: -9.6 })
  registerBoxCollider(3.75, 4.05, -9.8, -8.3, -12.15, -9.55)
  registerBoxCollider(6.0, 11.2, -9.8, -7.2, -13.9, -11.25, 'ramp-b1-b2-sinjeong')

  // === B3: Underpass between B2 Main & Sinjeong Platforms (y = -11.8) ===
  registerZone({ id: 'b3-underpass', floor: 'B3', minX: -3.75, maxX: 3.75, minZ: -11.75, maxZ: -2.25, y: -11.8 })

  // === Walkable Stairs / Escalators (Ramps) ===
  const allRamps: WalkRamp[] = [
    { id: 'ramp-1f-b1-north', floorFrom: '1F', floorTo: 'B1', minX: -1.35, maxX: 1.35, minZ: -22.0, maxZ: -12.0, axis: 'z', yAtMin: -4.8, yAtMax: 0.0 },
    { id: 'ramp-1f-b1-south', floorFrom: '1F', floorTo: 'B1', minX: -1.35, maxX: 1.35, minZ: 20.0, maxZ: 30.0, axis: 'z', yAtMin: 0.0, yAtMax: -4.8 },
    { id: 'ramp-1f-2f-center', floorFrom: '1F', floorTo: '2F', minX: -1.3, maxX: 1.3, minZ: -2.0, maxZ: 8.4, axis: 'z', yAtMin: 5.2, yAtMax: 0.0 },
    { id: 'ramp-2f-3f', floorFrom: '2F', floorTo: '3F', minX: -10.9, maxX: -8.3, minZ: -9.9, maxZ: -1.5, axis: 'z', yAtMin: 9.4, yAtMax: 5.2 },
    { id: 'ramp-b1-b2-west', floorFrom: 'B1', floorTo: 'B2', minX: -19.6, maxX: -10.0, minZ: -2.15, maxZ: 0.55, axis: 'x', yAtMin: -9.6, yAtMax: -4.8 },
    { id: 'ramp-b1-b2-east', floorFrom: 'B1', floorTo: 'B2', minX: 10.0, maxX: 19.6, minZ: -2.15, maxZ: 0.55, axis: 'x', yAtMin: -4.8, yAtMax: -9.6 },
    { id: 'ramp-b1-b2-sinjeong', floorFrom: 'B1', floorTo: 'B2', minX: 6.0, maxX: 15.6, minZ: -13.75, maxZ: -11.25, axis: 'x', yAtMin: -4.8, yAtMax: -9.6 },
    { id: 'ramp-b2-b3-west', floorFrom: 'B2', floorTo: 'B3', minX: -8.5, maxX: -4.0, minZ: -4.15, maxZ: -2.05, axis: 'x', yAtMin: -9.6, yAtMax: -11.8 },
    { id: 'ramp-b3-b2-east', floorFrom: 'B3', floorTo: 'B2', minX: 4.0, maxX: 8.5, minZ: -11.95, maxZ: -9.85, axis: 'x', yAtMin: -11.8, yAtMax: -9.6 },
  ]
  for (const r of allRamps) {
    registerRamp(r)
    addStairSideWalls(r)
  }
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

function activeRampId(pos: T.Vector3): string | null {
  let bestId: string | null = null
  let bestDelta = 0.6
  for (const rm of ramps) {
    if (inside(rm.minX, rm.maxX, rm.minZ, rm.maxZ, pos.x, pos.z, 0.15)) {
      const dy = Math.abs(rampHeight(rm, pos.x, pos.z) - pos.y)
      if (dy < bestDelta) {
        bestDelta = dy
        bestId = rm.id
      }
    }
  }
  return bestId
}

function pushOutOfColliders(pos: T.Vector3, radius: number) {
  const footY = pos.y + 0.15
  const headY = pos.y + 1.65
  const onRamp = activeRampId(pos)

  // 1F legacy obstacles from parts.ts (only active on 1F)
  if (Math.abs(pos.y) < 1.1) {
    for (const { x, z, w, d } of obstacles) {
      const dx = pos.x - T.MathUtils.clamp(pos.x, x - w, x + w)
      const dz = pos.z - T.MathUtils.clamp(pos.z, z - d, z + d)
      const distSq = dx * dx + dz * dz
      if (distSq >= radius * radius) continue
      if (distSq > 1e-8) {
        const push = radius / Math.sqrt(distSq) - 1
        pos.x += dx * push
        pos.z += dz * push
      } else {
        const px = (w + radius) - Math.abs(pos.x - x)
        const pz = (d + radius) - Math.abs(pos.z - z)
        if (px < pz) pos.x += pos.x >= x ? px : -px
        else pos.z += pos.z >= z ? pz : -pz
      }
    }
  }

  // 3D AABB solid wall & prop colliders
  for (const c of boxColliders) {
    if (c.ignoreOnRamp && c.ignoreOnRamp === onRamp) continue
    if (headY < c.minY || footY > c.maxY) continue
    const cx = T.MathUtils.clamp(pos.x, c.minX, c.maxX)
    const cz = T.MathUtils.clamp(pos.z, c.minZ, c.maxZ)
    const dx = pos.x - cx
    const dz = pos.z - cz
    const distSq = dx * dx + dz * dz
    if (distSq >= radius * radius) continue
    if (distSq > 1e-8) {
      const push = radius / Math.sqrt(distSq) - 1
      pos.x += dx * push
      pos.z += dz * push
    } else {
      const midX = (c.minX + c.maxX) * 0.5
      const midZ = (c.minZ + c.maxZ) * 0.5
      const penX = (c.maxX - c.minX) * 0.5 + radius - Math.abs(pos.x - midX)
      const penZ = (c.maxZ - c.minZ) * 0.5 + radius - Math.abs(pos.z - midZ)
      if (penX < penZ) pos.x += pos.x >= midX ? penX : -penX
      else pos.z += pos.z >= midZ ? penZ : -penZ
    }
  }
}

function projectToSurface(pos: T.Vector3): void {
  const maxStep = 0.85
  const rampCapture = 0.55

  // 1. Prioritize reachable ramps first (side walls already block lateral entry!)
  let bestY: number | null = null
  let bestDelta = Infinity

  for (const rm of ramps) {
    if (inside(rm.minX, rm.maxX, rm.minZ, rm.maxZ, pos.x, pos.z, 0.02)) {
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

  // 2. If outside walkable surfaces, clamp cleanly back inside the nearest reachable zone/ramp.
  if (bestY === null) {
    let bestDistSq = Infinity
    let bestX = pos.x
    let bestZ = pos.z
    let projY = pos.y

    for (const rm of ramps) {
      const { cx, cz, distSq } = closestPointOnRect(rm.minX, rm.maxX, rm.minZ, rm.maxZ, pos.x, pos.z)
      const y = rampHeight(rm, cx, cz)
      if (Math.abs(y - pos.y) <= rampCapture + 0.2 && distSq < bestDistSq) {
        bestDistSq = distSq
        bestX = cx
        bestZ = cz
        projY = y
      }
    }
    for (const zn of zones) {
      const { cx, cz, distSq } = closestPointOnRect(zn.minX, zn.maxX, zn.minZ, zn.maxZ, pos.x, pos.z)
      if (Math.abs(zn.y - pos.y) <= maxStep + 0.2 && distSq < bestDistSq) {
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
}

/**
 * Sub-stepped swept movement across the Sindorim multi-level navmesh & solid wall
 * colliders so sprinting never tunnels through thin glass walls, PSDs, or stair rails.
 */
export function moveNav(pos: T.Vector3, dx: number, dz: number): FloorId {
  const dist = Math.hypot(dx, dz)
  const steps = Math.max(1, Math.ceil(dist / 0.1))
  const sx = dx / steps
  const sz = dz / steps
  const radius = 0.28
  for (let i = 0; i < steps; i++) {
    pos.x += sx
    pos.z += sz
    for (let iter = 0; iter < 3; iter++) {
      pushOutOfColliders(pos, radius)
      projectToSurface(pos)
    }
  }
  return detectFloor(pos.y)
}

export function constrainNav(pos: T.Vector3): FloorId {
  const radius = 0.28
  for (let iter = 0; iter < 3; iter++) {
    pushOutOfColliders(pos, radius)
    projectToSurface(pos)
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
