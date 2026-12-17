import { registerBoxCollider } from './navMesh'
import { kioskZ } from './stationDrinks'
import { type Group, type Material } from 'three'
import { box, rod, slab, paint, label, random, signFaceDepth } from './parts'
import { group, sheet, txt, rect, disc, roundel, lineBadge, exitTile, arrow, ink, white, navy, line1, line2,
  arrowYellow, gothic, type Page } from './stationArt'

const silver = paint(0xa9aeab, .41, .65)
const trim = paint(0x494d4e, .49, .46)
const seal = paint(0x191e1e, .47)
const frame = paint(0x1b2330, .44, .28)

// Centre columns of the main island. Shared with the canopy so the plates
// always land on a real column.
export const columnRows = [-48, -40, -32, -24, -8, 12, 32, 40, 48]

const stations = {
  ydp: { no: '139', ko: '영등포', en: 'Yeongdeungpo', cjk: '永登浦   ヨンドゥンポ' },
  guro: { no: '141', ko: '구 로', en: 'Guro', cjk: '九老   クロ' },
}

// Korail Line 1 nameboard. The next station is printed bright with the yellow
// arrow pointing at it; the station just left is greyed.
const boards = new Map<string, ReturnType<typeof label>>()
export function nameboard(toGuro: boolean, nextOnRight: boolean) {
  const key = toGuro + '/' + nextOnRight
  const made = boards.get(key)
  if (made) return made
  const board = label(1840, 572, c => {
    rect(c, ink, 0, 0, 1840, 572)
    rect(c, navy, 10, 10, 1820, 552)
    const dim = '#9db0d2'
    roundel(c, '140', 700, 150, 64)
    txt(c, '신도림', 1010, 150, 156, white, 900)
    txt(c, 'Sindorim', 920, 268, 62, white, 700)
    txt(c, '新道林', 790, 338, 42, white, 400)
    txt(c, 'シンドリム', 1050, 338, 40, white, 400)
    for (const right of [false, true]) {
      const next = right === nextOnRight
      const s = (toGuro === next) ? stations.guro : stations.ydp
      const tone = next ? white : dim
      const x = right ? 1520 : 320
      roundel(c, s.no, x - 168, 226, 40, tone)
      txt(c, s.ko, x + 22, 226, 78, tone, 900)
      txt(c, s.en, x, 300, 40, tone, 700)
      txt(c, s.cjk, x, 348, 27, tone, 400)
    }
    // Yellow direction bar with a single barb at the leading end.
    c.save()
    if (!nextOnRight) {
      c.translate(1840, 0)
      c.scale(-1, 1)
    }
    c.fillStyle = arrowYellow
    c.beginPath()
    for (const [x, y] of [[96, 404], [1748, 404], [1700, 470], [1658, 470], [1688, 432], [96, 432]]) c.lineTo(x, y)
    c.fill()
    c.restore()
    c.save()
    c.translate(920, 506)
    c.transform(1, 0, -.22, 1, 0, 0)
    txt(c, 'KORAIL', 0, 0, 58, white, 900, 'Arial Black, Arial, sans-serif')
    c.restore()
    disc(c, navy, 866, 506, 13)
    const shade = c.createLinearGradient(0, 0, 0, 572)
    shade.addColorStop(0, '#0a122058')
    shade.addColorStop(.08, '#ffffff00')
    shade.addColorStop(.85, '#ffffff00')
    shade.addColorStop(1, '#05091442')
    c.fillStyle = shade
    c.fillRect(0, 0, 1840, 572)
    const rand=random(140)
    c.fillStyle='#281e1844'
    for(let j=0;j<1800;j++)c.fillRect(rand()*1840,572-48*rand()**3,rand()*4,rand()*3)
  }, .9)
  board.userData.finish = 'enamel'
  boards.set(key, board)
  return board
}

