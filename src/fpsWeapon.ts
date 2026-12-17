import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

// Procedural first-person viewmodels. Everything is built from three shared
// primitive geometries and a handful of standard materials, so both weapons
// compile on WebGPU without custom shaders and add no textures.
//
// Local axes follow the camera: -Z is forward, +X is right, +Y is up. The
// root is not a child of the camera. Each frame it is copied from the camera's
// position and quaternion and parented to whichever scene is being drawn, so
// it is lit like the rest of that scene.
//
// The procedural models appear immediately. Higher-detail GLB models from
// public/models/ replace them once loaded, keeping the same rig, hands,
// muzzle flash and animation.

export type WeaponKind = 'rifle' | 'pistol'

export const RELOAD_SECONDS: Record<WeaponKind, number> = { rifle: 1.5, pistol: 1.1 }

const { clamp, damp, lerp, smoothstep } = T.MathUtils

const boxGeo = new T.BoxGeometry(1, 1, 1)
const tubeGeo = new T.CylinderGeometry(1, 1, 1, 14)
const hexGeo = new T.CylinderGeometry(1, 1, 1, 6)
const coneGeo = new T.ConeGeometry(1, 1, 8, 1, true)
const discGeo = new T.CircleGeometry(1, 16)
const ringGeo = new T.RingGeometry(0.8, 1, 28)
const planeGeo = new T.PlaneGeometry(1, 1)

type Pose = { pos: T.Vector3, rot: T.Euler }
type Model = {
  kind: WeaponKind
  group: T.Group
  hip: Pose
  ads: Pose
  // The part that reciprocates: the charging handle and bolt, or the slide.
  action: T.Object3D
  actionTravel: number
  mag: T.Object3D
  magRest: T.Vector3
  // Resting pitch of the magazine, following the rake of the grip.
  magRot: number
  supportHand?: T.Object3D
  supportRest?: T.Vector3
  flash: T.Group
  recoilBack: number
  recoilPitch: number
}

function materials() {
  const metal = (color: number, roughness: number, metalness: number) =>
    new T.MeshStandardMaterial({ color, roughness, metalness })
  const glow = (color: number, gain = 1) => {
    const m = new T.MeshBasicMaterial({ color })
    m.color.multiplyScalar(gain)
    return m
  }
  const flash = new T.MeshBasicMaterial({
    color: 0xffc27a, transparent: true, opacity: 0.9, blending: T.AdditiveBlending,
    depthWrite: false, side: T.DoubleSide,
  })
  flash.color.multiplyScalar(2.6)
  const core = new T.MeshBasicMaterial({
    color: 0xfff3d6, transparent: true, opacity: 0.95, blending: T.AdditiveBlending,
    depthWrite: false, side: T.DoubleSide,
  })
  core.color.multiplyScalar(3.4)
  return {
    gunmetal: metal(0x2a2d31, 0.44, 0.82),
    receiver: metal(0x1d1f22, 0.52, 0.7),
    barrel: metal(0x141517, 0.33, 0.92),
    steel: metal(0x6a7078, 0.27, 0.95),
    brushed: metal(0x9aa1a9, 0.22, 1),
    polymer: metal(0x131416, 0.84, 0.04),
    grip: metal(0x1b1c1e, 0.95, 0),
    recess: metal(0x060607, 0.9, 0.2),
    glove: metal(0x17191c, 0.9, 0),
    sleeve: metal(0x2b3138, 0.94, 0),
    lens: new T.MeshStandardMaterial({
      color: 0x7fd0bd, roughness: 0.04, metalness: 0.2, transparent: true, opacity: 0.13,
      depthWrite: false, side: T.DoubleSide,
    }),
    reticleRing: glow(0x3dff7a, 1.9),
    reticleDot: glow(0xff2a1c, 2.4),
    tritium: glow(0x7dff5c, 1.8),
    flash,
    core,
  }
}

type Mats = ReturnType<typeof materials>

function part(
  parent: T.Object3D, geo: T.BufferGeometry, mat: T.Material,
  x: number, y: number, z: number, sx: number, sy: number, sz: number,
  rx = 0, ry = 0, rz = 0
) {
  const mesh = new T.Mesh(geo, mat)
  mesh.position.set(x, y, z)
  mesh.scale.set(sx, sy, sz)
  mesh.rotation.set(rx, ry, rz)
  mesh.frustumCulled = false
  parent.add(mesh)
  return mesh
}

const block = (parent: T.Object3D, mat: T.Material, x: number, y: number, z: number,
               w: number, h: number, d: number, rx = 0, ry = 0, rz = 0) =>
  part(parent, boxGeo, mat, x, y, z, w, h, d, rx, ry, rz)

