import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshBVH } from 'three-mesh-bvh'
import { obstacles } from './parts'
import { isMobile } from './device'
import { FLOOR_Y, constrainNav, detectFloor, getBoxColliders, moveNav, type FloorId } from './navMesh'
import { createFpsWeapon, RELOAD_SECONDS, type WeaponKind } from './fpsWeapon'
import { createFpsAudio } from './fpsAudio'

// First-person combat controller: weapons, hit detection against the station
// and its enemies, patrolling drones and combat bots, waves, score and the
// HUD state. It owns no input listeners and edits no other module. The host
// forwards input and calls `update` once per frame, after the walker has
// placed the camera and before the frame is drawn.

export type FpsHudState = {
  active: boolean
  weaponName: string
  weaponIndex: 0 | 1
  ammo: number
  magSize: number
  reserve: number
  reloading: boolean
  hp: number
  maxHp: number
  score: number
  kills: number
  wave: number
  enemiesAlive: number
  hitMarker: number // 0..1 fade, >0 shows X hitmarker
  headshot: boolean
  damageFlash: number // 0..1 red vignette
  spread: number // dynamic crosshair spread in px
  ads: boolean
  gameOver: boolean
  killFeed: string
}

const { clamp, damp, lerp, smoothstep } = T.MathUtils

// ---------------------------------------------------------------------------
// Station collision
//
// main.ts discards the CPU copy of every uploaded vertex buffer before the
// first frame, so Mesh.raycast cannot be used against the station. Instead the
// static triangles near the station are copied into a BVH while they still
// exist (createFpsGame must therefore run before releaseUploadedCpuMemory).
// If the arrays are already gone, or the scene is too large, shots fall back
// to the navmesh box colliders plus the floor and wall planes of the spec.

type WorldHit = { point: T.Vector3, normal: T.Vector3, distance: number, fixed: boolean }
type Solid = { owner: T.Object3D, bvh: MeshBVH, triangles: number }

const TRIANGLE_BUDGET = 1_100_000
const LARGE_MODEL = 150_000
// Everything a bullet fired inside the station can plausibly reach.
const REACH = new T.Box3(new T.Vector3(-64, -14.5, -74), new T.Vector3(64, 19, 74))

type LooseMaterial = T.Material & {
  source?: { userData?: Record<string, unknown> }
  opts?: Record<string, unknown>
}

// Foliage, fish, light shafts and glow cards never stop a bullet.
function isSolidMaterial(material: T.Material | T.Material[]) {
  const m = (Array.isArray(material) ? material[0] : material) as LooseMaterial | undefined
  if (!m) return false
  const data = m.userData ?? {}
  const source = m.source?.userData ?? {}
  if (data.organic || data.sway || data.swim || source.organic || source.sway || source.swim || m.opts?.organic) return false
  if (m.blending === T.AdditiveBlending) return false
  if (m.transparent && !m.depthWrite) return false
  return true
}

function captureSolid(top: T.Object3D): Solid | undefined {
  top.updateMatrixWorld(true)
  const toLocal = top.matrixWorld.clone().invert()
  const meshes: T.Mesh[] = []
  let raw = 0
  top.traverse(o => {
    if (!(o instanceof T.Mesh) || (o as unknown as { isSkinnedMesh?: boolean }).isSkinnedMesh) return
    // The batched station and trains are frozen; animated props are not.
    if (o.matrixAutoUpdate) return
    const position = o.geometry?.attributes.position as T.BufferAttribute | undefined
    if (!position || !position.array || position.array.length === 0 || position.itemSize < 3) return
    if (o.geometry.index && o.geometry.index.array.length === 0) return
    if (!isSolidMaterial(o.material)) return
    const count = (o.geometry.index ? o.geometry.index.count : position.count) / 3
    const copies = o instanceof T.InstancedMesh ? o.count : 1
    if (copies > 1 && count * copies > 200_000) return
    raw += count * copies
    meshes.push(o)
  })
  if (!meshes.length) return undefined
  const large = raw > LARGE_MODEL
  let buffer = new Float32Array(Math.min(raw, 262_144) * 9)
  let used = 0
  const relative = new T.Matrix4(), instance = new T.Matrix4()
  let scratch = new Float32Array(0)
  const { min, max } = REACH

  for (const mesh of meshes) {
    const position = mesh.geometry.attributes.position as T.BufferAttribute
    const index = mesh.geometry.index
    const vertices = position.count
    if (scratch.length < vertices * 3) scratch = new Float32Array(vertices * 3)
    const copies = mesh instanceof T.InstancedMesh ? mesh.count : 1
    for (let copy = 0; copy < copies; copy++) {
      relative.multiplyMatrices(toLocal, mesh.matrixWorld)
      if (mesh instanceof T.InstancedMesh) {
        mesh.getMatrixAt(copy, instance)
        relative.multiply(instance)
      }
      const e = relative.elements
      for (let i = 0; i < vertices; i++) {
        const x = position.getX(i), y = position.getY(i), z = position.getZ(i)
        scratch[i * 3] = e[0] * x + e[4] * y + e[8] * z + e[12]
        scratch[i * 3 + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]
        scratch[i * 3 + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]
      }
      const corners = index ? index.count : vertices
      for (let i = 0; i + 2 < corners; i += 3) {
        const a = (index ? index.getX(i) : i) * 3
        const b = (index ? index.getX(i + 1) : i + 1) * 3
        const c = (index ? index.getX(i + 2) : i + 2) * 3
        if (large) {
          const ax = scratch[a], bx = scratch[b], cx = scratch[c]
          if (Math.min(ax, bx, cx) > max.x || Math.max(ax, bx, cx) < min.x) continue
          const az = scratch[a + 2], bz = scratch[b + 2], cz = scratch[c + 2]
          if (Math.min(az, bz, cz) > max.z || Math.max(az, bz, cz) < min.z) continue
          const ay = scratch[a + 1], by = scratch[b + 1], cy = scratch[c + 1]
          if (Math.min(ay, by, cy) > max.y || Math.max(ay, by, cy) < min.y) continue
        }
        if (used + 9 > buffer.length) {
          if (used / 9 >= TRIANGLE_BUDGET) return undefined
          const grown = new Float32Array(Math.min(buffer.length * 2, TRIANGLE_BUDGET * 9 + 9))
          grown.set(buffer)
          buffer = grown
        }
        for (let k = 0; k < 3; k++) {
          buffer[used + k] = scratch[a + k]
          buffer[used + 3 + k] = scratch[b + k]
          buffer[used + 6 + k] = scratch[c + k]
        }
        used += 9
      }
    }
  }
  if (used < 9) return undefined
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.BufferAttribute(buffer.slice(0, used), 3))
  return { owner: top, bvh: new MeshBVH(geometry, { targetLeafSize: 12, indirect: true, verbose: false }), triangles: used / 9 }
}

// Floor and ceiling planes from SINDORIM_SPEC.md: [y, minX, maxX, minZ, maxZ, ...holes]
type Slab = { y: number, rect: number[], holes: number[][] }
const stair1fNorth = [-1.4, 1.4, -22, -12], stair1fSouth = [-1.4, 1.4, 20, 30]
const stair2f = [-1.55, 1.55, -2, 8.4], stair3f = [-11.1, -8.1, -9.9, -1.5]
const stairsB2 = [[-19.6, -10, -2.2, 0.6], [10, 19.6, -2.2, 0.6], [6, 15.6, -13.8, -11.2]]
const stairsB3 = [[-8.5, -4, -4.2, -2], [4, 8.5, -12, -9.8]]
const SLABS: Slab[] = [
  { y: 13, rect: [-17.5, 17.5, -13.5, 3.5], holes: [] },
  { y: 9.4, rect: [-13.5, 7.5, -13.5, -5], holes: [stair3f] },
  { y: 9, rect: [-17.5, 17.5, -13.5, 3.5], holes: [stair3f] },
  { y: 5.2, rect: [-17.5, 17.5, -13.5, 3.5], holes: [stair2f] },
  { y: 4.1, rect: [-4.25, 4.25, -54, 54], holes: [stair2f] },
  { y: 0, rect: [-4.25, 4.25, -54, 54], holes: [stair1fNorth, stair1fSouth] },
  { y: -1.12, rect: [-46, 46, -60, 60], holes: [stair1fNorth, stair1fSouth] },
  { y: -4.8, rect: [-30, 30, -25, 10], holes: stairsB2 },
  { y: -4.8, rect: [-5, 5, 10, 33], holes: [] },
  { y: -6, rect: [-46, 46, -18, 7], holes: stairsB2 },
  { y: -9.6, rect: [-44, 44, -4.5, 3], holes: [stairsB3[0]] },
  { y: -9.6, rect: [-38, 38, -16, -9.2], holes: [stairsB3[1]] },
  { y: -10.7, rect: [-46, 46, -18, 7], holes: [[-4, 4, -12, -2], ...stairsB3] },
  { y: -11.8, rect: [-9, 9, -12.5, -1.5], holes: [] },
]
// Enclosing walls: [minX, maxX, minY, maxY, minZ, maxZ]
const WALLS: number[][] = [
  [-30.3, -30, -4.8, -1.12, -25, 10], [30, 30.3, -4.8, -1.12, -25, 10],
  [-30, 30, -4.8, -1.12, -25.3, -25], [-30, -5, -4.8, -1.12, 10, 10.3], [5, 30, -4.8, -1.12, 10, 10.3],
  [-5.3, -5, -4.8, -1.12, 10, 33], [5, 5.3, -4.8, -1.12, 10, 33], [-5, 5, -4.8, -1.12, 33, 33.3],
  [-46, 46, -10.7, -6, -18.3, -18], [-46, 46, -10.7, -6, 7, 7.3],
  [-46.3, -46, -10.7, -6, -18, 7], [46, 46.3, -10.7, -6, -18, 7],
  [-17.8, -17.5, 5.2, 13, -13.5, 3.5], [17.5, 17.8, 5.2, 13, -13.5, 3.5],
  [-17.5, 17.5, 5.2, 13, -13.8, -13.5], [-17.5, 17.5, 5.2, 13, 3.5, 3.8],
]

