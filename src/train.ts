import * as T from 'three'
import { box, label, paint, rod, slab } from './parts'
import { group, rect, sheet, txt, lineBadge, line1, line2 } from './stationArt'
import { batchScene } from './batch'
import { compressCanvases } from './compress'
import { lightMaterials } from './materials'
import { nose, trainLength, trainSpeed } from './daylight'

const glass=new T.MeshStandardMaterial({
  color:0x1a373b,roughness:.12,metalness:.33,transparent:true,opacity:.56,depthWrite:false
})

// Stainless-steel EMU bodywork. A faint self-illumination stands in for the
// tunnel lighting on the underground set, which runs outside the daylight probes.
function bodywork(lit:number) {
  return {
    silver:paint(0xc1c4c1,.39,.57,lit),
    shade:paint(0x7e8584,.42,.7,lit),
    edge:paint(0xced3cf,.29,.76,lit),
    rubber:paint(0x1b2122,.49,.2,lit),
    enamel:paint(0xe3e1d4,.38,.24,lit),
    dark:paint(0x343536,.59,.54,lit),
    windscreen:paint(0x233238,.16,.55,lit),
    warm:paint(0xfff6df,.46,.07,1.67),
  }
}

type Screens={destination:T.Material,notice:T.Material,number:T.Material}
type Livery=ReturnType<typeof bodywork> & Screens & {
  band:T.Material, stripe:T.Material, front:T.Material, seats:T.Material, cars:number
}

function dots(c:CanvasRenderingContext2D,w:number,h:number) {
  for(let j=0;j<w;j+=4)rect(c,'#0403028c',j,0,1,h)
  for(let j=0;j<h;j+=4)rect(c,'#04030277',0,j,w,1)
}

function priority() {
  return label(256,160,c=>{
    rect(c,'#fffaf2',0,0,256,160)
    rect(c,'#f2a900',0,0,256,60)
    txt(c,'교통약자석',128,32,42,'#1d1d1b',900)
    txt(c,'Priority Seats',128,83,24)
    ;['노','장','임','유'].forEach((who,i)=>{
      rect(c,'#f2a900',18+i*57,105,49,49,7)
      txt(c,who,42+i*57,131,30,'#1d1d1b',900)
    })
  })
}

// Korail Line 1 (311000 series): 급행 용산.
function korailScreens():Screens {
  const destination=label(800,140,c=>{
    rect(c,'#0b1010',0,0,800,140)
    rect(c,'#d92626',11,10,250,120)
    txt(c,'급 행',136,60,74,'white',900)
    txt(c,'Express',136,112,30,'white')
    txt(c,'용  산',478,58,86,'#fff2c9',900)
    txt(c,'Yongsan',478,114,38,'#ffedcc')
    lineBadge(c,'1',716,48,34,line1)
    txt(c,'140',716,112,34,'#9fe7a4',900,'Arial')
    dots(c,800,140)
  },1.65)
  const number=label(256,88,c=>{
    rect(c,'#111517',0,0,256,88)
    txt(c,'K1912',128,46,60,'#fc7d32',900,'Arial')
  },1.65)
  return {destination,notice:priority(),number}
}

// Seoul Metro Line 2 (2000 series): 내선순환, 신도림 → 문래.
function metroScreens():Screens {
  const destination=label(800,140,c=>{
    rect(c,'#0b1010',0,0,800,140)
    rect(c,line2,11,10,284,120)
    txt(c,'내선순환',153,60,60,'white',900)
    txt(c,'Inner Circle',153,112,28,'white')
    txt(c,'신도림 → 문래',548,58,62,'#b9ffbf',900)
    txt(c,'Sindorim → Mullae',548,114,32,'#d8ffdc')
    dots(c,800,140)
  },1.65)
  const number=label(256,88,c=>{
    rect(c,'#111517',0,0,256,88)
    txt(c,'S2234',128,46,60,'#7dff8a',900,'Arial')
  },1.65)
  return {destination,notice:priority(),number}
}