// A cylinder lying along Z, from z0 (rear) to z1 (front).
const tube = (parent: T.Object3D, mat: T.Material, x: number, y: number, z0: number, z1: number,
              radius: number, geo: T.BufferGeometry = tubeGeo) =>
  part(parent, geo, mat, x, y, (z0 + z1) / 2, radius, Math.abs(z1 - z0), radius, Math.PI / 2)

function muzzleFlash(parent: T.Object3D, mats: Mats, x: number, y: number, z: number, size: number) {
  const flash = new T.Group()
  flash.position.set(x, y, z)
  flash.scale.setScalar(size)
  // The cone's apex sits at the crown and opens forward.
  part(flash, coneGeo, mats.flash, 0, 0, -0.075, 0.034, 0.15, 0.034, Math.PI / 2)
  part(flash, coneGeo, mats.core, 0, 0, -0.04, 0.016, 0.08, 0.016, Math.PI / 2)
  // Gas venting sideways through the flash hider's slots.
  for (let i = 0; i < 4; i++) {
    const petal = new T.Group()
    petal.rotation.z = i * Math.PI / 2 + Math.PI / 4
    part(petal, planeGeo, mats.flash, 0.042, 0, -0.012, 0.085, 0.03, 1, 0, 0, 0)
    part(petal, planeGeo, mats.flash, 0.042, 0, -0.012, 0.085, 0.03, 1, Math.PI / 2, 0, 0)
    flash.add(petal)
  }
  part(flash, discGeo, mats.core, 0, 0, -0.004, 0.03, 0.03, 1)
  flash.visible = false
  flash.traverse(o => { o.frustumCulled = false })
  parent.add(flash)
  return flash
}

function hand(parent: T.Object3D, mats: Mats, x: number, y: number, z: number, side: number) {
  const g = new T.Group()
  g.position.set(x, y, z)
  // Palm, knuckles, thumb, and a forearm leaving the frame down and back.
  block(g, mats.glove, 0, 0, 0, 0.05, 0.062, 0.058)
  block(g, mats.glove, -0.004 * side, 0.004, -0.03, 0.054, 0.05, 0.022)
  block(g, mats.glove, -0.029 * side, 0.022, -0.006, 0.016, 0.02, 0.05, 0, 0, 0.3 * side)
  block(g, mats.receiver, 0.002 * side, 0.012, -0.036, 0.046, 0.012, 0.012)
  const arm = new T.Group()
  arm.position.set(0.012 * side, -0.02, 0.03)
  arm.rotation.set(0.62, -0.5 * side, 0)
  part(arm, tubeGeo, mats.sleeve, 0, 0, 0.16, 0.034, 0.32, 0.04, Math.PI / 2)
  part(arm, tubeGeo, mats.glove, 0, 0, 0.012, 0.031, 0.05, 0.036, Math.PI / 2)
  g.add(arm)
  parent.add(g)
  return g
}

