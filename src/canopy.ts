import { registerBoxCollider } from './navMesh'
import * as T from 'three'
import { block, box, label, paint, random, rod, slab } from './parts'
import { concrete, paving } from './surface'
import { sheet } from './stationArt'
import { columnRows, directionBoard, nameboard, suspendName } from './stationSigns'
import { psdArt, psdRun } from './railsGates'

// Sindorim's Line 1 sheds: teal-blue tubular trusses on round columns under
// Korail-blue corrugated sheeting with a pale fascia.
const teal=paint(0x4a9fba,.5,.3)
const deepBlue=paint(0x2f6ea8,.52,.28)
const iron=paint(0x5d6468,.63,.42)
const galvanized=paint(0x8c9190,.37,.69)
const cream=paint(0xdcdccf,.6,.24)
const web=paint(0xa9aaa0,.68,.29)
const oxide=paint(0x68503f,.89,.24)
const rubber=paint(0x282727,.66,.09)
const milk=paint(0xe0e3dd,.53,.02)
const light=paint(0xe6fcff,.29,.07,6.7)
const header=paint(0xe6e8e4,.45,.22)
const korail=paint(0x0052a4,.45,.2)
const satin=paint(0x898981,.56,.56)
const extinguisher=paint(0xc8261b,.4,.2)
const cautionPaint=paint(0xe0ab26,.5,.08)
const lampX=2.97
const pitch=.051

// The elevated concourse bridges the platforms here. No sheeting, ridge or
// cable trays cross it, and nothing hangs over the escalators beneath.
const roofGap=[-14,4] as const
const roofRuns=[[-50,roofGap[0]],[roofGap[1],50]] as const
const trayRuns=[[-50,-14.5],[10,50]] as const
// Twin-post portals stand in for a centre column beside the three stairs.
const portals=[-17.5,7.5,22.5]
const inGap=(z:number)=>z>roofGap[0] && z<roofGap[1]

function roofingSheet() {
  const roofing=concrete('corrugated_iron',0x2f6ea8,1,.72)
  roofing.color.multiplyScalar(2.1)
  roofing.metalness=.24
  return roofing
}

function column(root:T.Object3D,z:number,fire?:T.Material) {
  slab(root,web,0,.06,z,.56,.12,.56,.022)
  rod(root,teal,0,.1,z,0,3.5,z,.2,18)
  rod(root,deepBlue,0,.12,z,0,.42,z,.207,18)
  rod(root,teal,0,3.34,z,0,3.42,z,.26,18)
  box(root,teal,0,3.5,z,.46,.08,.46)
  for(let i=0;i<4;i++) {
    const a=i*Math.PI/2+Math.PI/4
    rod(root,galvanized,.25*Math.cos(a),.12,z+.25*Math.sin(a),.25*Math.cos(a),.15,z+.25*Math.sin(a),.016,6)
  }
  rod(root,cream,-.11,.12,z-.215,-.11,3.4,z-.215,.02,8)
  for(const y of [.5,1.6,2.8]) box(root,galvanized,-.11,y,z-.215,.06,.025,.06)
  if(!fire)return
  slab(root,extinguisher,0,.62,z-.31,.3,.52,.16,.02)
  sheet(root,fire,0,.62,z-.392,.26,.46,Math.PI)
}

// Planar tube truss across the platform, following the butterfly pitch.
function truss(root:T.Object3D,z:number,reach:number,post:boolean) {
  const y0=3.56, depth=.36, bays=6
  for(const s of [-1,1]) {
    rod(root,teal,0,y0,z,s*reach,y0+reach*pitch,z,.07,10)
    rod(root,teal,0,y0+depth,z,s*reach,y0+depth+reach*pitch,z,.045,8)
    for(let k=0;k<bays;k++) {
      const a=k*reach/bays, b=(k+1)*reach/bays
      rod(root,teal,s*a,y0+a*pitch,z,s*b,y0+depth+b*pitch,z,.02,6)
      rod(root,teal,s*b,y0+b*pitch,z,s*b,y0+depth+b*pitch,z,.016,6)
    }
    if(post) {
      const x=s*(reach+.01)
      rod(root,teal,x,0,z,x,y0+depth+reach*pitch,z,.09,14)
      rod(root,deepBlue,x,.02,z,x,.36,z,.096,14)
      box(root,web,x,.03,z,.26,.06,.26)
      rod(root,teal,x,3.0,z,s*(reach-.62),y0+(reach-.62)*pitch,z,.04,8)
    } else {
      rod(root,teal,0,2.92,z,s*1.05,y0+1.05*pitch,z,.045,8)
    }
  }
}

