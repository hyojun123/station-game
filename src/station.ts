import { BufferGeometry, Float32BufferAttribute, Mesh, Vector2, ShapeUtils, type Group, type Material } from 'three'
import { box, block, rod, paint, slab, label, random } from './parts'
import { sheet, group, rect, txt, myeongjo, ink, line1 } from './stationArt'
import { installSigns } from './stationSigns'
import { installVending } from './stationDrinks'
import { platformFour } from './canopy'
import { posters } from './stationPrint'
import { yieldPage } from './startup'

const metal = paint(0x989c9a,.34,.72)
const steel = paint(0x575b59,.55,.53)
const enamel = paint(0xb8b6a9,.52,.31)
const rubber = paint(0x282928,.6,.12)
// Korail benches: blue shells with a pale grey pair at each end.
const ochre = paint(0x2f6ea8,.36,.06)
const amber = paint(0x3b8ba5,.36,.06)
const straw = paint(0xc9ccc6,.42,.06)

function display(parent: Group,z: number, papers: Material[], index: number) {
  if(parent.position.x===0)block(0,z,.55,1.997,2.2)
  const g = group(parent,0,0,z,Math.PI/2)
  box(g,steel,0,1.434,0,1.978,1.462,.125)
  slab(g,metal,0,2.167,0,2.023,.063,.192,.011)
  box(g,steel,0,.688,0,1.976,.039,.156)
  for(const side of [-1,1]) {
    const x=.941*side
    box(g,metal,x,1.076,0,.069,2.152,.16)
    box(g,steel,x,.023,0,.139,.045,.505)
    box(g,metal,x,.108,0,.084,.143,.197)
    for(const dir of [-1,1]) rod(g,metal,x,.045,.19*dir,x,.063,.19*dir,.019,6)
    const face = group(g,0,1.436,.067*side,side===1?0:Math.PI)
    box(face,rubber,0,0,0,1.814,1.395,.024)
    box(face,enamel,0,0,.012,1.793,1.366,.018)
    box(face,metal,0,0,.032,.024,1.371,.023)
    box(face,metal,0,-.661,.027,1.82,.033,.031)
    box(face,metal,0,.661,.027,1.82,.033,.031)
    for(const dir of [-1,1]) {
      const paper = (index + (side > 0 ? 0 : 2) + (dir<0?0:1)) % papers.length
      const cx=dir*.449
      sheet(face,papers[paper],cx,.006,.024,.856,1.205,0,0,.003*side*dir)
      for(const corner of [-1,1]) {
        rod(face,metal,cx+corner*.375,.578,.024,cx+corner*.375,.578,.03,.009,6)
      }
      box(face,steel,cx,.636,.043,.121,.018,.011)
    }
  }
}