// K2C1-style tactical carbine. Origin on the bore axis at the rear of the upper.
function buildRifle(mats: Mats): Model {
  const g = new T.Group()

  // Upper and lower receivers.
  block(g, mats.gunmetal, 0, 0.012, -0.02, 0.042, 0.05, 0.24)
  block(g, mats.receiver, 0, -0.034, 0.0, 0.038, 0.044, 0.17)
  block(g, mats.receiver, 0, -0.064, -0.06, 0.036, 0.05, 0.068)
  block(g, mats.brushed, 0, 0.0375, -0.02, 0.0425, 0.0012, 0.24)
  // Pins, selector and bolt release on the visible left side.
  for (const [y, z] of [[-0.03, 0.055], [-0.03, -0.095], [-0.012, -0.02]]) {
    part(g, tubeGeo, mats.brushed, -0.0195, y, z, 0.0032, 0.002, 0.0032, 0, 0, Math.PI / 2)
  }
  block(g, mats.steel, -0.0205, -0.016, 0.045, 0.003, 0.006, 0.02, 0.5)
  block(g, mats.steel, -0.0205, -0.012, -0.055, 0.003, 0.018, 0.01)
  block(g, mats.recess, 0.0212, 0.008, -0.03, 0.001, 0.02, 0.062)

  // Picatinny top rail, receiver through handguard.
  block(g, mats.receiver, 0, 0.041, -0.11, 0.021, 0.008, 0.42)
  for (let i = 0; i < 21; i++) {
    block(g, mats.gunmetal, 0, 0.0475, 0.09 - i * 0.02, 0.0215, 0.006, 0.0105)
  }

  // Handguard with vent slots and side rail sections.
  block(g, mats.gunmetal, 0, 0.0, -0.25, 0.044, 0.052, 0.22)
  block(g, mats.brushed, 0, 0.0, -0.3605, 0.045, 0.053, 0.0015)
  for (let i = 0; i < 5; i++) {
    for (const side of [-1, 1]) {
      block(g, mats.recess, 0.0222 * side, 0.006, -0.17 - i * 0.04, 0.0012, 0.012, 0.026)
    }
    block(g, mats.receiver, 0, -0.0265, -0.17 - i * 0.04, 0.02, 0.0025, 0.012)
  }

  // Gas block, fluted barrel and flash hider.
  block(g, mats.receiver, 0, 0.008, -0.385, 0.022, 0.034, 0.03)
  tube(g, mats.barrel, 0, 0, -0.36, -0.515, 0.0092)
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3
    block(g, mats.recess, Math.cos(a) * 0.0088, Math.sin(a) * 0.0088, -0.452, 0.0034, 0.0016, 0.09, 0, 0, a + Math.PI / 2)
  }
  tube(g, mats.steel, 0, 0, -0.404, -0.41, 0.0108)
  tube(g, mats.barrel, 0, 0, -0.51, -0.572, 0.0128, hexGeo)
  tube(g, mats.steel, 0, 0, -0.572, -0.577, 0.0118)
  for (let i = 0; i < 3; i++) {
    const a = i * Math.PI / 3
    block(g, mats.recess, 0, 0, -0.545, 0.027, 0.0036, 0.034, 0, 0, a)
  }
  part(g, discGeo, mats.recess, 0, 0, -0.5775, 0.0062, 0.0062, 1, 0, Math.PI, 0)

  // Tactical foregrip.
  block(g, mats.receiver, 0, -0.033, -0.265, 0.03, 0.012, 0.045)
  block(g, mats.grip, 0, -0.078, -0.262, 0.027, 0.082, 0.03, -0.1)
  part(g, tubeGeo, mats.polymer, 0, -0.121, -0.258, 0.0155, 0.01, 0.017, 0)

  // Pistol grip, trigger and guard.
  block(g, mats.grip, 0, -0.092, 0.075, 0.03, 0.085, 0.04, -0.32)
  block(g, mats.polymer, 0, -0.134, 0.089, 0.032, 0.008, 0.044, -0.32)
  block(g, mats.receiver, 0, -0.078, 0.01, 0.008, 0.004, 0.07)
  block(g, mats.receiver, 0, -0.068, -0.026, 0.008, 0.022, 0.004)
  block(g, mats.steel, 0, -0.064, 0.018, 0.005, 0.02, 0.006, 0.3)

  // Buffer tube and collapsed stock.
  tube(g, mats.receiver, 0, 0.006, 0.1, 0.27, 0.0145)
  block(g, mats.polymer, 0, -0.012, 0.235, 0.036, 0.074, 0.1)
  block(g, mats.grip, 0, -0.016, 0.288, 0.04, 0.09, 0.012)

  // Folded front sight on the rail.
  block(g, mats.receiver, 0, 0.055, -0.3, 0.018, 0.009, 0.03)

  // Holographic sight: base, hood and a lens carrying the glowing reticle.
  const sightY = 0.086, sightZ = -0.05
  block(g, mats.receiver, 0, 0.056, sightZ + 0.004, 0.032, 0.012, 0.07)
  block(g, mats.polymer, 0, 0.064, sightZ + 0.028, 0.03, 0.012, 0.022)
  for (const side of [-1, 1]) {
    block(g, mats.receiver, 0.02 * side, sightY, sightZ, 0.0035, 0.046, 0.04)
    part(g, tubeGeo, mats.steel, 0.0225 * side, 0.058, sightZ + 0.012, 0.004, 0.003, 0.004, 0, 0, Math.PI / 2)
  }
  block(g, mats.receiver, 0, sightY + 0.0235, sightZ, 0.0435, 0.0035, 0.04)
  block(g, mats.brushed, 0, sightY + 0.0256, sightZ, 0.03, 0.0008, 0.038)
  part(g, planeGeo, mats.lens, 0, sightY, sightZ, 0.0365, 0.044, 1)
  part(g, ringGeo, mats.reticleRing, 0, sightY, sightZ + 0.0006, 0.0052, 0.0052, 1)
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2
    part(g, planeGeo, mats.reticleRing, Math.cos(a) * 0.0064, sightY + Math.sin(a) * 0.0064, sightZ + 0.0006,
      0.0026, 0.0007, 1, 0, 0, a)
  }
  part(g, discGeo, mats.reticleDot, 0, sightY, sightZ + 0.0008, 0.00085, 0.00085, 1)

  // Reciprocating bolt carrier with its charging handle.
  const action = new T.Group()
  block(action, mats.steel, -0.0222, 0.014, -0.035, 0.003, 0.016, 0.07)
  part(action, tubeGeo, mats.brushed, -0.031, 0.014, -0.06, 0.0045, 0.016, 0.0045, 0, 0, Math.PI / 2)
  block(action, mats.receiver, 0, 0.031, 0.104, 0.03, 0.012, 0.03)
  block(action, mats.steel, -0.014, 0.031, 0.112, 0.008, 0.008, 0.014)
  g.add(action)

  // Curved 30-round magazine in three canted segments.
  const mag = new T.Group()
  mag.position.set(0, -0.086, -0.06)
  block(mag, mats.gunmetal, 0, -0.022, 0, 0.027, 0.058, 0.05)
  block(mag, mats.gunmetal, 0, -0.074, -0.007, 0.027, 0.056, 0.05, 0.14)
  block(mag, mats.gunmetal, 0, -0.124, -0.021, 0.027, 0.054, 0.05, 0.28)
  block(mag, mats.polymer, 0, -0.154, -0.031, 0.03, 0.008, 0.054, 0.28)
  for (const side of [-1, 1]) {
    block(mag, mats.receiver, 0.0138 * side, -0.074, -0.007, 0.001, 0.13, 0.008, 0.14)
  }
  // The top round is visible while the magazine is out.
  tube(mag, mats.brushed, 0, 0.008, 0.016, -0.02, 0.0045)
  g.add(mag)

  hand(g, mats, 0.004, -0.1, 0.082, 1)
  const supportHand = hand(g, mats, -0.004, -0.086, -0.262, -1)
  supportHand.rotation.set(0, 0.5, 0)

  const flash = muzzleFlash(g, mats, 0, 0, -0.578, 1)
  return {
    kind: 'rifle', group: g,
    hip: { pos: new T.Vector3(0.084, -0.112, -0.2), rot: new T.Euler(0.012, 0.045, 0) },
    ads: { pos: new T.Vector3(0, -sightY, -0.145), rot: new T.Euler(0, 0, 0) },
    action, actionTravel: 0.058,
    mag, magRest: mag.position.clone(), magRot: 0,
    supportHand, supportRest: supportHand.position.clone(),
    flash, recoilBack: 0.026, recoilPitch: 0.038,
  }
}