function lighting(root:T.Group,x:number,z:number,dim:boolean) {
  const top=inGap(z)?3.42:4.04
  for(const s of [-1,1]) {
    rod(root,iron,x,3.325,z+s*1.045,x,top,z+s*1.045,.013)
    box(root,web,x,3.292,z+s*1.045,.19,.1,.033)
  }
  box(root,iron,x,3.291,z,.131,.098,2.717)
  box(root,milk,x,3.237,z,.206,.032,2.73)
  for(const s of [-1,1]) {
    box(root,cream,x+s*.102,3.213,z,.014,.064,2.734,0,0,.32*s)
    for (const t of [-1,1]) {
      const a=x+t*.045
      rod(root,dim&&t<0?milk:light,a,3.198,z+s*.043,a,3.198,z+s*1.313,.021,10)
      for(const l of [.029,1.327]) box(root,cream,a,3.201,z+s*l,.058,.071,.038)
    }
  }
}

function cables(root:T.Group) {
  const rnd=random(46863)
  for(const side of [-1,1]) {
    const x=side*1.307
    // Paired cable trays, cross straps and insulated feeder bundles. They stop
    // short of the concourse and the escalators.
    for(const [from,to] of trayRuns) {
      const mid=(from+to)/2, len=to-from
      for(const t of [-1,1])box(root,iron,x+.181*t,3.321,mid,.022,.112,len)
      for(let i=0;i<5;i++)rod(root,i===3?oxide:rubber,x+.064*(i-2),3.315,from,x+.064*(i-2),3.315,to,.029)
      for(let z=from+.2;z<to;z+=.36)box(root,web,x,3.277,z,.385,.022,.036)
      rod(root,cream,side*.741,3.331,from,side*.741,3.331,to,.051,12)
      rod(root,iron,side*.603,3.337,from,side*.603,3.337,to,.032)
      for(let z=Math.ceil(from/2)*2;z<=to;z+=2) {
        box(root,galvanized,side*.998,3.249,z,1.225,.033,.045)
        for(const tx of [.47,1.565]) rod(root,iron,side*tx,3.235,z,side*tx,3.966,z,.011)
        rod(root,iron,side*.741,3.331,z-.044,side*.741,3.331,z+.046,.065)
      }
    }
    rod(root,rubber,side*3.133,3.416,-50,side*3.133,3.416,50,.015,7)
    rod(root,iron,side*lampX,3.391,-50,side*lampX,3.391,50,.027)
    for(let i=-12;i<12;i++) {
      const z=i*4
      lighting(root,side*lampX,z+2,i===5||i===-5)
      if(i%2!==0)continue
      const hang=.32+rnd()*.13
      if(!trayRuns.some(([from,to])=>z>from && z+1<to))continue
      for(let j=0;j<2;j++) {
        const curve=new T.CatmullRomCurve3([
          new T.Vector3(x,3.341,z+.45),
          new T.Vector3(x+side*.366,3.45,z+.52),
          new T.Vector3(side*2.41,3.69-hang,z+.71+j*.09),
          new T.Vector3(side*3.139,3.446,z+.7)
        ])
        root.add(new T.Mesh(new T.TubeGeometry(curve,11,.01+j*.004,5,false),j?rubber:oxide))
      }
    }
  }
}

// Continuous header box of the platform screen doors: white casing, thin
// Korail-blue stripe and the route strip over each doorway. It hangs from the
// eaves so the sliding doors below carry no load.
function psdHeader(parent:T.Object3D,x:number,side:number,eaveX:number,eaveY:number,length=108) {
  const art=psdArt()
  const inner=-side
  box(parent,header,x,2.4,0,.26,.5,length)
  box(parent,satin,x,2.662,0,.3,.026,length)
  for(const f of [-1,1]) {
    box(parent,korail,x+f*.131,2.19,0,.004,.035,length)
    box(parent,galvanized,x+f*.131,2.622,0,.004,.016,length)
  }
  const strip=art.routes[String(side)]
  for(let i=-10;i<=10;i++) {
    const z=i*5
    sheet(parent,strip,x+inner*.1315,2.43,z,1.7,.17,inner*Math.PI/2)
    // Door-open lamp and service hatch seams.
    box(parent,rubber,x+inner*.131,2.4,z+1.25,.003,.42,.012)
    box(parent,rubber,x+inner*.131,2.4,z-1.25,.003,.42,.012)
    if(i<10) {
      rod(parent,satin,x,2.67,z+2.5,x,eaveY,z+2.5,.02)
      rod(parent,satin,x,eaveY,z+2.5,eaveX,eaveY,z+2.5,.02)
      box(parent,galvanized,x,2.69,z+2.5,.12,.04,.12)
    }
  }
}

