import { Group, Mesh, PlaneGeometry, type Material, type Object3D } from 'three'

export type Page = CanvasRenderingContext2D
export const ink = '#121820'
export const orange = '#f06415'
export const white = '#fafbf3'
// Korail / Seoul Metro wayfinding palette.
export const navy = '#0b3d91'
export const line1 = '#0052A4'
export const line2 = '#00A84D'
export const arrowYellow = '#ffd21f'
export const exitYellow = '#ffc900'
export const gothic = '"Malgun Gothic", "Noto Sans KR", "Apple SD Gothic Neo", "Nanum Gothic", Arial, sans-serif'
export const myeongjo = '"Batang", "Nanum Myeongjo", "Noto Serif KR", "AppleMyungjo", serif'
// Kept for the legacy print modules that still ask for a serif face.
export const mincho = myeongjo

export function rect(c: Page, color: string, x: number, y: number, w: number, h: number, r = 0) {
  c.fillStyle = color
  if (r === 0) c.fillRect(x, y, w, h)
  else {
    c.beginPath()
    c.roundRect(x, y, w, h, r)
    c.fill()
  }
}

export function txt(c: Page, words: string, x: number, y: number, size: number, color = ink,
    weight = 700, family = gothic) {
  c.fillStyle = color
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = weight + ' ' + size + 'px ' + family
  c.fillText(words, x, y)
}

export function disc(c: Page, color: string, x: number, y: number, r: number) {
  c.fillStyle = color
  c.beginPath()
  c.arc(x, y, r, 0, Math.PI * 2)
  c.fill()
}

// Station-number roundel: a thin ring with the three-digit Korail code.
export function roundel(c: Page, no: string, x: number, y: number, r: number, color = white, fill = '') {
  if (fill) disc(c, fill, x, y, r)
  c.strokeStyle = color
  c.lineWidth = Math.max(2, r * .1)
  c.beginPath()
  c.arc(x, y, r * .93, 0, Math.PI * 2)
  c.stroke()
  txt(c, no, x, y + r * .04, r * .86, color, 700, 'Arial, ' + gothic)
}

// Line bullet: a solid disc in the line colour with a white rim and numeral.
export function lineBadge(c: Page, no: string, x: number, y: number, r: number, color: string) {
  disc(c, white, x, y, r)
  disc(c, color, x, y, r * .86)
  txt(c, no, x, y + r * .06, r * 1.25, white, 900, 'Arial, ' + gothic)
}

// Seoul exit numbers are black on a yellow tile.
export function exitTile(c: Page, no: string, x: number, y: number, s: number) {
  rect(c, exitYellow, x - s / 2, y - s / 2, s, s, s * .12)
  txt(c, no, x, y + s * .04, s * .74, ink, 900, 'Arial, ' + gothic)
}

export function arrow(c: Page, color: string, x: number, y: number, s: number, angle: number) {
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.fillStyle = color
  c.beginPath()
  // Points up at angle 0.
  for (const [px, py] of [[0, -.5], [.46, -.02], [.17, -.02], [.17, .5], [-.17, .5], [-.17, -.02], [-.46, -.02]]) {
    c.lineTo(px * s, py * s)
  }
  c.fill()
  c.restore()
}

export function group(parent: Object3D, x: number, y: number, z: number, ry = 0) {
  const g = new Group()
  g.position.set(x, y, z)
  g.rotation.y = ry
  parent.add(g)
  return g
}

// All signs use +Z as the viewing side, with the origin centred on the print.
export function sheet(parent: Object3D, mat: Material, x: number, y: number, z: number,
    w: number, h: number, ry = 0, rx = 0, rz = 0) {
  const p = new Mesh(new PlaneGeometry(w, h), mat)
  p.position.set(x, y, z)
  p.rotation.set(rx, ry, rz, 'YXZ')
  parent.add(p)
  return p
}