// K5-style service pistol. Origin on the bore axis at the rear of the slide.
function buildPistol(mats: Mats): Model {
  const g = new T.Group()

  // Polymer frame, dust cover and under-rail.
  block(g, mats.polymer, 0, -0.025, -0.078, 0.0265, 0.02, 0.165)
  block(g, mats.polymer, 0, -0.038, -0.135, 0.021, 0.008, 0.052)
  for (let i = 0; i < 3; i++) block(g, mats.recess, 0, -0.0425, -0.118 - i * 0.015, 0.0215, 0.002, 0.005)
  // Grip with stippled side panels and backstrap.
  block(g, mats.polymer, 0, -0.078, 0.004, 0.0275, 0.098, 0.044, -0.24)
  for (const side of [-1, 1]) block(g, mats.grip, 0.0141 * side, -0.08, 0.004, 0.0012, 0.07, 0.03, -0.24)
  block(g, mats.polymer, 0, -0.03, 0.03, 0.022, 0.014, 0.022, 0.35)
  // Trigger guard, trigger, slide stop and safety.
  block(g, mats.polymer, 0, -0.068, -0.062, 0.01, 0.004, 0.058)
  block(g, mats.polymer, 0, -0.052, -0.091, 0.01, 0.034, 0.004, -0.2)
  block(g, mats.steel, 0, -0.049, -0.05, 0.005, 0.022, 0.006, 0.28)
  block(g, mats.steel, -0.0138, -0.022, -0.045, 0.002, 0.005, 0.03)
  block(g, mats.steel, -0.0138, -0.02, 0.008, 0.003, 0.006, 0.012)
  // Fixed barrel crown, visible at the muzzle and through the open port.
  tube(g, mats.barrel, 0, 0.001, -0.06, -0.189, 0.0064)
  part(g, discGeo, mats.recess, 0, 0.001, -0.1895, 0.0043, 0.0043, 1, 0, Math.PI, 0)
  tube(g, mats.steel, 0, -0.0115, -0.1, -0.186, 0.0036)

  // Machined steel slide with serrations and three-dot tritium sights.
  const action = new T.Group()
  block(action, mats.steel, 0, 0.002, -0.088, 0.0275, 0.03, 0.194)
  block(action, mats.brushed, 0, 0.0174, -0.088, 0.016, 0.0008, 0.19)
  block(action, mats.recess, 0.0085, 0.012, -0.075, 0.012, 0.011, 0.034)
  for (let i = 0; i < 7; i++) {
    for (const side of [-1, 1]) {
      block(action, mats.recess, 0.014 * side, 0.002, -0.006 - i * 0.0052, 0.0008, 0.024, 0.0022, 0.2)
    }
  }
  const sightY = 0.0215
  for (const side of [-1, 1]) {
    block(action, mats.receiver, 0.0072 * side, sightY, 0.002, 0.0058, 0.008, 0.009)
    part(action, discGeo, mats.tritium, 0.0072 * side, sightY + 0.0006, 0.0067, 0.0014, 0.0014, 1)
  }
  block(action, mats.receiver, 0, 0.0175, 0.002, 0.02, 0.002, 0.009)
  block(action, mats.receiver, 0, sightY, -0.176, 0.0042, 0.008, 0.007)
  part(action, discGeo, mats.tritium, 0, sightY + 0.0006, -0.1723, 0.0014, 0.0014, 1)
  // Exposed hammer.
  block(action, mats.steel, 0, -0.004, 0.012, 0.006, 0.016, 0.006, -0.5)
  g.add(action)

  const mag = new T.Group()
  mag.position.set(0, -0.072, 0.003)
  mag.rotation.x = -0.24
  block(mag, mats.gunmetal, 0, 0, 0, 0.021, 0.1, 0.033)
  block(mag, mats.polymer, 0, -0.054, -0.002, 0.0285, 0.01, 0.046)
  tube(mag, mats.brushed, 0, 0.052, 0.012, -0.012, 0.0042)
  g.add(mag)

  hand(g, mats, 0.004, -0.092, 0.012, 1)
  const supportHand = hand(g, mats, -0.02, -0.105, 0.0, -1)
  supportHand.rotation.set(0, 0.35, 0.25)

  const flash = muzzleFlash(g, mats, 0, 0.001, -0.19, 0.66)
  return {
    kind: 'pistol', group: g,
    hip: { pos: new T.Vector3(0.088, -0.092, -0.3), rot: new T.Euler(0.01, 0.06, 0) },
    // The eye rests level with the top of the posts, as with real iron sights.
    ads: { pos: new T.Vector3(0, -sightY - 0.0043, -0.27), rot: new T.Euler(0, 0, 0) },
    action, actionTravel: 0.03,
    mag, magRest: mag.position.clone(), magRot: -0.24,
    supportHand, supportRest: supportHand.position.clone(),
    flash, recoilBack: 0.02, recoilPitch: 0.1,
  }
}