// Platform direction board: track number, Line 1 bullet and destinations.
export function directionBoard(track: string, ko: string, en: string) {
  return label(1536, 430, c => {
    rect(c, navy, 0, 0, 1536, 430)
    rect(c, white, 0, 0, 300, 430)
    rect(c, arrowYellow, 300, 0, 14, 430)
    txt(c, track, 150, 196, 300, navy, 900, 'Arial, ' + gothic)
    txt(c, '승강장  Track', 150, 384, 36, navy)
    lineBadge(c, '1', 420, 104, 62, line1)
    txt(c, '1호선', 606, 96, 92, white, 900)
    txt(c, 'Line 1', 820, 108, 46, '#c9d6ee')
    roundel(c, '140', 1420, 104, 60)
    txt(c, '신도림', 1242, 104, 54, white)
    rect(c, '#7f9bd0', 356, 196, 1140, 3)
    txt(c, ko, 926, 274, 82, white, 900)
    txt(c, en, 926, 370, 46, '#dbe5f6')
  }, .65)
}

const ledRows = {
  east: [['동인천', '특급', '영등포', '도착'], ['동인천', '급행', '용  산', '대기'], ['용  산', '급행', '구  로', '접근']],
  west: [['인  천', '일반', '영등포', '출발'], ['신  창', '급행', '용  산', '대기'], ['천  안', '급행', '노량진', '접근']],
}

// Red / green / amber dot-matrix arrival board in a dark housing.
function departure(east: boolean) {
  return label(1536, 428, c => {
    const red = '#ff3a2c', green = '#5dff6c', amber = '#ffb52b'
    rect(c, '#12171a', 0, 0, 1536, 428)
    rect(c, line1, 4, 4, 1528, 10)
    lineBadge(c, '1', 54, 62, 30, line1)
    txt(c, east ? '3   영등포 · 용산 방면' : '2   구로 · 인천 · 신창 방면', east ? 372 : 430, 62, 46, white)
    txt(c, '열차 도착 안내  ARRIVALS', 1226, 64, 36, white)
    rect(c, '#050807', 12, 104, 1512, 312)
    ;(east ? ledRows.east : ledRows.west).forEach(([origin, kind, at, state], i) => {
      const y = 160 + 100 * i
      txt(c, origin, 250, y, 84, amber, 900)
      txt(c, kind, 520, y, 84, kind === '일반' ? green : red, 900)
      txt(c, at, 900, y, 84, green, 900)
      txt(c, state, 1300, y, 84, state === '도착' ? red : state === '대기' ? amber : '#f4f4e6', 900)
    })
    for (let x = 0; x < 1536; x += 6) rect(c, '#00000077', x, 104, 1.8, 324)
    for (let y = 104; y < 428; y += 6) rect(c, '#00000088', 0, y, 1536, 2)
    const glare=c.createLinearGradient(0,0,0,428)
    glare.addColorStop(0,'#abbcca27')
    glare.addColorStop(.51,'#669aaa0a')
    glare.addColorStop(1,'#00000030')
    c.fillStyle=glare
    c.fillRect(0,0,1536,428)
  }, 1.65)
}

// Green board over the two stairs that descend to the Line 2 concourse.
function transferSign() {
  return label(1536, 330, c => {
    rect(c, '#1b232c', 0, 0, 1536, 330)
    rect(c, line2, 0, 0, 392, 330)
    arrow(c, white, 108, 165, 190, Math.PI)
    lineBadge(c, '2', 280, 165, 82, line2)
    txt(c, '2호선 갈아타는 곳', 800, 104, 88, white, 900)
    txt(c, 'Transfer to Line 2  ·  B1 · B2', 800, 196, 44, '#d6e2e0')
    txt(c, '換乘   のりかえ', 800, 268, 36, '#aebcc0', 400)
    rect(c, '#5d6b78', 1196, 34, 3, 262)
    txt(c, '나가는 곳  Exit', 1366, 84, 40, white)
    ;['1', '2', '3'].forEach((n, i) => exitTile(c, n, 1262 + i * 104, 196, 90))
  }, .72)
}

// Navy board at the foot of the escalators up to the elevated concourse.
function concourseSign() {
  return label(1536, 330, c => {
    rect(c, '#1b232c', 0, 0, 1536, 330)
    rect(c, line1, 0, 0, 392, 330)
    arrow(c, white, 108, 165, 190, 0)
    lineBadge(c, '1', 280, 165, 82, line1)
    txt(c, '1호선 선상대합실', 800, 104, 88, white, 900)
    txt(c, '2F · 3F Concourse  ·  Gates', 800, 196, 44, '#d6dfee')
    txt(c, '大合室   コンコース', 800, 268, 36, '#aeb8c8', 400)
    rect(c, '#5d6b78', 1196, 34, 3, 262)
    txt(c, '나가는 곳  Exit', 1366, 84, 40, white)
    ;['4', '5', '6'].forEach((n, i) => exitTile(c, n, 1262 + i * 104, 196, 90))
  }, .72)
}