export function buildCanopy(root:T.Group) {
  for(const x of [-3.88,3.88])registerBoxCollider(x-.065,x+.065,0,3.3,-54,54)
  const roofing=roofingSheet()
  const fire=label(192,340,c=>{
    c.fillStyle='#c8261b'
    c.fillRect(0,0,192,340)
    c.fillStyle='#ffffff'
    c.textAlign='center'
    c.font='900 62px "Malgun Gothic", "Noto Sans KR", sans-serif'
    c.fillText('소화기',96,84)
    c.font='bold 26px Arial'
    c.fillText('FIRE',96,132)
    c.fillText('EXTINGUISHER',96,164)
    c.fillStyle='#fff3c2'
    c.fillRect(40,196,112,112)
    c.fillStyle='#c8261b'
    c.fillRect(82,212,28,80)
    c.fillRect(66,222,60,16)
  })
  columnRows.forEach((z,i)=>{
    // The collision footprint covers the column and its extinguisher cabinet.
    registerBoxCollider(-.28,.28,0,3.5,z-.4,z+.28)
    block(0,z-.06,.5,.64)
    column(root,z,i%2===0?fire:undefined)
    truss(root,z,4.12,false)
  })
  for(const z of portals) truss(root,z,4.12,true)

  const frames=[...columnRows,...portals].sort((a,b)=>a-b)
  for(const [from,to] of roofRuns) {
    const mid=(from+to)/2, len=to-from
    box(root,teal,0,4.019,mid,.3,.151,len)
    // Keep the lower ridge tube clear of heads at the top of the escalators.
    const low=from===roofGap[1]?from+2:from
    rod(root,teal,0,3.56,low,0,3.56,to,.065,10)
    for(let z=low;z<to-.5;z+=2) {
      rod(root,teal,0,3.56,z,0,3.95,z+1,.018,6)
      rod(root,teal,0,3.95,z+1,0,3.56,z+2,.018,6)
    }
    for(const s of [-1,1]) {
      rod(root,teal,s*2.06,3.665,from,s*2.06,3.665,to,.05,8)
      for(const w of [.28,1.21,2.24,3.27,4.078]) {
        const y=3.907+w*.054
        box(root,teal,w*s,y,mid,.064,.144,len)
        box(root,deepBlue,w*s,y-.08,mid,.138,.024,len)
      }
      // Diagonal rods brace each bay in the plane of the roof.
      const row=frames.filter(z=>z>=from && z<=to)
      const stops=[from,...row.filter(z=>z>from && z<to),to]
      for(let i=0;i<stops.length-1;i++) {
        const a=stops[i], b=stops[i+1]
        if(b-a<3)continue
        rod(root,teal,s*.36,3.9,a,s*3.95,4.085,b,.017)
        rod(root,teal,s*3.95,4.085,a,s*.36,3.9,b,.017)
      }
    }
  }
  for(const s of [-1,1]) {
    for(let i=-25;i<25;i++) {
      const z=i*2+1
      if(inGap(z))continue
      box(root,roofing,s*2.084,4.131,z,4.199,.053,1.995,0,0,pitch*s)
      box(root,teal,s*2.08,4.054,z+1,4.212,.131,.053,0,0,pitch*s)
      box(root,oxide,s*4.124,4.087,z,.156,.055,.054)
    }
    // Fascia and eaves girder run the full length, under the bridge as well.
    box(root,cream,s*4.153,4.061,0,.096,.39,100)
    box(root,teal,s*4.163,3.878,0,.14,.05,100)
    box(root,deepBlue,s*4.111,3.906,0,.018,.012,100)
    psdHeader(root,s*3.9,s,s*4.163,3.878)
  }
  cables(root)
}