function stationCollision(scene: T.Scene, futureScene: T.Scene) {
  const capture = (owner: T.Scene) => {
    const solids: Solid[] = []
    if (isMobile) return solids
    for (const top of owner.children) {
      try {
        const solid = captureSolid(top)
        if (solid) solids.push(solid)
      } catch (error) {
        console.warn('FPS collision capture skipped an object', error)
      }
    }
    return solids
  }
  const eras = [capture(scene), capture(futureScene)]
  // Only a captured station model makes the analytic planes unnecessary.
  const exact = eras.map(solids => solids.some(s => s.triangles > 20_000 && isStill(s.owner)))

  const ray = new T.Ray(), local = new T.Ray()
  const pose = new T.Matrix4(), inverse = new T.Matrix4()
  let future = false

  function isStill(o: T.Object3D) {
    const { position: p, quaternion: q, scale: s } = o
    return p.x === 0 && p.y === 0 && p.z === 0 && q.w === 1 && s.x === 1 && s.y === 1 && s.z === 1
  }

  function castBox(
    o: T.Vector3, d: T.Vector3, limit: number, hit: WorldHit,
    minX: number, maxX: number, minY: number, maxY: number, minZ: number, maxZ: number
  ) {
    let near = 0, far = limit, axis = -1
    for (let i = 0; i < 3; i++) {
      const origin = i === 0 ? o.x : i === 1 ? o.y : o.z
      const dir = i === 0 ? d.x : i === 1 ? d.y : d.z
      const lo = i === 0 ? minX : i === 1 ? minY : minZ
      const hi = i === 0 ? maxX : i === 1 ? maxY : maxZ
      if (Math.abs(dir) < 1e-9) {
        if (origin < lo || origin > hi) return limit
        continue
      }
      let t0 = (lo - origin) / dir, t1 = (hi - origin) / dir
      if (t0 > t1) { const swap = t0; t0 = t1; t1 = swap }
      if (t0 > near) { near = t0; axis = i }
      if (t1 < far) far = t1
      if (near > far) return limit
    }
    // Starting inside a volume is not a hit, so the muzzle never self-blocks.
    if (axis < 0 || near <= 0.01 || near >= limit) return limit
    const dir = axis === 0 ? d.x : axis === 1 ? d.y : d.z
    hit.normal.set(axis === 0 ? -Math.sign(dir) : 0, axis === 1 ? -Math.sign(dir) : 0, axis === 2 ? -Math.sign(dir) : 0)
    return near
  }

  function castAnalytic(o: T.Vector3, d: T.Vector3, limit: number, hit: WorldHit) {
    let best = limit
    for (const c of getBoxColliders()) {
      best = castBox(o, d, best, hit, c.minX, c.maxX, c.minY, c.maxY, c.minZ, c.maxZ)
    }
    for (const w of WALLS) best = castBox(o, d, best, hit, w[0], w[1], w[2], w[3], w[4], w[5])
    for (const { x, z, w, d: depth, height } of obstacles) {
      best = castBox(o, d, best, hit, x - w, x + w, 0, height, z - depth, z + depth)
    }
    if (Math.abs(d.y) > 1e-6) {
      for (const { y, rect, holes } of SLABS) {
        const t = (y - o.y) / d.y
        if (t <= 0.02 || t >= best) continue
        const x = o.x + d.x * t, z = o.z + d.z * t
        if (x < rect[0] || x > rect[1] || z < rect[2] || z > rect[3]) continue
        if (holes.some(h => x > h[0] && x < h[1] && z > h[2] && z < h[3])) continue
        best = t
        hit.normal.set(0, -Math.sign(d.y), 0)
      }
    }
    return best
  }

  return {
    get exact() { return exact[future ? 1 : 0] },
    setEra(isFuture: boolean) { future = isFuture },
    /** Nearest surface along a unit direction, within `limit` metres. */
    raycast(o: T.Vector3, d: T.Vector3, limit: number, hit: WorldHit) {
      const era = future ? 1 : 0
      let best = limit
      hit.fixed = true
      if (!exact[era]) best = castAnalytic(o, d, best, hit)
      ray.origin.copy(o)
      ray.direction.copy(d)
      for (const solid of eras[era]) {
        const { owner } = solid
        if (!owner.visible || !owner.parent) continue
        const still = isStill(owner)
        let query = ray
        if (!still) {
          pose.compose(owner.position, owner.quaternion, owner.scale)
          inverse.copy(pose).invert()
          query = local.copy(ray).applyMatrix4(inverse)
        }
        const found = solid.bvh.raycastFirst(query, T.DoubleSide, 0.01, best)
        if (!found || found.distance >= best) continue
        best = found.distance
        hit.fixed = still
        if (found.face) hit.normal.copy(found.face.normal)
        else hit.normal.copy(d).negate()
        if (!still) hit.normal.transformDirection(pose)
        if (hit.normal.dot(d) > 0) hit.normal.negate()
      }
      if (best >= limit) return false
      hit.distance = best
      hit.point.copy(o).addScaledVector(d, best)
      return true
    },
  }
}

// ---------------------------------------------------------------------------
// Tuning

type WeaponSpec = {
  kind: WeaponKind
  name: string
  magSize: number
  reserve: number
  damage: number
  critical: number
  interval: number
  automatic: boolean
  hipSpread: number
  bloom: number
  kickPitch: number
  kickYaw: number
  zoom: number
}

const WEAPONS: [WeaponSpec, WeaponSpec] = [
  {
    kind: 'rifle', name: 'K2C1 전술 카빈', magSize: 30, reserve: 120, damage: 24, critical: 2.5,
    interval: 60 / 700, automatic: true, hipSpread: 9, bloom: 4.2, kickPitch: 0.0085, kickYaw: 0.0036, zoom: 0.66,
  },
  {
    kind: 'pistol', name: 'K5 전술 권총', magSize: 13, reserve: 52, damage: 38, critical: 2.5,
    interval: 0.13, automatic: false, hipSpread: 7, bloom: 7.5, kickPitch: 0.019, kickYaw: 0.005, zoom: 0.84,
  },
]

// Crosshair pixels to radians of cone half-angle.
const SPREAD_TO_RADIANS = 0.0011
const MAX_HP = 100
const REGEN_DELAY = 5
const REGEN_RATE = 7
const SHOT_RANGE = 160

type EnemyKind = 'drone' | 'bot'
type EnemySpec = {
  label: string
  hp: number
  score: number
  hover: number
  bob: number
  speed: number
  cooldown: [number, number]
  charge: number
  burst: number
  boltSpeed: number
  damage: number
  // Hit spheres in the enemy's own frame: [x, y, z, radius]
  body: number[][]
  core: number[]
  muzzles: number[][]
  barHeight: number
}

const ENEMIES: Record<EnemyKind, EnemySpec> = {
  drone: {
    label: '드론', hp: 60, score: 100, hover: 1.62, bob: 0.11, speed: 3.1,
    cooldown: [2.3, 3.6], charge: 0.7, burst: 1, boltSpeed: 12, damage: 9,
    body: [[0, 0.01, 0, 0.36]], core: [0, 0.015, 0.27, 0.105],
    muzzles: [[0, -0.155, 0.31]], barHeight: 0.5,
  },
  bot: {
    label: '전투봇', hp: 150, score: 200, hover: 1.16, bob: 0.045, speed: 1.9,
    cooldown: [3.2, 4.6], charge: 0.95, burst: 3, boltSpeed: 9.5, damage: 12,
    body: [[0, 0, 0, 0.41], [0, -0.45, 0, 0.27]], core: [0, 0.36, 0.06, 0.17],
    muzzles: [[0.38, 0.17, 0.4], [-0.38, 0.17, 0.4]], barHeight: 0.68,
  },
}

// Open floor on the four combat levels, inset from the navmesh edges.
const SPAWN_AREAS: Partial<Record<FloorId, number[][]>> = {
  '2F': [[-16.4, 16.4, -12.6, -2.6], [-16.4, -2.2, -2.6, 2.6], [2.2, 16.4, -2.6, 2.6]],
  '1F': [[-3.2, 3.2, -52, -23], [-3.2, 3.2, -11.4, -3], [-3.2, 3.2, 9, 19.4], [-3.2, 3.2, 31, 52]],
  'B1': [[-28.6, 28.6, -23.8, -15], [-28.6, 28.6, -10.6, -3], [-28.6, 28.6, 1.4, 9], [-4, 4, 10, 31.6]],
  'B2': [[-42.4, -16.5, -3.6, 2.1], [-8, 9.4, -1.5, 2.1], [16.5, 42.4, -3.6, 2.1], [-36.4, 3, -15, -10.1], [12, 36.4, -15, -10.1]],
}
const COMBAT_FLOORS: FloorId[] = ['2F', '1F', 'B1', 'B2']