function suspend(parent: Group, x: number, z: number, w: number, h: number,
    front: Material, back = front, { casing = trim, y = 2.42, yaw = 0, roof = 4.03, slope = .051 } = {}) {
  const g = group(parent, x, y + h / 2, z, yaw)
  const roofHeight = (offset: number) => roof + slope*Math.abs(x + offset*Math.cos(yaw)) - g.position.y
  slab(g, casing, 0, 0, 0, w, h, .17, .015)
  for (const dir of [-1, 1]) {
    box(g,silver,0,dir*(h/2-.011),0,w-.024,.018,.177)
    const offset = dir * w * .35
    const ceiling = roofHeight(offset)
    rod(g, silver, offset, h/2, 0, offset, ceiling, 0, .017)
    rod(g, trim, offset, h/2, 0, offset, h/2 + .074, 0, .03)
    box(g, casing, offset, ceiling - .046, 0, .17, .096, .21)
    box(g, seal, 0, 0, dir * .087, w - .043, h - .044, .008)
    const face = dir === 1 ? front : back
    face.setValues(signFaceDepth)
    sheet(g, face, 0, 0, dir * .092, w - .063, h - .062, dir === 1 ? 0 : Math.PI)
    for (const side of [-1, 1]) {
      for (const top of [-1, 1]) {
        const sx = side * (w/2 - .016)
        const sy = top * (h/2 - .016)
        rod(g, silver, sx, sy, dir*.082, sx, sy, dir*.089, .005)
      }
    }
    for (let i = 0; i < 5; i++) box(g, seal, dir * (w/2+.001), i*.021-h*.33, 0, .003, .008, .103)
  }
  // The power lead is strapped to the right hanger.
  const top = roofHeight(w * .35)
  rod(g, seal, w * .35 - .032, h / 2, 0, w * .35 - .032, top, 0, .008)
}

// Every platform has a local centre line at x = 0. Hang the two faces along
// the tracks: `plusX` is read from the +X side, `minusX` from the -X side.
export function suspendName(g: Group, z: number, beam: number, plusX: Material, minusX = plusX) {
  suspend(g, 0, z, 2.32, .767, plusX, minusX, { casing: frame, y: 2.38, yaw: Math.PI / 2, roof: beam })
}

// A board hung across a platform, read while walking along it.
export function suspendAcross(g: Group, x: number, z: number, beam: number, face: Material, w = 2.19, h = .655) {
  suspend(g, x, z, w, h, face, face, { roof: beam, slope: 0 })
}

function clock(g: Group, z: number, dial: Material) {
  const body = group(g, 0, 2.78, z)
  rod(body, silver, 0, .24, 0, 0, 1.21, 0, .023)
  rod(body, trim, 0, 0, -.104, 0, 0, .104, .284, 48)
  for (const sign of [-1, 1]) {
    rod(body, frame, 0, 0, sign*.092, 0, 0, sign*.123, .27, 48)
    const face = group(body, 0, 0, sign*.124, sign > 0 ? 0 : Math.PI)
    sheet(face, dial, 0, 0, 0, .52, .52)
    for (const [frac, len, radius] of [[5.4/12,.152,.011],[24/60,.218,.008],[46/60,.23,.003]]) {
      const mat = radius < .005 ? paint(0xee512a) : seal
      rod(face,mat,0,0,.008,len*Math.sin(frac*2*Math.PI),len*Math.cos(frac*2*Math.PI),.008,radius)
    }
    rod(face, seal, 0, 0, .003, 0, 0, .024, .018)
  }
}

function vertical(c: Page, words: string, x: number, y: number, step: number, size: number, color: string) {
  ;[...words].forEach((char, i) => txt(c, char, x, y + step * i, size, color, 900))
}