// ---------------------------------------------------------------------------
// GLB upgrades. Each file is a flat list of named meshes modelled in the same
// axes as the procedural weapons, so parts are sorted into the same rig groups.

function meshesOf(source: T.Object3D) {
  const meshes: T.Mesh[] = []
  source.updateMatrixWorld(true)
  source.traverse(o => { if (o instanceof T.Mesh) meshes.push(o) })
  for (const mesh of meshes) {
    // Flatten any authoring hierarchy; the rig owns all motion.
    mesh.matrixWorld.decompose(mesh.position, mesh.quaternion, mesh.scale)
    mesh.frustumCulled = false
  }
  return meshes
}

// Shrink a mesh about its own centre, whatever its vertex offset.
function shrink(mesh: T.Mesh, factor: number) {
  mesh.geometry.computeBoundingBox()
  const centre = mesh.geometry.boundingBox!.getCenter(new T.Vector3())
  mesh.scale.multiplyScalar(factor)
  mesh.position.add(centre.multiplyScalar(1 - factor))
}

function rifleFromGlb(source: T.Object3D, mats: Mats): Model {
  const g = new T.Group()
  const action = new T.Group()
  const mag = new T.Group()
  // Pivot at the mouth of the magazine well.
  const pivot = new T.Vector3(0, -0.05, -0.108)
  mag.position.copy(pivot)
  for (const mesh of meshesOf(source)) {
    if (mesh.name === 'optic_dot') {
      mesh.material = mats.reticleDot
      shrink(mesh, 0.3)
    }
    if (mesh.name === 'optic_front_cap') {
      // The file closes the front of the hood with a solid block that reaches
      // above the sight line, so aiming showed only its back. Keep it as a
      // low lip under the window.
      mesh.geometry.computeBoundingBox()
      const { min, max } = mesh.geometry.boundingBox!
      const factor = 0.004 / (max.y - min.y)
      mesh.scale.y *= factor
      mesh.position.y += min.y * (1 - factor)
    }
    if (/^(charging_handle|bolt_knob)/.test(mesh.name)) action.add(mesh)
    else if (/^mag_/.test(mesh.name)) {
      mesh.position.sub(pivot)
      mag.add(mesh)
    } else g.add(mesh)
  }
  g.add(action, mag)
  // Holographic window and ring reticle around the model's optic dot.
  const sightY = 0.094, sightZ = -0.048
  part(g, planeGeo, mats.lens, 0, sightY - 0.0005, sightZ - 0.004, 0.034, 0.035, 1)
  part(g, ringGeo, mats.reticleRing, 0, sightY, sightZ, 0.0052, 0.0052, 1)
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2
    part(g, planeGeo, mats.reticleRing, Math.cos(a) * 0.0064, sightY + Math.sin(a) * 0.0064, sightZ,
      0.0026, 0.0007, 1, 0, 0, a)
  }
  hand(g, mats, 0.004, -0.088, 0.034, 1)
  const supportHand = hand(g, mats, -0.004, -0.062, -0.296, -1)
  supportHand.rotation.set(0, 0.5, 0)
  const flash = muzzleFlash(g, mats, 0, 0.019, -0.698, 1)
  return {
    kind: 'rifle', group: g,
    hip: { pos: new T.Vector3(0.084, -0.125, -0.17), rot: new T.Euler(0.012, 0.045, 0) },
    // Held far enough forward that the hood frames the target instead of
    // filling the middle of the view.
    ads: { pos: new T.Vector3(0, -sightY, -0.21), rot: new T.Euler(0, 0, 0) },
    action, actionTravel: 0.055,
    mag, magRest: pivot.clone(), magRot: 0,
    supportHand, supportRest: supportHand.position.clone(),
    flash, recoilBack: 0.026, recoilPitch: 0.038,
  }
}