// Sweep a closed side profile across a shallow bowl, turning the edges of
// the moulded seat forward along the backrest and up along the cushion.
function shell() {
  const path = [
    [.337,.537], [.37,.552], [.427,.547], [.447,.514], [.451,.447],
    [.422,.244], [.43,.171], [.469,.13], [.525,.128], [.613,.105],
    [.729,.068], [.783,.052], [.799,.031], [.793,.008], [.77,.002],
    [.686,.024], [.568,.065], [.46,.082], [.411,.106], [.384,.179],
    [.39,.373], [.407,.478], [.387,.504], [.328,.508],
  ]
  const columns = [-1,-.962,-.82,-.5,0,.5,.82,.962,1]
  const positions: number[] = [], uv: number[] = [], indices: number[] = []
  for(let i=0; i<path.length; i++) {
    const [y,z]=path[i]
    const back=Math.min(1,Math.max(0,(y-.43)/.13))
    for(let j=0; j<columns.length;j++) {
      const p=columns[j], edge=p**2
      const wobble=(back*.057+(1-back)*.029)*edge
      const lip=Math.abs(p)===1 ? -.012:0
      const w=.239-.022*back-.015*(Math.max(.75,y)-.75)/.05
      positions.push(w*p, y+(wobble+lip)*(1-back)-.028*edge**4*back, z+(wobble+lip)*back-.019*edge**3*(1-back))
      uv.push(p*.5+.5,i/path.length)
      if(j===0) continue
      const a=i*columns.length+j-1
      const b=((i+1)%path.length)*columns.length+j-1
      indices.push(a,a+1,b,b,a+1,b+1)
    }
  }
  // Duplicate the perimeter for a sharp edge and triangulate the curved end caps.
  for (const side of [0,columns.length-1]) {
    const off=positions.length/3
    const outline: Vector2[] = []
    for(let i=0;i<path.length;i++) {
      const p=(i*columns.length+side)*3
      positions.push(positions[p],positions[p+1],positions[p+2])
      uv.push(positions[p+2],positions[p+1])
      outline.push(new Vector2(positions[p+1], positions[p+2]))
    }
    for (const [a,b,c] of ShapeUtils.triangulateShape(outline,[])) {
      if(side===0) indices.push(off+a,off+c,off+b)
      else indices.push(off+a,off+b,off+c)
    }
  }
  const geo=new BufferGeometry()
  geo.setAttribute('position',new Float32BufferAttribute(positions,3))
  geo.setAttribute('uv',new Float32BufferAttribute(uv,2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

function seating(parent: Group, z: number, count: number, seat: BufferGeometry, tint: Material) {
  const length=count*.53
  if(parent.position.x===0)block(0,z,1.28,length+.11,1)
  const g=group(parent,0,0,z,Math.PI/2)
  for(const x of [length*.382,-length*.382]) {
    slab(g,steel,x,.052,0,.104,.098,.955,.024)
    for(const side of [-1,1]) {
      box(g,rubber,x,.016,side*.425,.126,.031,.169)
      rod(g,metal,x,.086,side*.421,x,.112,side*.421,.015,6)
      box(g,steel,x,.211,side*.232,.069,.322,.126,-.225*side)
    }
    box(g,steel,x,.302,0,.067,.072,.988)
  }
  for(const side of [-1,1]) {
    const row=group(g,0,0,side*.041,side<0?Math.PI:0)
    box(row,steel,0,.34,.266,length+.047,.079,.193)
    box(row,metal,0,.342,.373,length+.038,.019,.025)
    for(let i=0;i<count;i++) {
      const x=(i-(count-1)*.5)*.53
      const mesh=new Mesh(seat,i===0||i===count-1?tint:((i+side)%2 ? ochre:amber))
      mesh.position.set(x,0,0)
      row.add(mesh)
      box(row,steel,x,.386,.245,.285,.044,.199)
      for (const sx of [-1,1]) {
        rod(row,metal,x+.135*sx,.68,.056,x+.135*sx,.68,.108,.009)
      }
    }
    for(let i=0;i<=count;i++) {
      if(i!==0 && i!==count && i%2===1) continue
      const x=(i-count*.5)*.53
      box(row,steel,x,.403,.271,.039,.124,.138)
      rod(row,metal,x,.401,.24,x,.608,.129,.019)
      rod(row,metal,x,.421,.309,x,.614,.405,.019)
      slab(row,rubber,x,.618,.266,.05,.045,.355,.02)
    }
  }
}

// A copy of the local paper left on the kiosk counter.
function newspaper(g: Group) {
  const print = label(480,680,c=>{
    rect(c,'#cec7b3',0,0,480,680)
    txt(c,'신도림 신문',240,66,82,ink,900,myeongjo)
    rect(c,ink,18,119,444,3)
    txt(c,'2026년 12월 17일 목요일   구로 · 영등포판',239,148,20)
    rect(c,ink,18,172,444,6)
    rect(c,'#75838a',32,195,197,133)
    rect(c,'#333837',32,275,197,53)
    const rand=random(275)
    for(let i=0;i<32;i++) {
      const n=rand()*80
      rect(c,i%2?'#323736':'#656560',33+i*6,289-n,8,n)
    }
    Array.from('도림천에 봄이 온다').forEach((ch,i)=>txt(c,ch,398,222+i*50,46,ink,700,myeongjo))
    rect(c,line1,244,196,110,30)
    txt(c,'1호선 소식',299,212,19,'#ffffff')
    for(let x=24;x<338;x+=20) {
      for(let y=x<230?356:240;y<645;y+=15) {
        if(rand()>.1) rect(c,'#504a40',x,y,12,rand()*6+4)
      }
    }
  })
  // z = -3.97 is the spot the 2126 pass clears.
  box(g,paint(0xaf9d7e),.83,1.022,-3.97,.165,.014,.22,0,.12,0)
  sheet(g,print,.83,1.031,-3.97,.165,.22,.12,-Math.PI/2)
}

// Furniture on the main island keeps clear of the three stairs:
// z -23 … -11 (north well), -3 … +9.5 (escalators) and +19 … +31 (south well).
const benches=[-44,-36,16.4,36.6,44.6]
const boards=[-51,-29.7,41.5,51]

export async function buildStation(scene: Group,local: Group) {
  const prints = await posters()
  await yieldPage()
  const g = group(scene,0,0,0)
  g.name = '신도림・역설비'
  g.userData.stationProps = true
  installSigns(g)
  await yieldPage()
  installVending(g)
  await yieldPage()
  const seat=shell()
  // Platform 1 (west) and platform 4 (east).
  for(const z of [-44,-20,-4,28,44]) seating(local,z,6,seat,straw)
  for(const [i,z] of [-35,-28,-11,5,12,20,35].entries())display(local,z,prints,i%4)
  const east=platformFour()
  if(east) {
    for(const z of [-36,-12,4,20,36]) seating(east,z,6,seat,straw)
    for(const [i,z] of [-43,-27,-4,12,28,44].entries())display(east,z,prints,(i+2)%4)
  }
  for (const z of benches) seating(g,z,5,seat,straw)
  newspaper(g)
  boards.forEach((z,i)=>display(g,z,prints,(i*3+2)%4))
}