// One of the two outer Line 1 platforms. `no` is the platform number shown on
// its boards, and the track it serves lies towards the main island.
function sidePlatform(root:T.Group,x:number,no:'1'|'4') {
  const local=new T.Group()
  local.position.set(x,0,0)
  root.add(local)
  const f=x<0?1:-1
  const granite=concrete('concrete_floor_worn_001',0xe4e2d4,.98,.74,'edge')
  const roofing=roofingSheet()
  paving(local,granite,0,0,7.45,112,2.94)
  box(local,iron,0,-.70,0,7.45,1.36,112)
  for(let i=-28;i<28;i++) {
    const z=i*2+.99
    box(local,i%4===0?web:iron,f*3.708,-.119,z,.066,.229,1.99)
    box(local,oxide,f*3.718,-.416,z,.091,.042,1.99)
    box(local,cautionPaint,f*3.648,.003,z,.075,.007,1.995)
    if(i%2===0) box(local,web,f*3.667,-.804,z,.185,1.33,.326)
  }
  for(const y of [-.33,-.405,-.504])rod(local,rubber,f*3.812,y,-56,f*3.812,y,56,.033)
  // Tactile line and blue safety line on the track side, parapet behind.
  box(local,cautionPaint,f*2.72,0,0,.354,.018,112)
  box(local,korail,f*3.0,.0015,0,.075,.003,112)
  box(local,cream,-f*3.62,.56,0,.16,1.12,112)
  box(local,galvanized,-f*3.62,1.14,0,.2,.05,112)
  for(let z=-54;z<=54;z+=4) {
    rod(local,teal,-f*3.62,1.14,z,-f*3.62,2.2,z,.03)
  }
  for(const y of [1.55,2.2]) rod(local,teal,-f*3.62,y,-54,-f*3.62,y,54,.026)

  box(local,teal,0,3.99,0,.26,.14,99)
  for(const s of [-1,1]) {
    for(let i=-17;i<16;i++) {
      const z=i*3+1.5
      box(local,roofing,s*1.87,4.115,z,3.77,.05,2.99,0,0,pitch*s)
    }
    for(const w of [.3,1.35,2.45,3.55]) box(local,teal,s*w,3.95+w*pitch,0,.06,.13,99)
    box(local,cream,s*3.73,4.12,0,.09,.36,99)
    box(local,teal,s*3.71,3.93,0,.13,.05,99)
  }
  const board=no==='1'
    ? directionBoard('1','영등포 · 소요산 방면','for Yeongdeungpo & Soyosan')
    : directionBoard('4','인천 · 신창 급행 방면','for Incheon & Sinchang Express')
  // Platform 1 trains run towards Yeongdeungpo (-Z); platform 4 towards Guro.
  const toGuro=no==='4'
  const plusX=nameboard(toGuro,!toGuro), minusX=nameboard(toGuro,toGuro)
  // The central columns are on an 8 m grid. Keep the signs between them.
  for (const z of [-44,-28,-12,4,12,28,44]) suspendName(local,z,3.9,plusX,minusX)
  for(let z=-48;z<=48;z+=8) {
    column(local,z)
    truss(local,z,3.66,false)
    for(const s of [-1,1]) {
      box(local,iron,f*2.3,3.42,z+s*2,.162,.215,3.4)
      box(local,light,f*2.3,3.309,z+s*2,.106,.042,3.4)
    }
    if(z%16!==0) {
      box(local,iron,f*1.7,2.74,z,.23,.739,2.24)
      for(const t of [-1,1]) {
        sheet(local,board,f*1.7+t*.118,2.74,z,2.17,.678,t*Math.PI/2)
        rod(local,iron,f*1.7,2.98,z+t*.908,f*1.7,3.75,z+t*.908,.024)
      }
    }
  }
  psdRun(local,f*3.4,f)
  psdHeader(local,f*3.4,f,f*3.71,3.93)
  return local
}

// Platform 1 (west) and platform 4 (east) flank the main island. The west
// group is returned for furnishing; the east one is handed out by platformFour().
let east:T.Group|undefined
export function opposite(root:T.Group) {
  const west=sidePlatform(root,-12.075,'1')
  east=sidePlatform(root,12.075,'4')
  return west
}

export function platformFour() {
  return east
}