const combatFloor = (floor: FloorId): FloorId => floor === '3F' ? '2F' : floor === 'B3' ? 'B2' : floor

// ---------------------------------------------------------------------------
// Enemy construction

const unitBox = new T.BoxGeometry(1, 1, 1)
const unitTube = new T.CylinderGeometry(1, 1, 1, 14)
const unitBall = new T.SphereGeometry(1, 16, 10)
const unitTaper = new T.CylinderGeometry(1, 0.55, 1, 14)
const unitDisc = new T.CircleGeometry(1, 20)
const unitRing = new T.RingGeometry(0.55, 1, 20)
const unitPlane = new T.PlaneGeometry(1, 1)
const unitShard = new T.OctahedronGeometry(1, 0)

function fxMaterials() {
  const standard = (color: number, roughness: number, metalness: number) =>
    new T.MeshStandardMaterial({ color, roughness, metalness })
  const additive = (color: number, gain: number, opacity = 1) => {
    const m = new T.MeshBasicMaterial({
      color, transparent: true, opacity, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide,
    })
    m.color.multiplyScalar(gain)
    return m
  }
  return {
    armor: standard(0x15181d, 0.46, 0.72),
    plate: standard(0xdfe4ea, 0.38, 0.35),
    frame: standard(0x3a4048, 0.4, 0.85),
    hazard: standard(0xffb000, 0.5, 0.2),
    bore: standard(0x050506, 0.9, 0.2),
    rotor: new T.MeshBasicMaterial({ color: 0x0c0e11, transparent: true, opacity: 0.32, depthWrite: false, side: T.DoubleSide }),
    thruster: additive(0x49c8ff, 2.2, 0.9),
    running: additive(0xff3b24, 2, 1),
    beam: additive(0xff2a1a, 1.6, 0.55),
    bolt: additive(0xff4a22, 3.2, 1),
    boltHeavy: additive(0xff9a2a, 3.2, 1),
    halo: additive(0xff3018, 1.2, 0.4),
    tracer: additive(0xffd9a0, 2.6, 0.9),
    spark: additive(0xffb347, 3, 1),
    sparkHot: additive(0xff5a36, 3.2, 1),
    blast: additive(0xffa24a, 2.4, 0.85),
    shock: additive(0xffe2b8, 1.8, 0.5),
    dust: new T.MeshBasicMaterial({ color: 0xa8a39a, transparent: true, opacity: 0.34, depthWrite: false, side: T.DoubleSide }),
    hole: new T.MeshBasicMaterial({ color: 0x050505, transparent: true, opacity: 0.92, depthWrite: false }),
    scorch: new T.MeshBasicMaterial({ color: 0x191613, transparent: true, opacity: 0.42, depthWrite: false }),
    barBack: new T.MeshBasicMaterial({ color: 0x08090b, transparent: true, opacity: 0.78, depthWrite: false }),
    barFill: new T.MeshBasicMaterial({ color: 0xff3a2c }),
    barFillHeavy: new T.MeshBasicMaterial({ color: 0xffa51f }),
  }
}

type FxMaterials = ReturnType<typeof fxMaterials>

function piece(
  parent: T.Object3D, geo: T.BufferGeometry, mat: T.Material,
  x: number, y: number, z: number, sx: number, sy: number, sz: number, rx = 0, ry = 0, rz = 0
) {
  const mesh = new T.Mesh(geo, mat)
  mesh.position.set(x, y, z)
  mesh.scale.set(sx, sy, sz)
  mesh.rotation.set(rx, ry, rz)
  // Pooled objects move every frame; visibility alone decides drawing.
  mesh.frustumCulled = false
  parent.add(mesh)
  return mesh
}

const ROTOR_HUBS = [[0.39, 0.3], [-0.39, 0.3], [0.39, -0.3], [-0.39, -0.3]]

function buildDrone(mats: FxMaterials, eye: T.Material) {
  const skin = new T.Group()
  // Armoured hull, matching the dimensions of the detailed GLB drone.
  piece(skin, unitBall, mats.armor, 0, 0, 0, 0.26, 0.158, 0.304)
  piece(skin, unitBox, mats.plate, 0, 0.134, -0.02, 0.32, 0.07, 0.42)
  piece(skin, unitBox, mats.hazard, 0, 0.175, -0.02, 0.24, 0.014, 0.36)
  for (const side of [-1, 1]) {
    piece(skin, unitBox, mats.plate, 0.235 * side, 0.01, 0.02, 0.07, 0.14, 0.34)
    piece(skin, unitBall, mats.running, 0.27 * side, 0.01, -0.12, 0.014, 0.014, 0.014)
  }
  piece(skin, unitTube, mats.frame, 0, 0.015, 0.255, 0.112, 0.08, 0.112, Math.PI / 2)
  piece(skin, unitRing, mats.plate, 0, 0.015, 0.297, 0.105, 0.105, 1)
  for (const [x, z] of ROTOR_HUBS) {
    const length = Math.hypot(x, z)
    piece(skin, unitBox, mats.frame, x / 2, 0.04, z / 2, 0.045, 0.03, length, 0, Math.atan2(x, z), 0)
    piece(skin, unitTube, mats.armor, x, 0.055, z, 0.125, 0.05, 0.125)
    piece(skin, unitTube, mats.frame, x, 0.056, z, 0.03, 0.06, 0.03)
  }
  piece(skin, unitBox, mats.armor, 0, -0.145, 0.06, 0.18, 0.075, 0.22)
  for (const side of [-1, 1]) {
    piece(skin, unitTube, mats.frame, 0.06 * side, -0.155, 0.21, 0.016, 0.18, 0.016, Math.PI / 2)
  }
  piece(skin, unitBox, mats.plate, 0, 0.18, -0.22, 0.018, 0.19, 0.18)
  piece(skin, unitTube, mats.frame, 0.08, 0.26, -0.16, 0.006, 0.24, 0.006)
  const lens = piece(skin, unitBall, eye, 0, 0.015, 0.275, 0.082, 0.082, 0.045)
  return { skin, lens }
}

function buildBot(mats: FxMaterials, eye: T.Material) {
  const skin = new T.Group()
  // Hover skirt and thruster.
  piece(skin, unitTaper, mats.armor, 0, -0.5, 0, 0.24, 0.3, 0.24)
  piece(skin, unitTube, mats.frame, 0, -0.36, 0, 0.27, 0.04, 0.27)
  piece(skin, unitDisc, mats.thruster, 0, -0.656, 0, 0.12, 0.12, 1, Math.PI / 2)
  piece(skin, unitBox, mats.frame, 0, -0.3, 0, 0.34, 0.14, 0.26)
  // Torso with a high-contrast chest plate.
  piece(skin, unitBox, mats.armor, 0, 0, 0, 0.56, 0.5, 0.36)
  piece(skin, unitBox, mats.plate, 0, 0.05, 0.185, 0.4, 0.28, 0.03)
  piece(skin, unitBox, mats.hazard, 0, -0.16, 0.186, 0.4, 0.045, 0.02)
  piece(skin, unitBox, mats.armor, 0, 0.05, 0.203, 0.1, 0.16, 0.012)
  piece(skin, unitBox, mats.frame, 0, 0.05, -0.22, 0.4, 0.36, 0.12)
  for (const side of [-1, 1]) {
    // Shoulder pods carrying the plasma cannons.
    piece(skin, unitBox, mats.plate, 0.38 * side, 0.17, 0, 0.2, 0.22, 0.32)
    piece(skin, unitBox, mats.hazard, 0.482 * side, 0.17, 0, 0.006, 0.05, 0.26)
    piece(skin, unitTube, mats.frame, 0.38 * side, 0.17, 0.26, 0.05, 0.26, 0.05, Math.PI / 2)
    piece(skin, unitDisc, mats.bore, 0.38 * side, 0.17, 0.392, 0.032, 0.032, 1)
    piece(skin, unitBox, mats.armor, 0.38 * side, -0.13, 0, 0.12, 0.36, 0.14)
    piece(skin, unitBall, mats.running, 0.38 * side, 0.29, 0.1, 0.016, 0.016, 0.016)
  }
  // Head with the glowing visor: the critical hit zone.
  piece(skin, unitBox, mats.frame, 0, 0.27, 0, 0.14, 0.05, 0.14)
  piece(skin, unitBox, mats.armor, 0, 0.37, 0.03, 0.26, 0.19, 0.26)
  piece(skin, unitBox, mats.plate, 0, 0.47, 0.02, 0.2, 0.02, 0.2)
  piece(skin, unitTube, mats.frame, 0.1, 0.55, -0.06, 0.006, 0.2, 0.006)
  const lens = piece(skin, unitBox, eye, 0, 0.37, 0.165, 0.2, 0.055, 0.02)
  return { skin, lens }
}

