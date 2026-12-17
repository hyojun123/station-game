import { DoubleSide, Group, type MeshStandardMaterial } from 'three'
import { box, rod, paint, label, random } from './parts'
import { face } from './railsArt'

const inox = paint(0xc6cbc6, .32, .69)
const satin = paint(0x898981, .56, .56)
const black = paint(0x202322, .75)
const rubber = paint(0x343836, .81)
const blue = paint(0x0052a4, .45, .2)
const ivory = paint(0xdfe1dc, .47, .18)
const red = paint(0xbf2314, .45)
const light = paint(0xa1fdb6, .18, .15, 1.4)
const korean = '"Malgun Gothic", "Noto Sans KR", "Apple SD Gothic Neo", sans-serif'

type Ink = CanvasRenderingContext2D
function print(ctx: Ink, str: string, px: number, x: number, y: number, color = '#202528', weight = 'bold') {
  ctx.font = weight + ' ' + px + 'px Arial, ' + korean
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = color
  ctx.fillText(str, x, y)
}

function ring(ctx: Ink, no: string, x: number, y: number, r: number, color: string) {
  ctx.strokeStyle = color
  ctx.lineWidth = r * .12
  ctx.beginPath()
  ctx.arc(x, y, r * .92, 0, Math.PI * 2)
  ctx.stroke()
  print(ctx, no, r * .82, x, y + 1, color)
}

// Route strip printed on the header above every doorway. A viewer facing
// the track always has the direction of travel on the left.
function route(toGuro: boolean) {
  const stops = [['139', '영등포', 'Yeongdeungpo'], ['140', '신도림', 'Sindorim'], ['141', '구로', 'Guro']]
  if (toGuro) stops.reverse()
  return label(1280, 128, ctx => {
    ctx.fillStyle = '#f1f2ef'
    ctx.fillRect(0, 0, 1280, 128)
    ctx.fillStyle = '#0052a4'
    ctx.fillRect(0, 116, 1280, 12)
    print(ctx, '←', 70, 70, 56, '#0052a4', '900')
    stops.forEach(([no, ko, en], i) => {
      const x = 300 + i * 370, here = i === 1
      const tone = here ? '#0b3d91' : i === 0 ? '#1d2329' : '#8a9097'
      ring(ctx, no, x - 118, 56, 34, tone)
      print(ctx, ko, here ? 62 : 52, x + 22, 46, tone, '900')
      print(ctx, en, 22, x + 22, 94, tone)
      if (i < 2) {
        ctx.fillStyle = '#b9bec4'
        ctx.fillRect(x + 190, 22, 3, 76)
      }
    })
  })
}

let shared: ReturnType<typeof draw> | undefined
export function psdArt() {
  return shared ??= draw()
}