function pistolFromGlb(source: T.Object3D, mats: Mats): Model {
  const g = new T.Group()
  const action = new T.Group()
  const mag = new T.Group()
  const pivot = new T.Vector3(0, -0.1, 0.02)
  mag.position.copy(pivot)
  for (const mesh of meshesOf(source)) {
    if (/^dot_/.test(mesh.name)) mesh.material = mats.tritium
    if (/^(slide|ejection_cut|serrations|rear_sight|front_sight|dot_)/.test(mesh.name)) action.add(mesh)
    else if (/^mag_/.test(mesh.name)) {
      mesh.position.sub(pivot)
      mag.add(mesh)
    } else g.add(mesh)
  }
  // The file models only the floorplate; give the reload a magazine body.
  block(mag, mats.gunmetal, 0, 0.046, -0.012, 0.02, 0.092, 0.03, -0.24)
  tube(mag, mats.brushed, 0, 0.094, -0.012, -0.036, 0.0042)
  g.add(action, mag)
  hand(g, mats, 0.004, -0.07, 0.014, 1)
  const supportHand = hand(g, mats, -0.02, -0.085, 0.004, -1)
  supportHand.rotation.set(0, 0.35, 0.25)
  const flash = muzzleFlash(g, mats, 0, 0.029, -0.172, 0.66)
  return {
    kind: 'pistol', group: g,
    hip: { pos: new T.Vector3(0.088, -0.118, -0.31), rot: new T.Euler(0.01, 0.06, 0) },
    // Eye level with the top of the sight posts (y = 0.052).
    ads: { pos: new T.Vector3(0, -0.0524, -0.28), rot: new T.Euler(0, 0, 0) },
    action, actionTravel: 0.03,
    mag, magRest: pivot.clone(), magRot: 0,
    supportHand, supportRest: supportHand.position.clone(),
    flash, recoilBack: 0.02, recoilPitch: 0.1,
  }
}

const glbBuilders: Record<WeaponKind, { file: string, build: (source: T.Object3D, mats: Mats) => Model }> = {
  rifle: { file: 'k2c1_rifle.glb', build: rifleFromGlb },
  pistol: { file: 'k5_pistol.glb', build: pistolFromGlb },
}

export type FpsWeaponView = ReturnType<typeof createFpsWeapon>

/**
 * Build both viewmodels. One warm muzzle light lives permanently in each
 * scene at zero intensity, so firing never changes a scene's light count and
 * never forces its materials to recompile.
 */