type Enemy = {
  kind: EnemyKind
  spec: EnemySpec
  root: T.Group
  tilt: T.Group
  skin: T.Object3D
  rotors: T.Object3D[]
  eye: T.MeshBasicMaterial
  beam: T.Mesh
  bar: T.Group
  fill: T.Mesh
  // Ground position on the navmesh and the hovering centre above it.
  nav: T.Vector3
  pos: T.Vector3
  velocity: T.Vector2
  waypoint: T.Vector3
  yaw: number
  phase: number
  alive: boolean
  hp: number
  spawn: number
  hitFlash: number
  engaged: boolean
  sees: boolean
  sightTimer: number
  unseen: number
  repath: number
  strafe: number
  strafeTimer: number
  cooldown: number
  charge: number
  burst: number
  burstTimer: number
  aim: T.Vector3
}

type Bolt = {
  mesh: T.Group
  core: T.Mesh
  live: boolean
  pos: T.Vector3
  dir: T.Vector3
  speed: number
  damage: number
  age: number
}

type Tracer = { mesh: T.Mesh, live: boolean, from: T.Vector3, dir: T.Vector3, length: number, head: number }
type Spark = { mesh: T.Mesh, life: number, span: number, velocity: T.Vector3, size: number }
type Blast = { mesh: T.Mesh, ring: T.Mesh, life: number, size: number }
type Puff = { mesh: T.Mesh, life: number }

// ---------------------------------------------------------------------------