function draw() {
  const dice = random(56)
  const glass = label(256, 512, ctx => {
    ctx.fillStyle = 'rgba(126,176,182,.085)'
    ctx.fillRect(0, 0, 256, 512)
    // Two rows of manifestation dots at eye level.
    ctx.fillStyle = '#c8d6d6c8'
    for (const y of [196, 208]) {
      for (let x = 6; x < 256; x += 12) {
        ctx.beginPath()
        ctx.arc(x, y, 2.4, 0, 2 * Math.PI)
        ctx.fill()
      }
    }
    const grime = ctx.createLinearGradient(0, 0, 0, 512)
    grime.addColorStop(0, 'rgba(60,66,60,.2)')
    grime.addColorStop(.05, 'rgba(70,70,60,.02)')
    grime.addColorStop(.86, 'rgba(70,70,60,0)')
    grime.addColorStop(1, 'rgba(52,46,36,.3)')
    ctx.fillStyle = grime
    ctx.fillRect(0, 0, 256, 512)
    for (let i = 0; i < 1500; i++) {
      ctx.fillStyle = i % 4 ? '#26201622' : '#e2e2d424'
      ctx.fillRect(dice() * 256, 512 * (1 - dice() ** 2), dice() * 1.8, dice() * 2)
    }
  })
  glass.transparent = true
  glass.depthWrite = false
  glass.side = DoubleSide
  glass.forceSinglePass = true
  glass.roughness = .17
  glass.metalness = .24

  // Car and door number of each boarding position.
  const boards = label(1536, 1344, ctx => {
    for (let i = 0; i < 21; i++) {
      const x = i % 3 * 512, y = Math.floor(i / 3) * 192
      ctx.save()
      ctx.translate(x, y)
      ctx.fillStyle = '#0052a4'
      ctx.fillRect(0, 0, 512, 192)
      ctx.fillStyle = '#f6f7f3'
      ctx.fillRect(6, 6, 500, 180)
      print(ctx, (1 + Math.floor(i / 4)) + '-' + (i % 4 + 1), 124, 150, 100, '#0b3d91', '900')
      print(ctx, '승차위치', 46, 380, 70)
      print(ctx, 'Car – Door', 28, 380, 132, '#4f565c')
      ctx.fillStyle = '#585955'
      ctx.fillRect(268, 29, 2, 134)
      ctx.restore()
    }
  })
  const lean = label(256, 288, ctx => {
    ctx.fillStyle = '#fbfbf6'
    ctx.fillRect(0, 0, 256, 288)
    ctx.fillStyle = '#1c1c1a'
    ctx.beginPath()
    ctx.arc(118, 62, 17, 0, Math.PI * 2)
    ctx.fill()
    ctx.save()
    ctx.translate(112, 122)
    ctx.rotate(.32)
    ctx.fillRect(-14, -40, 28, 84)
    ctx.restore()
    ctx.fillRect(160, 34, 10, 150)
    ctx.strokeStyle = '#d12317'
    ctx.lineWidth = 16
    ctx.beginPath()
    ctx.arc(128, 108, 92, 0, Math.PI * 2)
    ctx.moveTo(64, 44)
    ctx.lineTo(192, 172)
    ctx.stroke()
    print(ctx, '기대지 마시오', 34, 128, 232, '#c22518', '900')
    print(ctx, 'Do not lean on doors', 19, 128, 268)
  })
  const crowd = label(256, 352, ctx => {
    ctx.fillStyle = '#0d58b0'
    ctx.fillRect(0, 0, 256, 352)
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(10, 10, 236, 62)
    print(ctx, '혼잡구간', 44, 128, 43, '#0d58b0', '900')
    print(ctx, '옆으로', 62, 128, 134, '#ffffff', '900')
    print(ctx, '이동', 78, 128, 212, '#ffe14a', '900')
    print(ctx, '◀  ▶', 44, 128, 286, '#ffffff')
    print(ctx, '한 칸 옆이 더 여유롭습니다', 17, 128, 330, '#dbe8fb')
  })
  const exit = label(640, 250, ctx => {
    ctx.fillStyle = '#f4f5f0'
    ctx.fillRect(0, 0, 640, 250)
    ctx.fillStyle = '#12833f'
    ctx.fillRect(6, 6, 628, 132)
    print(ctx, '비상문', 86, 210, 74, '#ffffff', '900')
    print(ctx, 'EMERGENCY', 30, 480, 52, '#ffffff')
    print(ctx, 'EXIT', 44, 480, 98, '#ffffff', '900')
    print(ctx, '비상시 손잡이를 밀고 나가십시오', 34, 320, 176)
    print(ctx, 'Push the bar to open in an emergency', 21, 320, 220, '#4c5257')
  })
  const louvre = label(256, 256, ctx => {
    ctx.fillStyle = '#d9dbd6'
    ctx.fillRect(0, 0, 256, 256)
    for (let y = 14; y < 250; y += 12) {
      ctx.fillStyle = '#9da19c'
      ctx.fillRect(12, y, 232, 6)
      ctx.fillStyle = '#42463f'
      ctx.fillRect(12, y + 4, 232, 2)
    }
    const dirt = ctx.createLinearGradient(0, 0, 0, 256)
    dirt.addColorStop(.5, 'rgba(50,40,26,0)')
    dirt.addColorStop(1, 'rgba(50,40,26,.34)')
    ctx.fillStyle = dirt
    ctx.fillRect(0, 0, 256, 256)
  })
  louvre.metalness = .3
  const routes: Record<string, MeshStandardMaterial> = { '1': route(false), '-1': route(true) }
  return { glass, boards, lean, crowd, exit, louvre, routes }
}

