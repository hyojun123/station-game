import * as T from 'three'
import { box, label, paint, random, rod, slab } from './parts'
import { registerFloorObstacle as block, registerBoxCollider, FLOOR_Y } from './navMesh'
import { concrete, paving } from './surface'

export const steel=label(256,256,c=>{
  const rng=random(676)
  c.fillStyle='#a5afb2'
  c.fillRect(0,0,256,256)
  for(let j=0;j<1800;j++){
    c.fillStyle=rng()>.5?'#ffffff19':'#2c374312'
    c.fillRect(rng()*256-40,rng()*256,rng()*117,1)
  }
})
steel.metalness=.67
steel.roughness=.31
export const glass=new T.MeshStandardMaterial({color:0x91cdda,transparent:true,opacity:.21,depthWrite:false,roughness:.18})
export const led=paint(0xfff5dc,.4,0,3.5)
export const green='#00A84D', yellow='#f5c518', navy='#0052A4'
const ink=paint(0x172938)
const prints=new Map<string,T.Material>()

export function board(g:T.Group,x:number,y:number,z:number,w:number,h:number,text:string,bg='#142e45',yaw=0){
  const key=[bg,text,w,h].join("/")
  let mat=prints.get(key)
  if(!mat){
    const W=Math.min(2048,Math.round(180*w/h))
    mat=label(W,180,c=>{
      c.scale(1,1.25)
      c.fillStyle=bg
      c.fillRect(0,0,W,144)
      const light=c.createLinearGradient(0,0,0,144)
      light.addColorStop(0,'#00000055')
      light.addColorStop(.23,'#ffffff17')
      light.addColorStop(.7,'#ffffff04')
      light.addColorStop(1,'#00000044')
      c.fillStyle=light
      c.fillRect(0,0,W,144)
      c.fillStyle=bg===yellow?'#181d23':'white'
      c.textAlign='center'
      c.textBaseline='middle'
      c.font='bold 83px "Malgun Gothic",sans-serif'
      if(h>=1.2){
        // Dusk skyline and river reflection on the cultural campaign posters.
        const rng=random(959)
        for(let u=0;u<W;u+=16){
          const height=10+rng()*46
          c.fillStyle='#17273a70'
          c.fillRect(u,128-height,15,height)
          c.fillStyle='#ffdc8088'
          for(let j=0;j<height-8;j+=7)if(rng()>.52)c.fillRect(u+3,124-j,7,2)
        }
        c.fillStyle='#f7f0dc'
        c.font='bold 48px "Malgun Gothic",sans-serif'
        c.fillText(text,W/2,48,W-64)
        c.fillRect(0,128,W,2)
      }else c.fillText(text,W/2,73,W-42)
    },.55)
    prints.set(key,mat)
  }
  const frame=new T.Group()
  frame.name='station-board'
  frame.position.set(x,y,z)
  frame.rotation.y=yaw
  g.add(frame)
  const top=y+h/2
  const ceiling=h>1?0:y>11.5?13:y>7.5&&y<9?9:y>-2.6&&y<-1.6?-1.55:0
  if(ceiling && ceiling>top){
    for(const side of [-1,1]){
      const dx=side*w*.36
      const end=ceiling-y
      rod(frame,steel,dx,h/2,0,dx,end,0,.017)
      rod(frame,ink,dx,h/2,0,dx,h/2+.08,0,.033)
      box(frame,steel,dx,end-.025,0,.14,.05,.13)
      if(side>0)rod(frame,ink,dx-.03,h/2,0,dx-.03,end,0,.008)
    }
  }
  slab(frame,steel,0,0,0,w+.076,h+.076,.098,.018)
  box(frame,ink,0,0,0,w+.024,h+.024,.102)
  for(const s of [-1,1]){
    const face=new T.Mesh(new T.PlaneGeometry(w,h),mat)
    face.position.z=s*.052
    if(s<0) face.rotation.y=Math.PI
    frame.add(face)
  }
  return frame
}