export function createFpsGame(
  scene: T.Scene,
  futureScene: T.Scene,
  camera: T.PerspectiveCamera,
  getPlayerPos: () => T.Vector3,
  onHudUpdate: (state: FpsHudState) => void
) {
  // Copy the station's triangles before anything of ours joins the scene.
  const world = stationCollision(scene, futureScene)
  const weapon = createFpsWeapon(scene, futureScene)
  const audio = createFpsAudio()
  const mats = fxMaterials()

  const fxRoot = new T.Group()
  fxRoot.name = 'fpsCombat'
  scene.add(fxRoot)

  // ---- Enemy pool ---------------------------------------------------------
  const enemies: Enemy[] = []
  function addEnemy(kind: EnemyKind) {
    const spec = ENEMIES[kind]
    const eye = new T.MeshBasicMaterial({ color: 0xff2a1a })
    const root = new T.Group(), tilt = new T.Group()
    root.add(tilt)
    const { skin } = kind === 'drone' ? buildDrone(mats, eye) : buildBot(mats, eye)
    tilt.add(skin)
    const rotors: T.Object3D[] = []
    if (kind === 'drone') {
      for (const [x, z] of ROTOR_HUBS) {
        const rotor = new T.Group()
        rotor.position.set(x, 0.066, z)
        piece(rotor, unitBox, mats.frame, 0, 0, 0, 0.21, 0.005, 0.022)
        piece(rotor, unitBox, mats.frame, 0, 0, 0, 0.022, 0.005, 0.21)
        piece(rotor, unitDisc, mats.rotor, 0, 0.002, 0, 0.108, 0.108, 1, -Math.PI / 2)
        tilt.add(rotor)
        rotors.push(rotor)
      }
    }
    const beam = piece(fxRoot, unitBox, mats.beam, 0, 0, 0, 1, 1, 1)
    const bar = new T.Group()
    piece(bar, unitPlane, mats.barBack, 0, 0, 0, 0.56, 0.07, 1)
    const fill = piece(bar, unitPlane, kind === 'bot' ? mats.barFillHeavy : mats.barFill, 0, 0, 0.002, 0.52, 0.04, 1)
    fxRoot.add(root, bar)
    enemies.push({
      kind, spec, root, tilt, skin, rotors, eye, beam, bar, fill,
      nav: new T.Vector3(), pos: new T.Vector3(), velocity: new T.Vector2(), waypoint: new T.Vector3(),
      yaw: 0, phase: Math.random() * 6.28, alive: false, hp: 0, spawn: 0, hitFlash: 0,
      engaged: false, sees: false, sightTimer: 0, unseen: 0, repath: 0,
      strafe: 1, strafeTimer: 0, cooldown: 0, charge: -1, burst: 0, burstTimer: 0, aim: new T.Vector3(),
    })
  }
  for (let i = 0; i < 7; i++) addEnemy('drone')
  for (let i = 0; i < 4; i++) addEnemy('bot')

  // Replace the procedural drones with the detailed model once it arrives.
  // Hitboxes, rotors and behaviour are unchanged.
  new GLTFLoader().loadAsync(import.meta.env.BASE_URL + 'models/combat_drone.glb').then(gltf => {
    const meshes: T.Mesh[] = []
    gltf.scene.updateMatrixWorld(true)
    gltf.scene.traverse(o => { if (o instanceof T.Mesh) meshes.push(o) })
    for (const enemy of enemies) {
      if (enemy.kind !== 'drone') continue
      const skin = new T.Group()
      for (const source of meshes) {
        // The file's blades are one static mesh; ours spin.
        if (/^blades/.test(source.name)) continue
        const mesh = source.clone()
        source.matrixWorld.decompose(mesh.position, mesh.quaternion, mesh.scale)
        mesh.frustumCulled = false
        if (source.name === 'optic_lens') mesh.material = enemy.eye
        else if (source.name === 'optic_ring') mesh.material = mats.running
        skin.add(mesh)
      }
      skin.visible = enemy.skin.visible
      enemy.tilt.remove(enemy.skin)
      enemy.tilt.add(skin)
      enemy.skin = skin
    }
  }).catch(error => console.warn('FPS drone model unavailable, keeping procedural drones', error))

  // ---- Effect pools -------------------------------------------------------
  const bolts: Bolt[] = []
  for (let i = 0; i < 28; i++) {
    const mesh = new T.Group()
    const core = piece(mesh, unitBall, mats.bolt, 0, 0, 0, 0.05, 0.05, 0.3)
    piece(mesh, unitBall, mats.halo, 0, 0, 0, 0.13, 0.13, 0.42)
    fxRoot.add(mesh)
    bolts.push({ mesh, core, live: false, pos: new T.Vector3(), dir: new T.Vector3(), speed: 0, damage: 0, age: 0 })
  }
  const tracers: Tracer[] = []
  for (let i = 0; i < 12; i++) {
    tracers.push({
      mesh: piece(fxRoot, unitBox, mats.tracer, 0, 0, 0, 1, 1, 1),
      live: false, from: new T.Vector3(), dir: new T.Vector3(), length: 0, head: 0,
    })
  }
  const sparks: Spark[] = []
  for (let i = 0; i < 72; i++) {
    sparks.push({ mesh: piece(fxRoot, unitBox, mats.spark, 0, 0, 0, 1, 1, 1), life: 0, span: 1, velocity: new T.Vector3(), size: 1 })
  }
  const blasts: Blast[] = []
  for (let i = 0; i < 5; i++) {
    blasts.push({
      mesh: piece(fxRoot, unitShard, mats.blast, 0, 0, 0, 1, 1, 1),
      ring: piece(fxRoot, unitRing, mats.shock, 0, 0, 0, 1, 1, 1),
      life: 0, size: 1,
    })
  }
  const puffs: Puff[] = []
  for (let i = 0; i < 10; i++) puffs.push({ mesh: piece(fxRoot, unitRing, mats.dust, 0, 0, 0, 1, 1, 1), life: 0 })
  // Bullet holes: a ring buffer of 40 decals.
  const decals: T.Group[] = []
  for (let i = 0; i < 40; i++) {
    const decal = new T.Group()
    piece(decal, unitDisc, mats.scorch, 0, 0, 0, 0.05, 0.05, 1)
    piece(decal, unitDisc, mats.hole, 0, 0, 0.0015, 0.017, 0.017, 1)
    fxRoot.add(decal)
    decals.push(decal)
  }
  let nextDecal = 0, nextTracer = 0, nextSpark = 0, nextBlast = 0, nextPuff = 0

  // Until the first real frame every pooled object stays visible but shrunk
  // to a point, so the loading screen's shader warm-up compiles them all.
  let warm = true
  fxRoot.scale.setScalar(1e-4)
  weapon.setVisible(true)
  weapon.sync(camera, false)

  // ---- State --------------------------------------------------------------
  const hud: FpsHudState = {
    active: true, weaponName: WEAPONS[0].name, weaponIndex: 0, ammo: WEAPONS[0].magSize,
    magSize: WEAPONS[0].magSize, reserve: WEAPONS[0].reserve, reloading: false,
    hp: MAX_HP, maxHp: MAX_HP, score: 0, kills: 0, wave: 0, enemiesAlive: 0,
    hitMarker: 0, headshot: false, damageFlash: 0, spread: WEAPONS[0].hipSpread,
    ads: false, gameOver: false, killFeed: '',
  }
  let combat = true
  let future = false
  let muted = false
  let weaponIndex: 0 | 1 = 0
  const ammo = [WEAPONS[0].magSize, WEAPONS[1].magSize]
  const reserve = [WEAPONS[0].reserve, WEAPONS[1].reserve]
  let firing = false, triggerFresh = false, aiming = false
  let fireTimer = 0, reloadTimer = -1
  let bloom = 0
  let lookDx = 0, lookDy = 0
  let kickPitch = 0, kickYaw = 0, recoilPitch = 0, recoilYaw = 0
  let hp = MAX_HP, sinceDamage = 99
  let score = 0, kills = 0, combo = 0, comboTimer = 0
  let wave = 0, toSpawn = 0, spawnTimer = 0, intermission = 2.2
  let feed = '', feedTimer = 0
  let hitMarker = 0, headshot = false, damageFlash = 0
  let gameOver = false
  // Enemies hold fire until the player has looked around or pulled the trigger.
  let ready = false
  let clock = 0

  const forward = new T.Vector3(), right = new T.Vector3(), up = new T.Vector3()
  const feet = new T.Vector3(), chest = new T.Vector3()
  const shot = new T.Vector3(), end = new T.Vector3(), muzzle = new T.Vector3()
  const v1 = new T.Vector3(), v2 = new T.Vector3(), v3 = new T.Vector3()
  const zAxis = new T.Vector3(0, 0, 1)
  const quat = new T.Quaternion()
  const hit: WorldHit = { point: new T.Vector3(), normal: new T.Vector3(), distance: 0, fixed: true }
  const probe: WorldHit = { point: new T.Vector3(), normal: new T.Vector3(), distance: 0, fixed: true }

  function announce(text: string, seconds = 2.6) {
    feed = text
    feedTimer = seconds
  }

  function raySphere(o: T.Vector3, d: T.Vector3, cx: number, cy: number, cz: number, radius: number) {
    const ox = o.x - cx, oy = o.y - cy, oz = o.z - cz
    const b = ox * d.x + oy * d.y + oz * d.z
    const c = ox * ox + oy * oy + oz * oz - radius * radius
    const disc = b * b - c
    if (disc < 0) return Infinity
    const t = -b - Math.sqrt(disc)
    return t > 0 ? t : Infinity
  }

  // A point in an enemy's frame, in world space.
  function enemyPoint(e: Enemy, local: number[], out: T.Vector3) {
    const sin = Math.sin(e.yaw), cos = Math.cos(e.yaw)
    return out.set(e.pos.x + local[0] * cos + local[2] * sin, e.pos.y + local[1], e.pos.z - local[0] * sin + local[2] * cos)
  }

  // ---- Effects ------------------------------------------------------------
  function emitSparks(at: T.Vector3, normal: T.Vector3, count: number, speed: number, hot: boolean) {
    for (let i = 0; i < count; i++) {
      const s = sparks[nextSpark]
      nextSpark = (nextSpark + 1) % sparks.length
      s.mesh.material = hot ? mats.sparkHot : mats.spark
      s.mesh.position.copy(at)
      s.velocity.set(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1)
        .normalize().multiplyScalar(0.75).add(normal).normalize()
        .multiplyScalar(speed * (0.35 + Math.random() * 0.9))
      s.span = s.life = 0.16 + Math.random() * 0.3
      s.size = 0.006 + Math.random() * 0.007
      s.mesh.visible = true
    }
  }

  function emitBlast(at: T.Vector3, size: number) {
    const b = blasts[nextBlast]
    nextBlast = (nextBlast + 1) % blasts.length
    b.mesh.position.copy(at)
    b.ring.position.copy(at)
    b.mesh.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3)
    b.life = 1
    b.size = size
    b.mesh.visible = b.ring.visible = true
  }

  function emitImpact(h: WorldHit) {
    emitSparks(h.point, h.normal, 5, 4.2, false)
    const puff = puffs[nextPuff]
    nextPuff = (nextPuff + 1) % puffs.length
    puff.mesh.position.copy(h.point).addScaledVector(h.normal, 0.012)
    puff.mesh.quaternion.setFromUnitVectors(zAxis, h.normal)
    puff.life = 1
    puff.mesh.visible = true
    // A moving train would carry its bullet holes away from the surface.
    if (!h.fixed) return
    const decal = decals[nextDecal]
    nextDecal = (nextDecal + 1) % decals.length
    decal.position.copy(h.point).addScaledVector(h.normal, 0.006)
    decal.quaternion.setFromUnitVectors(zAxis, h.normal)
    decal.rotateZ(Math.random() * 6.28)
    decal.scale.setScalar(0.8 + Math.random() * 0.5)
    decal.visible = true
  }

  function emitTracer(from: T.Vector3, to: T.Vector3) {
    const tr = tracers[nextTracer]
    nextTracer = (nextTracer + 1) % tracers.length
    tr.from.copy(from)
    tr.dir.subVectors(to, from)
    tr.length = tr.dir.length()
    if (tr.length < 0.5) return
    tr.dir.multiplyScalar(1 / tr.length)
    tr.head = 2.5
    tr.live = true
    tr.mesh.quaternion.setFromUnitVectors(zAxis, tr.dir)
  }

  function clearTransient() {
    for (const b of bolts) { b.live = false; b.mesh.visible = false }
    for (const tr of tracers) { tr.live = false; tr.mesh.visible = false }
    for (const s of sparks) { s.life = 0; s.mesh.visible = false }
    for (const b of blasts) { b.life = 0; b.mesh.visible = b.ring.visible = false }
    for (const p of puffs) { p.life = 0; p.mesh.visible = false }
    for (const d of decals) d.visible = false
  }

  function hideEnemy(e: Enemy) {
    e.alive = false
    e.root.visible = e.bar.visible = e.beam.visible = false
    e.charge = -1
  }

  // ---- Spawning and waves -------------------------------------------------
  function playerFloor() {
    return combatFloor(detectFloor(feet.y))
  }

  function findSpawn(floor: FloorId, out: T.Vector3) {
    const areas = SPAWN_AREAS[floor] ?? SPAWN_AREAS['1F']!
    let total = 0
    for (const a of areas) total += (a[1] - a[0]) * (a[3] - a[2])
    let bestScore = -Infinity
    for (let attempt = 0; attempt < 26; attempt++) {
      let pick = Math.random() * total
      let area = areas[0]
      for (const a of areas) {
        area = a
        pick -= (a[1] - a[0]) * (a[3] - a[2])
        if (pick <= 0) break
      }
      v1.set(lerp(area[0], area[1], Math.random()), FLOOR_Y[floor], lerp(area[2], area[3], Math.random()))
      constrainNav(v1)
      if (Math.abs(v1.y - FLOOR_Y[floor]) > 0.4) continue
      const same = Math.abs(feet.y - v1.y) < 2.4
      const distance = Math.hypot(v1.x - feet.x, v1.z - feet.z)
      // Arrive at a fair distance: never on top of the player.
      let rating = same ? (distance < 11 ? distance - 40 : -Math.abs(distance - 22) * 0.3) : 0
      for (const other of enemies) {
        if (other.alive && Math.hypot(other.nav.x - v1.x, other.nav.z - v1.z) < 2.2 && Math.abs(other.nav.y - v1.y) < 2) rating -= 12
      }
      rating += Math.random() * 2
      if (rating > bestScore) {
        bestScore = rating
        out.copy(v1)
      }
      if (rating > -3) break
    }
    return bestScore > -Infinity
  }

  function placeEnemy(e: Enemy, floor: FloorId) {
    if (!findSpawn(floor, v2)) return false
    e.nav.copy(v2)
    e.waypoint.copy(v2)
    e.pos.set(v2.x, v2.y + e.spec.hover, v2.z)
    e.velocity.set(0, 0)
    e.yaw = Math.atan2(feet.x - v2.x, feet.z - v2.z)
    e.spawn = 0
    e.engaged = e.sees = false
    e.sightTimer = Math.random() * 0.25
    e.unseen = 0
    e.repath = 0
    e.charge = -1
    e.burst = 0
    e.cooldown = lerp(e.spec.cooldown[0], e.spec.cooldown[1], Math.random()) * 0.8
    e.strafe = Math.random() < 0.5 ? -1 : 1
    e.strafeTimer = 1.5 + Math.random() * 2
    return true
  }

  function spawnEnemy() {
    const total = 5 + 2 * (wave - 1)
    const index = total - toSpawn
    const bots = Math.max(1, Math.floor(total * Math.min(0.5, 0.13 + 0.07 * wave)))
    // Spread the heavies through the wave rather than opening with them.
    const wantBot = Math.floor((index + 1) * bots / total) > Math.floor(index * bots / total)
    const free = enemies.find(e => !e.alive && e.kind === (wantBot ? 'bot' : 'drone')) ?? enemies.find(e => !e.alive)
    if (!free) return false
    // Most arrive on the player's level; the rest patrol the floors nearby.
    const here = playerFloor()
    let floor = here
    if (index % 3 === 2) {
      const at = COMBAT_FLOORS.indexOf(here)
      const options = COMBAT_FLOORS.filter((_, i) => i !== at && Math.abs(i - at) <= 1)
      floor = options[Math.floor(Math.random() * options.length)] ?? here
    }
    if (!placeEnemy(free, floor)) return false
    free.alive = true
    free.hp = free.spec.hp
    free.hitFlash = 0
    free.root.visible = true
    free.root.scale.setScalar(0.001)
    return true
  }

  function startWave() {
    wave++
    toSpawn = 5 + 2 * (wave - 1)
    spawnTimer = 0
    announce(`WAVE ${wave} 시작!`, 3)
    audio.waveStart()
  }

  function resetCombat() {
    for (const e of enemies) hideEnemy(e)
    clearTransient()
    for (let i = 0; i < 2; i++) {
      ammo[i] = WEAPONS[i].magSize
      reserve[i] = WEAPONS[i].reserve
    }
    reloadTimer = -1
    weapon.cancelReload()
    weapon.setEmpty(false)
    fireTimer = 0
    bloom = 0
    kickPitch = kickYaw = recoilPitch = recoilYaw = 0
    hp = MAX_HP
    sinceDamage = 99
    score = kills = combo = 0
    comboTimer = 0
    wave = 0
    toSpawn = 0
    intermission = 2.2
    hitMarker = damageFlash = 0
    headshot = false
    gameOver = false
    feed = ''
    feedTimer = 0
  }

  // ---- Damage -------------------------------------------------------------
  function killEnemy(e: Enemy, critical: boolean) {
    kills++
    combo = comboTimer > 0 ? combo + 1 : 1
    comboTimer = 4
    const base = Math.round(e.spec.score * (critical ? 1.5 : 1))
    const bonus = Math.min(200, 25 * (combo - 1))
    score += base + bonus
    const label = critical ? '크리티컬 명중' : `${e.spec.label} 격파`
    announce(combo > 1 ? `${label} +${base + bonus} · 콤보 x${combo}` : `${label} +${base}`)
    emitBlast(e.pos, e.kind === 'bot' ? 1.5 : 1)
    emitSparks(e.pos, v3.set(0, 0.6, 0), e.kind === 'bot' ? 26 : 18, 7, true)
    v3.subVectors(e.pos, camera.position)
    const distance = v3.length()
    audio.explosion(distance > 0.01 ? v3.dot(right) / distance : 0, distance)
    hideEnemy(e)
  }

  function damageEnemy(e: Enemy, amount: number, critical: boolean) {
    e.hp -= amount
    e.hitFlash = 1
    e.engaged = true
    e.unseen = 0
    hitMarker = 1
    headshot = critical
    if (critical) audio.headshot()
    else audio.hitmarker()
    if (e.hp <= 0) killEnemy(e, critical)
  }

  function damagePlayer(amount: number) {
    if (gameOver) return
    hp = Math.max(0, hp - amount)
    sinceDamage = 0
    damageFlash = 1
    audio.playerHit()
    if (hp > 0) return
    gameOver = true
    firing = false
    reloadTimer = -1
    weapon.cancelReload()
    announce('작전 실패 — B 키로 재시작', 999)
    audio.gameOver()
    for (const b of bolts) { b.live = false; b.mesh.visible = false }
  }

  // ---- Shooting -----------------------------------------------------------
  function startReload() {
    const spec = WEAPONS[weaponIndex]
    if (reloadTimer >= 0 || gameOver || !combat || weapon.swapping) return
    if (ammo[weaponIndex] >= spec.magSize || reserve[weaponIndex] <= 0) return
    reloadTimer = RELOAD_SECONDS[spec.kind]
    weapon.startReload(ammo[weaponIndex] === 0)
    audio.reload(spec.kind)
  }

  function finishReload() {
    const spec = WEAPONS[weaponIndex]
    const moved = Math.min(spec.magSize - ammo[weaponIndex], reserve[weaponIndex])
    ammo[weaponIndex] += moved
    reserve[weaponIndex] -= moved
    reloadTimer = -1
    weapon.setEmpty(false)
  }

  function fireShot(spread: number) {
    const spec = WEAPONS[weaponIndex]
    ammo[weaponIndex]--
    // A uniform disc inside the crosshair's cone.
    const radius = Math.sqrt(Math.random()) * spread * SPREAD_TO_RADIANS
    const angle = Math.random() * 6.2832
    shot.copy(forward)
      .addScaledVector(right, Math.cos(angle) * radius)
      .addScaledVector(up, Math.sin(angle) * radius)
      .normalize()
    const origin = camera.position
    let limit = SHOT_RANGE
    const struckWorld = world.raycast(origin, shot, limit, hit)
    if (struckWorld) limit = hit.distance

    let target: Enemy | undefined
    let critical = false
    for (const e of enemies) {
      if (!e.alive) continue
      let nearest = Infinity
      for (const s of e.spec.body) {
        enemyPoint(e, s, v1)
        nearest = Math.min(nearest, raySphere(origin, shot, v1.x, v1.y, v1.z, s[3]))
      }
      enemyPoint(e, e.spec.core, v1)
      const core = raySphere(origin, shot, v1.x, v1.y, v1.z, e.spec.core[3])
      // The optic is only exposed from the front.
      const exposed = core < Infinity && core <= nearest + 0.06
      const distance = Math.min(nearest, core)
      if (distance >= limit) continue
      limit = distance
      target = e
      critical = exposed
    }

    end.copy(origin).addScaledVector(shot, Math.min(limit, 90))
    weapon.getMuzzleWorld(muzzle)
    emitTracer(muzzle, end)
    if (target) {
      v2.copy(shot).negate()
      emitSparks(end, v2, critical ? 9 : 5, 5, true)
      damageEnemy(target, spec.damage * (critical ? spec.critical : 1), critical)
    } else if (struckWorld) {
      emitImpact(hit)
    }

    weapon.fire()
    audio.shot(spec.kind)
    const steadied = aiming ? 0.68 : 1
    kickPitch = Math.min(0.1, kickPitch + spec.kickPitch * steadied * (0.85 + Math.random() * 0.3))
    kickYaw = clamp(kickYaw + (Math.random() * 2 - 1) * spec.kickYaw * steadied, -0.03, 0.03)
    bloom = Math.min(26, bloom + spec.bloom)
    if (ammo[weaponIndex] === 0) weapon.setEmpty(true)
    ready = true
  }

  // ---- Enemy behaviour ----------------------------------------------------
  function pickWaypoint(e: Enemy) {
    for (let attempt = 0; attempt < 4; attempt++) {
      const angle = Math.random() * 6.2832, reach = 4 + Math.random() * 9
      v1.set(e.nav.x + Math.sin(angle) * reach, e.nav.y, e.nav.z + Math.cos(angle) * reach)
      constrainNav(v1)
      if (Math.abs(v1.y - e.nav.y) > 0.6) continue
      v2.set(v1.x - e.nav.x, 0, v1.z - e.nav.z)
      const distance = v2.length()
      if (distance < 2) continue
      v2.multiplyScalar(1 / distance)
      if (world.raycast(e.pos, v2, distance, probe)) continue
      e.waypoint.copy(v1)
      return
    }
    e.waypoint.copy(e.nav)
  }

  function fireBolt(e: Enemy, volley: number) {
    const bolt = bolts.find(b => !b.live)
    if (!bolt) return
    enemyPoint(e, e.spec.muzzles[volley % e.spec.muzzles.length], bolt.pos)
    // Aim where the player stood when the charge began to resolve: no lead,
    // so sidestepping or breaking line of sight always beats it.
    bolt.dir.copy(e.aim).sub(bolt.pos)
    const distance = bolt.dir.length()
    bolt.dir.multiplyScalar(1 / Math.max(0.001, distance))
    bolt.dir.x += (Math.random() * 2 - 1) * 0.018
    bolt.dir.y += (Math.random() * 2 - 1) * 0.012
    bolt.dir.z += (Math.random() * 2 - 1) * 0.018
    bolt.dir.normalize()
    bolt.speed = e.spec.boltSpeed + Math.min(3, 0.4 * (wave - 1))
    bolt.damage = e.spec.damage
    bolt.age = 0
    bolt.live = true
    bolt.core.material = e.kind === 'bot' ? mats.boltHeavy : mats.bolt
    bolt.mesh.scale.setScalar(e.kind === 'bot' ? 1.25 : 1)
    bolt.mesh.position.copy(bolt.pos)
    bolt.mesh.quaternion.setFromUnitVectors(zAxis, bolt.dir)
    bolt.mesh.visible = true
    v3.subVectors(e.pos, camera.position)
    audio.enemyShot(v3.dot(right) / Math.max(0.01, v3.length()), v3.length(), e.kind === 'bot')
  }

  function updateEnemy(e: Enemy, dt: number, t: number, charging: number) {
    const { spec } = e
    e.spawn = Math.min(1, e.spawn + dt / 0.7)
    e.hitFlash = Math.max(0, e.hitFlash - dt / 0.12)

    v1.subVectors(chest, e.pos)
    const distance = v1.length()
    const level = Math.abs(feet.y - e.nav.y) < 3

    // Line of sight, a few times a second.
    e.sightTimer -= dt
    if (e.sightTimer <= 0) {
      e.sightTimer = 0.22 + Math.random() * 0.1
      e.sees = false
      if (level && distance < 34 && distance > 0.01) {
        v2.copy(v1).multiplyScalar(1 / distance)
        enemyPoint(e, spec.core, v3)
        e.sees = !world.raycast(v3, v2, Math.max(0.1, distance - 0.4), probe)
      }
    }
    if (e.sees) {
      e.engaged = true
      e.unseen = 0
    } else {
      e.unseen += dt
      if (e.unseen > 5) e.engaged = false
      // Hunters that lose the player for long redeploy to the player's level.
      if (e.unseen > 24 && e.charge < 0 && placeEnemy(e, playerFloor())) {
        e.root.scale.setScalar(0.001)
        return charging
      }
    }

    // Steering.
    let wantX = 0, wantZ = 0, pace = spec.speed
    if (e.engaged && level && !gameOver) {
      const flatX = v1.x / Math.max(0.01, Math.hypot(v1.x, v1.z)), flatZ = v1.z / Math.max(0.01, Math.hypot(v1.x, v1.z))
      const flat = Math.hypot(v1.x, v1.z)
      const advance = !e.sees ? 1 : flat > 14 ? 1 : flat < 6.5 ? -0.9 : 0
      e.strafeTimer -= dt
      if (e.strafeTimer <= 0) {
        e.strafeTimer = 1.6 + Math.random() * 2.6
        e.strafe = -e.strafe
      }
      const side = e.sees ? e.strafe * (e.charge >= 0 ? 0.25 : 0.8) : 0
      wantX = flatX * advance + flatZ * side
      wantZ = flatZ * advance - flatX * side
    } else {
      pace *= 0.5
      e.repath -= dt
      const dx = e.waypoint.x - e.nav.x, dz = e.waypoint.z - e.nav.z
      const remaining = Math.hypot(dx, dz)
      if (remaining < 0.5 || e.repath <= 0) {
        e.repath = 3.5 + Math.random() * 4
        pickWaypoint(e)
      } else {
        wantX = dx / remaining
        wantZ = dz / remaining
      }
    }
    // Keep the squad from stacking into one target.
    for (const other of enemies) {
      if (other === e || !other.alive) continue
      const dx = e.nav.x - other.nav.x, dz = e.nav.z - other.nav.z
      const gap = Math.hypot(dx, dz)
      if (gap < 1.7 && gap > 0.001 && Math.abs(e.nav.y - other.nav.y) < 2) {
        wantX += dx / gap * (1.7 - gap)
        wantZ += dz / gap * (1.7 - gap)
      }
    }
    const want = Math.hypot(wantX, wantZ)
    if (want > 1) { wantX /= want; wantZ /= want }
    const settle = 1 - Math.exp(-dt * 3.2)
    e.velocity.x += (wantX * pace - e.velocity.x) * settle
    e.velocity.y += (wantZ * pace - e.velocity.y) * settle
    const beforeX = e.nav.x, beforeZ = e.nav.z
    if (e.spawn > 0.5 && e.velocity.lengthSq() > 1e-5) moveNav(e.nav, e.velocity.x * dt, e.velocity.y * dt)
    // Bounce off walls instead of grinding along them.
    if (dt > 0) {
      const movedX = (e.nav.x - beforeX) / dt, movedZ = (e.nav.z - beforeZ) / dt
      if (Math.hypot(movedX - e.velocity.x, movedZ - e.velocity.y) > pace * 0.6) {
        e.strafe = -e.strafe
        e.repath = 0
      }
      e.velocity.set(lerp(e.velocity.x, movedX, 0.5), lerp(e.velocity.y, movedZ, 0.5))
    }

    e.phase += dt * (e.kind === 'drone' ? 2.3 : 1.5)
    e.pos.set(e.nav.x, damp(e.pos.y, e.nav.y + spec.hover + Math.sin(e.phase) * spec.bob, 6, dt), e.nav.z)

    // Face the player in a fight, the direction of travel on patrol.
    const facing = e.engaged && level
      ? Math.atan2(v1.x, v1.z)
      : e.velocity.lengthSq() > 0.04 ? Math.atan2(e.velocity.x, e.velocity.y) : e.yaw
    const turn = Math.atan2(Math.sin(facing - e.yaw), Math.cos(facing - e.yaw))
    e.yaw += turn * (1 - Math.exp(-dt * (e.kind === 'drone' ? 7 : 4.5)))

    // Telegraphed attack: charge with a visible aiming beam, then fire.
    const canShoot = ready && !gameOver && e.spawn >= 1 && Math.abs(turn) < 0.5
    if (e.charge < 0 && e.burst === 0) {
      if (e.sees) e.cooldown -= dt
      if (e.cooldown <= 0 && e.sees && canShoot && charging < 3) {
        e.charge = 0
        e.aim.copy(chest)
      }
    } else if (e.charge >= 0) {
      charging++
      e.charge += dt / spec.charge
      // Track during the first part of the charge, then commit.
      if (e.charge < 0.62 && e.sees) e.aim.lerp(chest, 1 - Math.exp(-dt * 9))
      if (e.charge >= 1) {
        e.charge = -1
        if (e.sees || e.unseen < 0.5) {
          e.burst = spec.burst
          e.burstTimer = 0
        }
        const rush = Math.max(0.62, 1 - 0.055 * (wave - 1))
        e.cooldown = lerp(spec.cooldown[0], spec.cooldown[1], Math.random()) * rush
      }
    }
    if (e.burst > 0) {
      e.burstTimer -= dt
      if (e.burstTimer <= 0) {
        fireBolt(e, e.burst)
        e.burst--
        e.burstTimer = 0.17
      }
    }

    // Presentation.
    const grow = smoothstep(e.spawn, 0, 1)
    e.root.position.copy(e.pos)
    e.root.rotation.y = e.yaw
    e.root.scale.setScalar(Math.max(0.001, grow * (1 + 0.18 * Math.sin(grow * Math.PI))))
    const sin = Math.sin(e.yaw), cos = Math.cos(e.yaw)
    const ahead = e.velocity.x * sin + e.velocity.y * cos
    const across = e.velocity.x * cos - e.velocity.y * sin
    const lean = e.kind === 'drone' ? 0.085 : 0.03
    e.tilt.rotation.x = damp(e.tilt.rotation.x, ahead * lean + e.hitFlash * 0.12, 8, dt)
    e.tilt.rotation.z = damp(e.tilt.rotation.z, -across * lean, 8, dt)
    for (let i = 0; i < e.rotors.length; i++) e.rotors[i].rotation.y = t * (i % 2 ? -41 : 41) + i
    const charge = Math.max(0, e.charge)
    const pulse = 0.82 + 0.18 * Math.sin(t * 5 + e.phase)
    const glow = (1.6 + charge * 5.5 + (e.burst > 0 ? 3 : 0)) * (e.charge >= 0 ? 0.75 + 0.25 * Math.sin(t * 46) : pulse)
    if (e.hitFlash > 0) e.eye.color.setRGB(4 + glow, 4, 4)
    else e.eye.color.setRGB(glow, glow * 0.13, glow * 0.07)

    if (e.charge >= 0) {
      enemyPoint(e, spec.muzzles[0], v2)
      v3.subVectors(e.aim, v2)
      const length = v3.length()
      e.beam.position.copy(v2).addScaledVector(v3, 0.5)
      e.beam.quaternion.setFromUnitVectors(zAxis, v3.multiplyScalar(1 / Math.max(0.001, length)))
      const width = 0.004 + 0.016 * charge * charge
      e.beam.scale.set(width, width, length)
      e.beam.visible = true
    } else e.beam.visible = false

    const hurt = e.hp < spec.hp
    e.bar.visible = hurt
    if (hurt) {
      const ratio = clamp(e.hp / spec.hp, 0, 1)
      e.bar.position.set(e.pos.x, e.pos.y + spec.barHeight, e.pos.z)
      e.bar.quaternion.copy(camera.quaternion)
      e.fill.scale.x = 0.52 * ratio
      e.fill.position.x = -0.26 * (1 - ratio)
    }
    return charging
  }

  function updateBolts(dt: number) {
    const top = camera.position.y + 0.12, bottom = feet.y + 0.12
    for (const b of bolts) {
      if (!b.live) continue
      b.age += dt
      const step = b.speed * dt
      let spent = b.age > 6
      if (!spent && step > 0 && world.raycast(b.pos, b.dir, step, probe)) {
        emitSparks(probe.point, probe.normal, 4, 3, true)
        spent = true
      }
      if (!spent && !gameOver) {
        // Sweep the step against the player's standing capsule.
        for (let i = 1; i <= 3 && !spent; i++) {
          v1.copy(b.pos).addScaledVector(b.dir, step * i / 3)
          const dy = v1.y - clamp(v1.y, bottom, top)
          if (Math.hypot(v1.x - feet.x, v1.z - feet.z, dy) < 0.36) {
            damagePlayer(b.damage)
            spent = true
          }
        }
      }
      if (spent) {
        b.live = false
        b.mesh.visible = false
        continue
      }
      b.pos.addScaledVector(b.dir, step)
      b.mesh.position.copy(b.pos)
    }
  }

  function updateEffects(dt: number) {
    for (const tr of tracers) {
      if (!tr.live) continue
      tr.head += 240 * dt
      const tail = Math.max(0, tr.head - 9), head = Math.min(tr.length, tr.head)
      if (tail >= tr.length) {
        tr.live = false
        tr.mesh.visible = false
        continue
      }
      tr.mesh.position.copy(tr.from).addScaledVector(tr.dir, (tail + head) / 2)
      tr.mesh.scale.set(0.011, 0.011, Math.max(0.05, head - tail))
      tr.mesh.visible = true
    }
    for (const s of sparks) {
      if (s.life <= 0) continue
      s.life -= dt
      if (s.life <= 0) { s.mesh.visible = false; continue }
      s.velocity.y -= 9.8 * dt
      s.mesh.position.addScaledVector(s.velocity, dt)
      const speed = s.velocity.length()
      if (speed > 0.01) s.mesh.quaternion.setFromUnitVectors(zAxis, v1.copy(s.velocity).multiplyScalar(1 / speed))
      const fade = s.life / s.span
      s.mesh.scale.set(s.size * fade, s.size * fade, s.size * (1 + speed * 1.6))
    }
    for (const b of blasts) {
      if (b.life <= 0) continue
      b.life -= dt / 0.34
      if (b.life <= 0) { b.mesh.visible = b.ring.visible = false; continue }
      const u = 1 - b.life
      b.mesh.scale.setScalar(b.size * (0.15 + 0.75 * Math.sin(Math.min(1, u * 1.6) * Math.PI / 2)) * (0.3 + 0.7 * b.life))
      b.ring.quaternion.copy(camera.quaternion)
      b.ring.scale.setScalar(b.size * (0.2 + 1.5 * u))
      b.ring.visible = b.life > 0.25
    }
    for (const p of puffs) {
      if (p.life <= 0) continue
      p.life -= dt / 0.2
      if (p.life <= 0) { p.mesh.visible = false; continue }
      p.mesh.scale.setScalar(0.03 + 0.11 * (1 - p.life))
    }
  }

  function emitHud(active: boolean) {
    const spec = WEAPONS[weaponIndex]
    hud.active = active
    hud.weaponName = spec.name
    hud.weaponIndex = weaponIndex
    hud.ammo = ammo[weaponIndex]
    hud.magSize = spec.magSize
    hud.reserve = reserve[weaponIndex]
    hud.reloading = reloadTimer >= 0
    hud.hp = Math.ceil(hp)
    hud.maxHp = MAX_HP
    hud.score = score
    hud.kills = kills
    hud.wave = wave
    hud.enemiesAlive = enemies.reduce((n, e) => n + (e.alive ? 1 : 0), 0) + toSpawn
    hud.hitMarker = hitMarker
    hud.headshot = headshot && hitMarker > 0
    hud.damageFlash = damageFlash
    hud.ads = weapon.adsAmount > 0.5
    hud.gameOver = gameOver
    hud.killFeed = feed
    onHudUpdate(hud)
  }

  function finishWarmup() {
    warm = false
    fxRoot.scale.setScalar(1)
    for (const e of enemies) hideEnemy(e)
    clearTransient()
  }

  // ---- Frame --------------------------------------------------------------
  /**
   * @param motion walk weight returned by `walker.update`
   * @param isFps first-person view; combat pauses and hides in TPS / stream
   * @param isFuture drawing the 2126 scene (`transit.age.value >= 0.5`)
   */
  function update(dt: number, t: number, motion: number, isFps: boolean, isFuture: boolean) {
    if (warm) {
      if (dt <= 0) {
        // Still behind the loading screen: keep everything compiled-in.
        weapon.sync(camera, isFuture)
        weapon.update(0, t, 0, false, 0, 0, 0)
        emitHud(combat && isFps)
        return
      }
      finishWarmup()
    }
    clock += dt
    if (isFuture !== future) {
      // The two eras are separate scenes with different surfaces.
      future = isFuture
      clearTransient()
    }
    const owner = isFuture ? futureScene : scene
    if (fxRoot.parent !== owner) owner.add(fxRoot)
    world.setEra(isFuture)

    const playing = combat && isFps
    fxRoot.visible = playing
    weapon.setVisible(playing)
    weapon.sync(camera, isFuture)

    forward.set(0, 0, -1).applyQuaternion(camera.quaternion)
    right.set(1, 0, 0).applyQuaternion(camera.quaternion)
    up.set(0, 1, 0).applyQuaternion(camera.quaternion)
    feet.copy(getPlayerPos())
    // Accept either the walker's foot position or an eye position.
    if (camera.position.y - feet.y < 0.55) feet.y -= 1.5
    chest.set(feet.x, lerp(feet.y, camera.position.y, 0.78), feet.z)

    // Recoil always settles, even while paused.
    kickPitch = damp(kickPitch, 0, 6.5, dt)
    kickYaw = damp(kickYaw, 0, 6.5, dt)
    recoilPitch = damp(recoilPitch, kickPitch, 38, dt)
    recoilYaw = damp(recoilYaw, kickYaw, 38, dt)
    hitMarker = Math.max(0, hitMarker - dt / 0.24)
    damageFlash = Math.max(0, damageFlash - dt / 0.7)
    if (feedTimer > 0 && (feedTimer -= dt) <= 0) feed = ''

    if (!playing) {
      lookDx = lookDy = 0
      firing = false
      emitHud(false)
      return
    }

    const spec = WEAPONS[weaponIndex]
    // Raise the muzzle instead of pushing it through a wall.
    const blocked = world.raycast(camera.position, forward, 0.78, probe) ? 1 - smoothstep(probe.distance, 0.32, 0.74) : 0
    const canAim = aiming && !gameOver && reloadTimer < 0
    weapon.update(dt, t, motion, canAim, lookDx, lookDy, blocked)
    lookDx = lookDy = 0

    bloom = damp(bloom, 0, 7, dt)
    const ads = weapon.adsAmount
    const spread = (spec.hipSpread + clamp(motion, 0, 1.4) * 9 + bloom) * lerp(1, 0.16, ads)
    hud.spread = spread

    if (reloadTimer >= 0 && (reloadTimer -= dt) <= 0) finishReload()
    fireTimer -= dt
    const canFire = !gameOver && reloadTimer < 0 && !weapon.swapping && blocked < 0.85
    if (firing && canFire) {
      if (ammo[weaponIndex] > 0) {
        if (spec.automatic || triggerFresh) {
          let rounds = 0
          while (fireTimer <= 0 && ammo[weaponIndex] > 0 && rounds < 3) {
            fireShot(spread)
            fireTimer = Math.max(fireTimer, -spec.interval) + spec.interval
            rounds++
            if (!spec.automatic) break
          }
        }
      } else if (triggerFresh) {
        audio.empty()
        startReload()
      }
      triggerFresh = false
    }
    if (fireTimer < -spec.interval) fireTimer = -spec.interval
    // Reload automatically once the trigger is released on an empty magazine.
    if (!firing && ammo[weaponIndex] === 0 && reserve[weaponIndex] > 0 && reloadTimer < 0 && canFire && fireTimer <= -0.25) startReload()

    if (!gameOver) {
      sinceDamage += dt
      if (sinceDamage > REGEN_DELAY && hp < MAX_HP) hp = Math.min(MAX_HP, hp + REGEN_RATE * dt)
      if (comboTimer > 0) comboTimer -= dt

      // Waves.
      const alive = enemies.reduce((n, e) => n + (e.alive ? 1 : 0), 0)
      if (wave === 0 || (toSpawn === 0 && alive === 0)) {
        if (wave > 0 && intermission <= 0) {
          const bonus = 250 * wave
          score += bonus
          for (let i = 0; i < 2; i++) reserve[i] = WEAPONS[i].reserve
          announce(`WAVE ${wave} 클리어 +${bonus}`, 3)
          intermission = 4.5
        }
        intermission -= dt
        if (intermission <= 0) startWave()
      } else if (toSpawn > 0) {
        spawnTimer -= dt
        if (spawnTimer <= 0 && alive < Math.min(8, 4 + wave)) {
          if (spawnEnemy()) toSpawn--
          spawnTimer = 0.75
        }
      }
    }

    let charging = 0
    for (const e of enemies) if (e.alive) charging = updateEnemy(e, dt, t, charging)
    updateBolts(dt)
    updateEffects(dt)
    emitHud(true)
  }

  return {
    update,
    /** Left mouse button. */
    setFiring(down: boolean) {
      if (down && !firing) triggerFresh = true
      firing = down
      if (down) {
        ready = true
        audio.resume()
      }
    },
    /** Right mouse button: aim down sights. */
    setAds(down: boolean) { aiming = down },
    reload() { startReload() },
    /** Select a weapon, or swap to the other one when called with no index. */
    switchWeapon(index?: 0 | 1) {
      const next = index ?? (weaponIndex === 0 ? 1 : 0)
      if (next === weaponIndex || gameOver) return
      reloadTimer = -1
      weaponIndex = next
      fireTimer = 0.42
      weapon.setWeapon(WEAPONS[next].kind)
      weapon.setEmpty(ammo[next] === 0)
      audio.swap()
    },
    /** Holster or draw the weapon. After a defeat this restarts instead. */
    toggleCombat() {
      if (gameOver) {
        resetCombat()
        combat = true
        return
      }
      combat = !combat
      if (!combat) {
        firing = false
        reloadTimer = -1
        weapon.cancelReload()
        for (const b of bolts) { b.live = false; b.mesh.visible = false }
      }
    },
    restartCombat() {
      resetCombat()
      combat = true
    },
    setMuted(value: boolean) {
      muted = value
      audio.setMuted(value)
    },
    /** Raw mouse movement, for the weapon's inertia sway. */
    addLookDelta(dx: number, dy: number) {
      lookDx += dx
      lookDy += dy
      if (clock > 0.5 && (dx || dy)) ready = true
    },
    /** Radians to add to the camera: `pitch` to rotation.x, `yaw` to rotation.y. */
    getRecoilOffset() {
      return { pitch: recoilPitch, yaw: recoilYaw }
    },
    /** Multiply the camera's base FOV by this for the ADS zoom. */
    getFovMultiplier() {
      return lerp(1, WEAPONS[weaponIndex].zoom, weapon.adsAmount)
    },
    get muted() { return muted },
    /** True when shots are resolved against the station's real triangles. */
    get exactCollision() { return world.exact },
  }
}