// Flat plates stand off the round teal columns on short brackets.
function columns(g: Group) {
  const plate = label(192, 1024, c => {
    rect(c, white, 0, 0, 192, 1024)
    rect(c, navy, 0, 0, 192, 96)
    lineBadge(c, '1', 96, 48, 34, line1)
    roundel(c, '140', 96, 196, 70, navy)
    vertical(c, '신도림', 96, 372, 150, 132, ink)
    rect(c, navy, 0, 880, 192, 144)
    txt(c, 'Sindorim', 96, 926, 37, white)
    txt(c, '新道林', 96, 982, 34, white, 400)
  }, .08)
  const warning = label(400, 257, c => {
    rect(c, white, 0, 0, 400, 257)
    rect(c, '#d4060b', 8, 8, 384, 150)
    txt(c, '비상정지버튼', 200, 84, 58, white, 900)
    txt(c, 'EMERGENCY STOP', 200, 194, 34)
    txt(c, '열차를 멈춰야 할 때 누르세요', 200, 234, 22)
  })
  const teal = paint(0x3b8ba5, .5, .3)
  columnRows.forEach((z, i) => {
    for (const sign of [-1, 1]) {
      const side = group(g, .2 * sign, 0, z, Math.PI*.5*sign)
      if (i % 3 !== 1 || sign < 0) {
        for (const y of [1.3, 2.2]) box(side, teal, 0, y, .012, .12, .05, .05)
        box(side, trim, 0, 1.745, .041, .218, 1.141, .022)
        sheet(side, plate, 0, 1.745, .053, .211, 1.127)
      } else {
        box(side, silver, 0, 2.12, .035, .027, 1.94, .039)
        slab(side, paint(0xd92b1f), 0, 1.29, .1, .247, .377, .21, .015)
        box(side, seal, 0, 1.29, .202, .202, .285, .014)
        rod(side, paint(0xf1ba22), 0, 1.31, .205, 0, 1.31, .229, .084, 24)
        rod(side, paint(0xdb1917,.25,.13,.27), 0, 1.31, .229, 0, 1.31, .263, .054, 20)
        box(side, silver, 0, 1.66, .052, .368, .248, .023)
        sheet(side, warning, 0, 1.66, .065, .36, .231)
      }
    }
  })
}

// Underside of the 2F concourse slab, which stands in for the roof between
// the two canopy halves (z = -14 … +4).
const soffit = 4.8

export function installSigns(g: Group) {
  registerBoxCollider(-.95,.95,0,2.4,kioskZ-1.25,kioskZ+1.25)
  const toYeongdeungpo = nameboard(false, true), toGuro = nameboard(true, true)
  const dial = label(512, 512, c => {
    c.beginPath()
    c.arc(256, 256, 255, 0, Math.PI * 2)
    c.fillStyle = '#eef2ee'
    c.fill()
    c.translate(256,256)
    for (let i = 0; i < 60; i++) {
      rect(c, ink,-3,-250, i%5 === 0 ? 11 : 5, i%5 === 0 ? 35 : 10)
      c.rotate(Math.PI/30)
    }
    for (let i = 1; i <= 12; i++) {
      txt(c,String(i), 175*Math.sin(i*Math.PI/6), -175*Math.cos(i*Math.PI/6), 54)
    }
    txt(c, 'KORAIL', 0, -100, 22, line1, 900)
  }, .47)
  dial.alphaTest = .5
  // The face read from the east edge (+X) serves track 3 towards Yeongdeungpo;
  // the one read from the west edge serves track 2 towards Guro.
  for (const z of [-44, -28, -18, 16, 26, 44]) suspendName(g, z, 3.96, toYeongdeungpo, toGuro)
  for (const sign of [-1,1]) {
    const board = sign > 0
      ? directionBoard('3', '영등포 · 용산(급행) 방면', 'for Yeongdeungpo & Yongsan Express')
      : directionBoard('2', '구로 · 인천 · 신창 방면', 'for Guro, Incheon & Sinchang')
    const led = departure(sign > 0)
    for (const z of [-38, -26, 14.2, 34, 46]) suspend(g, sign*1.83, z, 2.19, .655, board)
    for (const z of [-30, 10.6, 41]) suspend(g, sign*1.66, z, 2.34, .70, led)
  }
  const transfer = transferSign()
  suspend(g, 0, -11.5, 2.6, .56, transfer, transfer, { roof: soffit, slope: 0 })
  suspend(g, 0, 19.5, 2.6, .56, transfer)
  suspend(g, 0, 8.8, 2.6, .56, concourseSign())
  for (const z of [-34, 42]) clock(g, z, dial)
  columns(g)
}