export function guard(g:T.Group,x:number,y:number,z:number,w:number,d:number){
  registerBoxCollider(x-w/2,x+w/2,y,y+1.11,z-d/2,z+d/2)
  box(g,glass,x,y+.53,z,w,1.06,d).name='station-pane'
  box(g,steel,x,y+1.07,z,w+.03,.065,d+.03).name='station-rail'
  box(g,steel,x,y+.05,z,w+.02,.1,d+.02)
}

// Raw meshes are batched before rendering. Animate one small shared belt
// texture so the splice marks still travel after the meshes have merged.
function rubberBelt(){
  const canvas=document.createElement('canvas')
  canvas.width=512
  canvas.height=8
  const c=canvas.getContext('2d')!
  const map=new T.Texture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.wrapS=T.RepeatWrapping
  const mat=new T.MeshStandardMaterial({map,roughness:.62})
  let previous=-1
  function advance(ms:number){
    const offset=Math.floor(ms*.0256)%128
    if(previous!==offset){
      previous=offset
      c.fillStyle='#191b1c'
      c.fillRect(0,0,512,8)
      for(let i=offset-128;i<512;i+=128){
        c.fillStyle='#454747'
        c.fillRect(i,0,2,8)
        c.fillStyle='#0c0e0e'
        c.fillRect(i+2,0,1,8)
      }
      map.needsUpdate=true
    }
    requestAnimationFrame(advance)
  }
  advance(0)
  return mat
}
let belt:T.MeshStandardMaterial|undefined
let treadMaterial:T.MeshStandardMaterial|undefined
// Local +X always runs from the lower landing to the upper landing.
export function flight(parent:T.Group,x:number,y:number,z:number,yaw:number,run:number,rise:number,width:number){
  const g=new T.Group()
  parent.add(g)
  g.position.set(x,y,z)
  g.rotation.y=yaw
  const tread=treadMaterial??=label(128,1024,c=>{
    c.fillStyle='#adb4b5'
    c.fillRect(0,0,128,1024)
    for(let j=0;j<1024;j+=5){
      c.fillStyle='#464f53'
      c.fillRect(0,j,128,2)
      c.fillStyle='#d9dcd9'
      c.fillRect(0,j+2,128,1)
    }
    c.fillStyle='#e3b931'
    for(const j of [19,990])c.fillRect(0,j,128,15)
  })
  tread.metalness=.58
  tread.roughness=.35
  const count=Math.round(rise/.165), dx=run/count, dy=rise/count
  const pitch=Math.atan2(rise,run), length=Math.hypot(run,rise)
  box(g,ink,run/2,rise/2-.19,0,length,.22,width,0,0,pitch)
  for(let i=0;i<count;i++){
    box(g,tread,(i+.5)*dx,(i+.5)*dy-.1,0,dx,.2,width)
    box(g,paint(0xe9b72e,.54),i*dx+.025,(i+.5)*dy,0,.036,.012,width-.1)
  }
  for(const s of [-1,1]){
    const edge=s*width/2
    const a=x+edge*Math.sin(yaw), b=z+edge*Math.cos(yaw)
    const u=a+run*Math.cos(yaw), v=b-run*Math.sin(yaw)
    registerBoxCollider(Math.min(a,u)-.055,Math.max(a,u)+.055,y,y+rise+1.1,Math.min(b,v)-.055,Math.max(b,v)+.055)
    box(g,glass,run/2,rise/2+.48,edge,length,.88,.055,0,0,pitch).name='station-pane'
    for(let j=.3;j<run;j+=1.1){
      const h=rise*j/run+.27
      rod(g,steel,j,h,edge-.055,j,h,edge+.055,.043)
      rod(g,steel,j,h-.2,edge+s*.045,j,h,edge+s*.045,.022)
    }
    box(g,steel,run/2,rise/2+.08,edge,length,.24,.11,0,0,pitch)
    rod(g,steel,0,1,edge,run,rise+1,edge,.049).name='station-rail'
    box(g,belt??=rubberBelt(),run/2,rise/2+1.05,edge,length,.071,.118,0,0,pitch)
  }
}

const smoke=new T.MeshStandardMaterial({color:0x293d47,transparent:true,opacity:.66,roughness:.16})
function icon(text:string,color:string){
  return label(256,160,c=>{
    c.fillStyle='#102535'
    c.fillRect(0,0,256,160)
    c.fillStyle=color
    c.textAlign='center'
    c.font='bold 98px sans-serif'
    c.fillText(text,128,112,226)
  },.65)
}
const reader=icon('T money','#f2ad46'), arrow=icon('↑','#6af69a'), screen=icon('서울교통공사','#88daf2')