export function createFpsWeapon(scene: T.Scene, futureScene: T.Scene) {
  const mats = materials()
  const root = new T.Group()
  root.name = 'fpsWeaponRoot'
  root.visible = false
  const rig = new T.Group()
  root.add(rig)
  const models: Record<WeaponKind, Model> = { rifle: buildRifle(mats), pistol: buildPistol(mats) }
  rig.add(models.rifle.group, models.pistol.group)
  models.pistol.group.visible = false

  const lights = [scene, futureScene].map(owner => {
    const light = new T.PointLight(0xffb066, 0, 11, 2)
    light.name = 'fpsMuzzleLight'
    owner.add(light)
    return light
  })

  let current: WeaponKind = 'rifle'
  let pending: WeaponKind | undefined
  let swap = 1
  let visible = false
  let future = false
  let ads = 0
  let bobPhase = 0
  let kick = 0, kickSide = 0, kickRoll = 0
  let cycle = 0
  let flashTime = 0
  let reload = -1, reloadWasEmpty = false
  let slideLocked = false
  let push = 0
  const sway = new T.Vector2()
  const muzzle = new T.Vector3()

  // Swap in the detailed models as they arrive. A failed download simply
  // leaves the procedural weapon in place.
  let disposed = false
  const loader = new GLTFLoader()
  for (const kind of ['rifle', 'pistol'] as const) {
    const { file, build } = glbBuilders[kind]
    loader.loadAsync(import.meta.env.BASE_URL + 'models/' + file).then(gltf => {
      if (disposed) return
      const next = build(gltf.scene, mats)
      const previous = models[kind]
      next.group.visible = previous.group.visible
      rig.remove(previous.group)
      rig.add(next.group)
      models[kind] = next
    }).catch(error => console.warn('FPS weapon model unavailable, keeping procedural ' + kind, error))
  }

  function show(kind: WeaponKind) {
    current = kind
    for (const model of Object.values(models)) {
      model.group.visible = model.kind === kind
      model.flash.visible = false
    }
    flashTime = 0
    cycle = 0
  }

  // 0 seated … 1 fully out of the well, across the reload.
  function magTravel(p: number) {
    if (p < 0.14) return 0
    if (p < 0.34) return Math.pow((p - 0.14) / 0.2, 2)
    if (p < 0.5) return 1
    if (p < 0.7) return 1 - smoothstep(p, 0.5, 0.7)
    // A firm push seats the magazine.
    if (p < 0.76) return -0.06 * Math.sin((p - 0.7) / 0.06 * Math.PI)
    return 0
  }

  return {
    root,
    get kind() { return current },
    get adsAmount() { return ads },
    get reloading() { return reload >= 0 },
    get swapping() { return swap < 1 },

    /** Hide the viewmodel outside first-person combat (TPS and stream modes). */
    setVisible(value: boolean) {
      visible = value
      root.visible = value
      if (!value) for (const light of lights) light.intensity = 0
    },

    /** Lower the current weapon and raise the other. */
    setWeapon(kind: WeaponKind, instant = false) {
      reload = -1
      if (instant) {
        pending = undefined
        swap = 1
        show(kind)
        return
      }
      if (kind === current && pending === undefined) return
      pending = kind === current ? undefined : kind
      if (swap >= 1) swap = 0
      else if (swap >= 0.5 && pending !== undefined) swap = 1 - swap
    },

    /** Recoil kick, action cycle and muzzle flash for one shot. */
    fire() {
      const model = models[current]
      kick = Math.min(1.5, kick + 1)
      kickSide = (Math.random() * 2 - 1) * 0.6
      kickRoll = (Math.random() * 2 - 1)
      cycle = 1
      flashTime = 1
      model.flash.rotation.z = Math.random() * Math.PI
      const size = (current === 'rifle' ? 1 : 0.66) * (0.75 + Math.random() * 0.55)
      model.flash.scale.set(size, size, size * (0.8 + Math.random() * 0.6))
    },

    /** Hold the pistol slide open on an empty magazine. */
    setEmpty(empty: boolean) { slideLocked = empty },

    startReload(wasEmpty = false) {
      reload = 0
      reloadWasEmpty = wasEmpty
    },
    cancelReload() { reload = -1 },

    /** Follow the camera and join whichever scene is being drawn. */
    sync(camera: T.Camera, isFuture: boolean) {
      future = isFuture
      const owner = isFuture ? futureScene : scene
      if (root.parent !== owner) owner.add(root)
      root.position.copy(camera.position)
      root.quaternion.copy(camera.quaternion)
    },

    /**
     * @param motion walk weight from the walker (0 still … ~1.4 running)
     * @param aiming right mouse held
     * @param lookDx,lookDy mouse movement this frame, for inertia sway
     * @param blocked 0…1, how far a wall ahead forces the muzzle up and back
     */
    update(dt: number, t: number, motion: number, aiming: boolean, lookDx: number, lookDy: number, blocked = 0) {
      if (swap < 1) {
        const before = swap
        swap = Math.min(1, swap + dt / 0.38)
        if (before < 0.5 && swap >= 0.5 && pending !== undefined) {
          show(pending)
          pending = undefined
        }
      }
      const model = models[current]
      const seconds = RELOAD_SECONDS[current]
      if (reload >= 0) {
        reload += dt / seconds
        if (reload >= 1) reload = -1
      }
      const p = reload
      const busy = p >= 0 || swap < 1
      ads = damp(ads, aiming && !busy ? 1 : 0, 15, dt)
      push = damp(push, clamp(blocked, 0, 1) * (1 - 0.5 * ads), 12, dt)
      const hipness = 1 - ads

      const m = clamp(motion, 0, 1.5)
      bobPhase += dt * (4.4 + 4.6 * m) * Math.min(1, m * 3)
      const bobX = Math.sin(bobPhase) * 0.0068 * m
      const bobY = -Math.abs(Math.cos(bobPhase)) * 0.0056 * m + 0.0028 * m
      const breath = Math.sin(t * 1.65)

      sway.x = clamp(sway.x - lookDx * 0.00009, -0.034, 0.034)
      sway.y = clamp(sway.y + lookDy * 0.00009, -0.028, 0.028)
      sway.x = damp(sway.x, 0, 9, dt)
      sway.y = damp(sway.y, 0, 9, dt)

      kick = damp(kick, 0, current === 'rifle' ? 17 : 13, dt)
      cycle = Math.max(0, cycle - dt / (current === 'rifle' ? 0.07 : 0.085))
      const recoilScale = lerp(1, 0.55, ads)

      // Reload: cant the weapon to expose the well, then level it again.
      const tilt = p >= 0 ? smoothstep(p, 0, 0.14) * (1 - smoothstep(p, 0.88, 1)) : 0
      const seat = p >= 0.7 && p < 0.78 ? Math.sin((p - 0.7) / 0.08 * Math.PI) : 0
      const drop = Math.sin(Math.PI * swap)

      const scale = lerp(1, 0.22, ads)
      rig.position.set(
        lerp(model.hip.pos.x, model.ads.pos.x, ads) + (bobX + sway.x) * scale - tilt * 0.024 - push * 0.03,
        lerp(model.hip.pos.y, model.ads.pos.y, ads) + (bobY + sway.y + breath * 0.0013) * scale
          + tilt * 0.022 + seat * 0.008 - drop * 0.2 - push * 0.02,
        lerp(model.hip.pos.z, model.ads.pos.z, ads) + kick * model.recoilBack * recoilScale + tilt * 0.02 + push * 0.12
      )
      rig.rotation.set(
        model.hip.rot.x * hipness + kick * model.recoilPitch * recoilScale + sway.y * -1.4 * scale
          + tilt * 0.3 - drop * 0.85 + push * 0.62 + breath * 0.0022 * hipness,
        model.hip.rot.y * hipness + sway.x * 2 * scale + kick * kickSide * 0.012 + tilt * 0.14 + push * 0.2,
        sway.x * -3.2 * scale + kick * kickRoll * 0.02 + tilt * (current === 'rifle' ? 0.52 : 0.42)
          - bobX * 2.2 * scale + drop * 0.2
      )

      // Bolt or slide: every shot, plus the rack that ends a reload.
      let action = Math.sin(Math.min(1, cycle) * Math.PI) * (cycle > 0 ? 1 : 0)
      if (current === 'pistol') {
        if (slideLocked && p < 0) action = Math.max(action, 1)
        if (p >= 0 && reloadWasEmpty) action = Math.max(action, 1 - smoothstep(p, 0.8, 0.85))
      } else if (p >= 0) {
        action = Math.max(action, smoothstep(p, 0.76, 0.83) * (1 - smoothstep(p, 0.85, 0.88)))
      }
      model.action.position.z = action * model.actionTravel

      const travel = p >= 0 ? magTravel(p) : 0
      const out = Math.max(0, travel)
      model.mag.visible = !(p >= 0.34 && p < 0.5)
      if (current === 'rifle') {
        model.mag.position.set(model.magRest.x - out * 0.03, model.magRest.y - travel * 0.2, model.magRest.z + out * 0.03)
        model.mag.rotation.set(model.magRot + out * 0.4, 0, out * 0.3)
      } else {
        // The pistol magazine slides out along the raked grip.
        model.mag.position.set(model.magRest.x, model.magRest.y - travel * 0.15, model.magRest.z + travel * 0.036)
        model.mag.rotation.set(model.magRot, 0, 0)
      }
      if (model.supportHand && model.supportRest) {
        // The support hand leaves to work the magazine.
        const away = p >= 0 ? smoothstep(p, 0.04, 0.16) * (1 - smoothstep(p, 0.84, 0.96)) : 0
        model.supportHand.position.set(
          model.supportRest.x - away * 0.05,
          model.supportRest.y - away * 0.24,
          model.supportRest.z + away * 0.1
        )
      }

      if (flashTime > 0) {
        flashTime = Math.max(0, flashTime - dt / 0.05)
        model.flash.visible = flashTime > 0 && visible
      }
      root.updateMatrixWorld(true)
      model.flash.getWorldPosition(muzzle)
      const intensity = visible ? flashTime * flashTime * (current === 'rifle' ? 14 : 9) : 0
      lights[0].intensity = future ? 0 : intensity
      lights[1].intensity = future ? intensity : 0
      const light = lights[future ? 1 : 0]
      light.position.copy(muzzle)
      light.updateMatrixWorld()
    },

    /** World position of the barrel crown, valid after `update`. */
    getMuzzleWorld(target: T.Vector3) {
      return target.copy(muzzle)
    },

    dispose() {
      disposed = true
      root.removeFromParent()
      for (const light of lights) light.removeFromParent()
      for (const material of Object.values(mats)) material.dispose()
    },
  }
}