type Graphics = ReturnType<typeof psdArt>

// Sliding leaf, hung from the header track. Local x increases along the train.
function leaf(g: Group, dir: number, n: number, art: Graphics) {
  const x = dir * .5
  face(g, art.glass, x, 1.2, 0, .92, 1.62)
  box(g, inox, x, 2.065, 0, .98, .11, .05)
  box(g, inox, x, .21, 0, .98, .38, .05)
  box(g, black, x, .405, .026, .96, .01, .004)
  box(g, blue, x, .355, .027, .98, .03, .003)
  box(g, inox, dir * .035, 1.09, 0, .05, 2.06, .052)
  box(g, rubber, dir * .006, 1.09, 0, .012, 2.06, .058)
  box(g, inox, dir * .975, 1.09, 0, .05, 2.06, .052)
  box(g, black, x, .03, 0, .98, .03, .04)
  if (dir === 1) face(g, art.lean, x, 1.44, .004, .2, .225)
  else face(g, art.boards, x, 1.46, .004, .32, .12, n)
}

// Fixed glazing between doorways. Every fourth bay is an emergency door.
function fixedBay(g: Group, n: number, art: Graphics) {
  box(g, satin, 2.5, .06, 0, 2.64, .12, .12)
  box(g, ivory, 2.5, .5, 0, 2.64, .78, .06)
  box(g, inox, 2.5, .925, 0, 2.64, .07, .09)
  box(g, blue, 2.5, .925, .047, 2.64, .028, .004)
  box(g, inox, 2.5, 1.51, 0, .06, 1.1, .08)
  box(g, inox, 2.5, 2.105, 0, 2.64, .09, .09)
  for (const x of [1.84, 3.16]) {
    face(g, art.louvre, x, .5, .032, 1.2, .66)
    face(g, art.glass, x, 1.51, 0, 1.24, 1.1)
  }
  if (n % 2) face(g, art.crowd, 1.84, 1.5, .004, .3, .4125)
  if (n % 4 === 3) {
    face(g, art.exit, 3.16, 1.84, .004, .56, .219)
    rod(g, red, 2.62, 1.06, .075, 3.7, 1.06, .075, .016)
    for (const x of [2.66, 3.66]) rod(g, satin, x, 1.06, .04, x, 1.06, .078, .012)
  }
}

function endRail(g: Group, dir: number) {
  for (let i = 0; i < 12; i++) {
    const x = dir * (1.77 + i * .164)
    rod(g, satin, x, .159, 0, x, 1.121, 0, .013)
  }
  for (const i of [2.68, 3.65]) {
    box(g, satin, dir * i, .566, 0, .077, 1.132, .077)
    box(g, black, dir * i, .022, 0, .161, .044, .193)
  }
  for (const y of [.159, 1.121]) rod(g, inox, dir * 1.68, y, 0, dir * 3.72, y, 0, .034)
}

// Full-height Korail platform screen doors: 21 doorways at a 5 m pitch along
// one platform edge. `side` is the sign of the edge in the parent's X, so the
// glass markings and door numbers always read correctly from the platform.
// The continuous header and its hangers belong to the canopy.
export function psdRun(parent: Group, x: number, side: number) {
  const art = psdArt()
  for (let i = 0; i <= 20; i++) {
    const g = new Group()
    g.rotation.y = -side * Math.PI / 2
    g.position.set(x, 0, (i - 10) * 5 * side)
    parent.add(g)
    box(g, satin, 0, .012, 0, 2.3, .024, .22)
    for (const dir of [-1, 1]) {
      leaf(g, dir, i, art)
      box(g, ivory, dir * 1.13, 1.075, 0, .1, 2.15, .16)
      box(g, rubber, dir * 1.13, .03, 0, .13, .06, .19)
      box(g, black, dir * 1.13, 1.98, .082, .07, .07, .006)
      box(g, light, dir * 1.13, 1.98, .086, .04, .04, .004)
    }
    if (i < 20) fixedBay(g, i, art)
    else endRail(g, 1)
    if (i === 0) endRail(g, -1)
  }
}

export function buildGates(scene: Group) {
  for (const side of [1, -1]) psdRun(scene, side * 3.9, side)
}