export function services(g:T.Group,f:'2F'|'B1',gx:number,gz:number,x:number,z:number){
  const y=FLOOR_Y[f]
  for(let i=-2;i<=2;i++){
    const lane=gz+i*1.65
    slab(g,steel,gx,y+.47,lane,1.52,.94,.32,.08)
    box(g,ink,gx,y+.95,lane,1.4,.04,.3)
    for(const s of [-1,1]){
      box(g,steel,gx+s*.53,y+.973,lane,.245,.013,.23)
      box(g,reader,gx+s*.53,y+.981,lane,.195,.008,.18)
      if(i*s<2)box(g,smoke,gx+s*.09,y+.62,lane+s*.26,.31,.53,.04)
      box(g,arrow,gx+s*.76,y+.72,lane,.02,.16,.19)
    }
    block(f,gx,lane,1.54,.32,1)
    for(const s of [-1,1])if(i*s<2)block(f,gx+s*.09,lane+s*.26,.31,.04,.89)
  }
  board(g,gx,y+2.8,gz,4,.55,'표 내는 곳 / 개찰구   T-money',undefined,Math.PI/2)
  block(f,x,z,4,2.6,2.8)
  box(g,paint(0xd7c7a9),x,y+.5,z,3.8,1,2.4)
  box(g,glass,x,y+1.73,z,3.7,1.46,2.3).name='station-pane'
  box(g,steel,x,y+1,z,4,.08,2.6)
  box(g,ink,x,y+2.57,z,3.9,.32,2.45)
  for(const s of [-1,1])for(const t of [-1,1])box(g,steel,x+s*1.8,y+1.72,z+t*1.1,.08,1.5,.08)
  for(let j=-18;j<=18;j++)box(g,paint(j%3?0x975d39:0xb88050),x+j*.1,y+.49,z+1.21,.082,.89,.04)
  for(const a of [-.86,.86]){
    box(g,ink,x+a,y+1.24,z+.66,.06,.4,.06)
    slab(g,ink,x+a,y+1.42,z+.66,.62,.39,.065,.02)
    box(g,screen,x+a,y+1.42,z+.697,.58,.35,.01)
  }
  board(g,x,y+2.58,z+1.25,3.8,.46,'ⓘ  고객안내센터   Information','#ae612b')
}

export function lift(g:T.Group,f:'2F'|'B1'|'3F',x:number,z:number){
  const y=FLOOR_Y[f], h=f==='2F'?4.2:3.6
  block(f,x,z,1.94,2.1,h)
  box(g,paint(0x828988,.38,.5),x,y+h/2,z,1.94,h,2)
  for(const s of [-1,1])box(g,steel,x+s*.338,y+1.12,z+1,.665,2.24,.05)
  board(g,x,y+2.55,z+1.05,1.7,.36,'↕  엘리베이터  '+f)
}

// World-aligned paving UVs keep grout continuous across clipped stair openings.
export function granite(){
  const mat=concrete('concrete_floor',0xfff9ef,.46,.27,'floor')
  const rand=random(7401)
  const grain=label(1024,1024,c=>{
    c.fillStyle='#646566'
    c.fillRect(0,0,1024,1024)
    for(let i=0;i<4;i++)for(let j=0;j<4;j++){
      const tone=Math.floor(183+rand()*16)
      c.fillStyle='rgb('+tone+','+tone+','+(tone-3)+')'
      c.fillRect(i*256+1,j*256+1,254,254)
    }
    for(let i=0;i<155000;i++){
      c.fillStyle=rand()<.65?'#302e2a43':'#fffefb80'
      c.fillRect(rand()*1024,rand()*1024,1+rand()*2,1+rand())
    }
  })
  mat.map=grain.map!
  mat.map.wrapS=mat.map.wrapT=T.RepeatWrapping
  return mat
}