function chassis(g:T.Group,power:boolean,L:Livery) {
  const {dark,shade,silver}=L
  box(g,dark,0,-.126,0,2.69,.284,19.57)
  box(g,shade,0,-.352,.42,2.34,.448,7.13)
  for(const z of [-6.67,6.67]) {
    box(g,dark,0,-.559,z,1.76,.489,3.24)
    for(const k of [-1,1]) {
      const dz=z+k*.99
      rod(g,dark,-.689,-.68,dz,.689,-.68,dz,.416,16)
      rod(g,shade,-.821,-.68,dz,.821,-.68,dz,.18,12)
    }
  }
  slab(g,silver,0,2.496,0,2.849,.46,19.55,.213)
  box(g,shade,0,2.785,0,1.84,.204,4.9)
  box(g,silver,0,2.897,0,1.789,.042,4.64)
  for(let i=-12;i<=12;i++)box(g,dark,0,2.801,i*.176,1.848,.107,.081)
  if(power) {
    box(g,dark,0,2.744,5.72,1.629,.144,1.994)
    for(const s of [-1,1]){
      const x=s*.24
      rod(g,dark,x,2.785,5.34,x,3.43,6.71,.046)
      rod(g,dark,x,3.43,6.71,x,3.935,5.47,.032)
      rod(g,shade,x,3.43,6.71,x,3.924,5.71,.021)
    }
    for(const k of [-1,1])rod(g,dark,-.786,3.97,5.6+k*.129,.786,3.97,5.6+k*.129,.025)
  }
}

// Geometry inside the cars continues behind the tinted sliding windows.
function carriage(g:T.Group,i:number,L:Livery) {
  const {silver,shade,edge,rubber,enamel,dark,windscreen,warm,band,stripe,seats}=L
  // Every third car carries a pantograph.
  chassis(g,i%3===2,L)
  const cab=i===0||i===L.cars-1
  for(const s of [-1,1]) {
    const side=group(g,s*1.426,0,0,s*Math.PI/2)
    box(side,silver,0,.332,0,19.511,.802,.044)
    box(side,silver,0,2.141,0,19.501,.531,.054)
    // Waist band in the line colour over a thin second stripe.
    box(side,band,0,.5,.025,19.52,.17,.011)
    box(side,stripe,0,.385,.025,19.52,.05,.011)
    box(side,band,0,2.348,.031,19.52,.044,.008)
    box(side,edge,0,.032,.047,19.53,.049,.054)
    rod(side,warm,-9.653,2.196,-.754,9.653,2.196,-.754,.037)
    for(const t of [-1,1])box(side,silver,9.132*t,1.288,0,1.244,1.31,.057)
    for(const x of [-7.5,-2.5,2.5,7.5]) {
      box(side,silver,x,1.323,0,2.061,1.22,.058)
      box(side,rubber,x,1.065,.036,1.397,2.075,.038)
      for(const d of [-1,1]) {
        const px=x+.34*d
        box(side,shade,px,1.067,.063,.656,2.034,.029)
        box(side,edge,px,1.062,.08,.638,1.997,.01)
        slab(side,rubber,px,1.362,.095,.463,1.058,.039,.019)
        box(side,windscreen,px,1.36,.119,.402,.976,.015)
        box(side,enamel,px,1.255,.129,.391,.093,.004)
        box(side,band,px,1.257,.132,.381,.026,.003)
        box(side,band,px,.5,.086,.63,.17,.004)
        box(side,stripe,px,.385,.086,.63,.05,.004)
        box(side,shade,px+d*.307,1.057,.087,.024,2,.025)
        box(side,rubber,px+d*.374,.89,.079,.026,.26,.012)
      }
      box(side,dark,x,2.18,.041,.056,.122,.042)
      box(side,paint(0xd47345,.26,.32),x,2.188,.066,.04,.064,.021)
    }
    for(const x of [-5,0,5]) {
      box(side,seats,x,.445,-2.383,3.289,.173,.516)
      box(side,seats,x,.729,-2.574,3.292,.526,.126)
      for(const y of [.749,1.858])box(side,rubber,x,y,.019,3.005,.066,.053)
      for(const d of [-1,1]){
        box(side,glass,x+d*.741,1.306,.032,1.47,1.08,.012)
        box(side,shade,x+d*1.464,1.306,.035,.039,1.124,.051)
        rod(side,edge,x+d*1.487,.343,-.457,x+d*1.487,2.201,-.457,.021)
      }
      box(side,rubber,x,1.298,.048,.051,1.092,.041)
      box(side,edge,x+.004,1.29,.069,.023,1.094,.015)
      box(side,shade,x,1.004,.039,2.93,.024,.022)
      for(let j=-3;j<=3;j++) {
        const dx=x+.386*j
        box(side,enamel,dx,2.033,-.726,.028,.297,.025)
        rod(side,enamel,dx,1.909,-.726,dx-.062,1.808,-.726,.014,5)
        rod(side,enamel,dx,1.909,-.726,dx+.062,1.808,-.726,.014,5)
        box(side,enamel,dx,1.808,-.726,.125,.022,.023)
      }
    }
    sheet(side,L.destination,4.383,2.122,.06,1.39,.244)
    sheet(side,L.notice,-5.963,1.236,.058,.46,.287)
    const plate=label(128,128,c=>{
      rect(c,'#383f42',0,0,128,128)
      txt(c,String(i+1),64,66,95,'#fffff8')
    })
    sheet(side,plate,8.435,1.809,.056,.228,.228)
    if(cab) {
      const end=(i===0?-1:1)*s
      box(side,rubber,end*9.082,1.406,.04,.692,1.268,.042)
      box(side,windscreen,end*9.082,1.418,.067,.642,1.184,.025)
    }
  }
  for(const d of [-1,1]) {
    box(g,shade,0,1.203,d*9.702,2.815,2.435,.079)
    if((i===0 && d===1)||(i===L.cars-1 && d===-1))continue
    box(g,rubber,0,1.028,d*9.862,1.876,2.269,.274)
    for(let j=0;j<3;j++)box(g,dark,0,1.056,d*(9.775+j*.092),1.972,2.367,.045)
  }
  if(cab) noseEnd(g,i===0,L)
}