const alloy=paint(0x46525c,.36,.63)
function soffit(g:T.Group,x:number,z:number,w:number,d:number){
  box(g,alloy,x,8.99,z,w,.018,d)
  const n=Math.ceil(w/.18)
  for(let i=0;i<n;i++){
    const u=x-w/2+(i+.5)*w/n
    box(g,paint(0xd3d6d3,.42,.32),u,8.93,z,w/n*.79,.104,d)
    if(i%14===6){
      box(g,alloy,u,8.873,z,.23,.042,d-.28)
      box(g,led,u,8.85,z,.143,.013,d-.36)
    }
  }
  for(let v=z-d/2+.6;v<z+d/2;v+=4){
    box(g,steel,x,8.74,v,w,.24,.067)
    for(const h of [8.62,8.85])box(g,steel,x,h,v,w,.026,.22)
    for(let u=x-w/2+1.3;u<x+w/2-.7;u+=6){
      box(g,ink,u,8.856,v-.32,1.24,.04,.36)
      for(let j=-3;j<=3;j++)box(g,steel,u,8.83,v-.32+j*.046,1.2,.025,.019)
    }
  }
}

function seating(g:T.Group,f:'2F'|'3F',x:number,z:number){
  const y=FLOOR_Y[f]
  block(f,x,z,2.45,.66,.92)
  for(const a of [-.95,.95]){
    box(g,steel,x+a,y+.22,z,.09,.44,.5)
    box(g,steel,x+a,y+.63,z-.26,.08,.6,.08)
  }
  for(let j=0;j<6;j++){
    const wood=paint(j%2?0xa86c3f:0xb97a46,.58,0)
    slab(g,wood,x,y+.45,z-.23+j*.097,2.44,.055,.089,.012)
    if(j<4)slab(g,wood,x,y+.61+j*.09,z-.21,2.44,.079,.05,.01)
  }
  for(const s of [-1,1]){
    const u=x+2+s*.26
    block(f,u,z,.51,.51,1)
    slab(g,steel,u,y+.48,z,.51,.96,.51,.045)
    box(g,ink,u,y+.86,z+.26,.39,.135,.013)
    board(g,u,y+.61,z+.29,.42,.15,s>0?'재활용':'일반쓰레기',s>0?green:'#39444b')
  }
}

export function buildSindorimUpper(root:T.Group):T.Group{
  const g=new T.Group()
  g.name='sindorimUpper'
  root.add(g)
  const stone=granite()
  const deck=(x:number,z:number,w:number,d:number,y:number)=>{
    box(g,paint(0xe6ddcd),x,y-.2,z,w,.398,d)
    paving(g,stone,x,z,w,d,4,y)
  }
  seating(g,'2F',-6,2.45)
  seating(g,'2F',12,2.45)
  seating(g,'3F',.5,-12.78)
  board(g,-5,8,-6,4.4,.52,'↑ 3층 문화철도959    1호선 ↓',navy)
  board(g,12,6.93,3.28,3.5,1.3,'서울에서 만나는 예술   문화철도959','#8d503e')
  deck(0,-7.75,35,11.5,5.2)
  for(const s of [-1,1]){
    deck(s*9.475,.75,16.05,5.5,5.2)
    guard(g,s*1.48,5.2,.75,.05,5.5)
    box(g,steel,s*1.49,1.42,8.4,.13,2.84,.14)
    for(let i=0;i<20;i++){
      const a=i*1.75-17.5,b=a+1.75
      const curve=(u:number)=>-5+s*(8.5+.22*Math.cos(u*Math.PI/35))
      const dz=curve(b)-curve(a)
      box(g,glass,a+.875,7.1,(curve(a)+curve(b))/2,Math.hypot(1.75,dz),3.8,.045,0,-Math.atan2(dz,1.75)).name='station-pane'
      const mid=(curve(a)+curve(b))/2
      registerBoxCollider(a,b,5.2,9,mid-.1,mid+.1)
      box(g,alloy,a,7.1,curve(a),i%4?.09:.18,3.85,i%4?.14:.31)
      for(const h of [5.67,7.85])box(g,alloy,a+.875,h,mid,1.76,.092,.125,0,-Math.atan2(dz,1.75))
      box(g,steel,a+.875,5.42,mid,1.75,.44,.09,0,-Math.atan2(dz,1.75))
    }
    box(g,steel,0,4.88,-5+s*8.4,35,.48,.22)
    box(g,steel,0,8.98,-5+s*8.5,35,.19,.55)
    for(const [a,b] of s<0?[[-13.5,-9.5],[-6.5,-.5],[2.5,3.5]]:[[-13.5,-11.5],[-8.5,3.5]]){
      box(g,glass,s*17.5,7.1,(a+b)/2,.05,3.8,b-a).name='station-pane'
      registerBoxCollider(s*17.5-.07,s*17.5+.07,5.2,9,a,b)
      for(const h of [5.67,7.85])box(g,alloy,s*17.5,h,(a+b)/2,.14,.09,b-a)
      for(let j=a+1.65;j<b;j+=1.65)box(g,alloy,s*17.5,7.1,j,.14,3.8,.09)
      for(const z of [a,b])box(g,steel,s*17.5,7.1,z,.14,3.8,.14)
    }
  }
  guard(g,0,5.2,3.5,2.94,.05)
  flight(g,0,0,8.4,Math.PI/2,10.4,5.2,2.7)
  flight(g,-9.6,5.2,-1.5,Math.PI/2,8.4,4.2,2.8)
  services(g,'2F',9,-4,12.5,-9.5)
  for(const x of [6.5,-14.5]){
    lift(g,'2F',x,-11.5)
    lift(g,'3F',x,-11.5)
  }
  for(const [s,z,n] of [[-1,1,4],[-1,-8,5],[1,-10,6]]){
    flight(g,s*27.9,0,z,s>0?Math.PI:0,10.4,5.2,3)
    board(g,s*17,8,z,2.9,.56,n+'번 출구   Exit ↑',yellow,-s*Math.PI/2)
  }
  // Leave the stair void and overlook under the same glazed lantern.
  for(const [x,z,w,d] of [[-15.5,-5,4,17],[12.5,-5,10,17],[-3,1.1,21,4.8],[-12.25,-5.575,2.5,8.55]]){
    box(g,paint(0xdfe5ea),x,9.12,z,w,.24,d)
    soffit(g,x,z,w,d)
  }
  soffit(g,-3,-11.675,21,3.65)
  soffit(g,-.25,-7.425,15.5,4.85)
  deck(-3,-11.675,21,3.65,9.4)
  deck(-.25,-7.425,15.5,4.85,9.4)
  guard(g,-.25,9.4,-5,15.5,.05)
  guard(g,-8,9.4,-7.425,.05,4.85)
  guard(g,-12.25,9.4,-9.85,2.5,.05)
  box(g,glass,-3,13.06,-7.4,21,.12,12.2)
  for(const x of [-13.5,7.5]){
    registerBoxCollider(x-.065,x+.065,9.35,13,-13.5,-1.3)
    box(g,glass,x,11,-7.4,.05,4,12.2).name='station-pane'
    for(let z=-13.5;z<-1;z+=2)box(g,steel,x,11,z,.12,4,.12)
  }
  for(const z of [-13.5,-1.3]){
    registerBoxCollider(-13.5,7.5,9.35,13,z-.06,z+.06)
    box(g,alloy,-3,12,z,21,.09,.12)
  }
  for(let v=-13.4;v<-1.3;v+=3){
    box(g,alloy,-3,12.72,v,21,.09,.1)
    for(let i=0;i<14;i++)rod(g,steel,-13.5+i*1.5,12.7,v,-12+i*1.5,13,v,.036)
  }
  box(g,glass,-3,11,-1.3,21,4,.05).name='station-pane'
  for(let x=-13.5;x<=7.5;x+=1.5){
    box(g,steel,x,12.94,-7.4,.12,.22,12.2)
    box(g,steel,x,11.1,-13.5,.09,3.8,.1)
    if(x<7.5)box(g,glass,x+.75,11.1,-13.5,1.49,3.8,.04).name='station-pane'
    box(g,led,x,12.8,-9,.05,.04,7)
  }
  board(g,-3,12.2,-10,6,.65,'3F  1호선 신도림역 대합실',navy)
  board(g,-4,11,-13.36,5,1.4,'문화철도959   /   ART SPACE','#905340')
  return g
}