function noseEnd(g:T.Group,lead:boolean,L:Livery) {
  const {rubber,windscreen,shade,dark,edge,band,stripe,front}=L
  const n=group(g,0,0,lead?9.75:-9.75,lead?0:Math.PI)
  slab(n,front,0,1.273,0,2.88,2.758,.449,.204)
  slab(n,rubber,0,1.564,.175,2.694,2.035,.195,.095)
  slab(n,windscreen,0,1.532,.25,2.543,1.325,.085,.038)
  box(n,shade,0,1.532,.302,.042,1.336,.025)
  box(n,band,0,.47,.231,2.727,.29,.033)
  box(n,stripe,0,.28,.231,2.727,.09,.033)
  box(n,shade,0,-.187,.01,2.564,.388,.272)
  box(n,dark,0,-.184,.198,.698,.457,.262)
  sheet(n,L.destination,.089,2.371,.287,1.428,.246)
  sheet(n,L.number,-.898,.739,.289,.571,.173)
  for(const s of [-1,1]) {
    box(n,lead?paint(0xffefc5,.2,.2,6.3):paint(0xcb2208,.2,.2,3),s*1.012,2.363,.279,.29,.142,.021)
    rod(n,rubber,s*.713,.939,.316,s*.366,1.296,.316,.019)
    box(n,dark,s*.488,1.171,.339,.734,.032,.026,0,0,s*.211)
    box(n,edge,s*.835,-.485,.026,.689,.352,.257,.34)
  }
}

async function consist(L:Livery) {
  const root=new T.Group()
  for(let i=0;i<L.cars;i++)carriage(group(root,0,0,-10-i*20),i,L)
  const cars=await batchScene(root)
  cars.traverse(o=>{
    if(o instanceof T.Mesh) {
      o.castShadow=false
      o.material=o.material.clone()
    }
  })
  return cars
}

// Line 2 timetable on B2: glide in from the Daerim tunnel, dwell at the
// platform, then leave for Mullae. Returns the X of the leading cab.
const metroCycle=58, metroStop=40, metroRun=13, metroDwell=16, metroReach=230
function metroFront(t:number) {
  const u=((t+21)%metroCycle+metroCycle)%metroCycle
  if(u<metroRun) return metroStop-metroReach*(1-u/metroRun)**2
  if(u<metroRun+metroDwell) return metroStop
  const out=(u-metroRun-metroDwell)/metroRun
  return out<1 ? metroStop+metroReach*out**2 : NaN
}

// Drives both sets: the Korail Line 1 express passing on 1F along Z at
// x = -5.99, and the Seoul Metro Line 2 train on B2 along X at z = +5.2.
export async function passingTrain(scene:T.Scene,probes:T.Data3DTexture) {
  const korail=await consist({
    ...bodywork(0),...korailScreens(),
    band:paint(0x0052a4,.44,.24),stripe:paint(0xd92626,.44,.24),front:paint(0x0b3d91,.4,.26),
    seats:paint(0x35508c,.76,0),cars:trainLength/20,
  })
  const metro=await consist({
    ...bodywork(.16),...metroScreens(),
    band:paint(0x00a84d,.44,.24,.2),stripe:paint(0xf2f3ee,.4,.2,.16),front:paint(0xeceee8,.38,.24,.16),
    seats:paint(0x4f8f6a,.76,0,.16),cars:4,
  })
  metro.rotation.y=Math.PI/2
  metro.position.set(-400,-9.6,5.2)
  scene.add(korail,metro)
  await compressCanvases([korail,metro])
  lightMaterials(korail,probes,true)
  lightMaterials(metro,probes,true)
  return (t:number)=>{
    const front=((t+7)%58)*trainSpeed-180
    korail.position.set(-5.99,0,front)
    nose.value=front
    korail.visible=front<trainLength+180
    const x=metroFront(t)
    metro.visible=!Number.isNaN(x)
    if(metro.visible)metro.position.x=x
  }
}
