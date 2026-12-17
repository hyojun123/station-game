import * as T from 'three'
import { box, label, paint, rod, slab } from './parts'
import { registerFloorObstacle as block, FLOOR_Y } from './navMesh'
import { concrete, paving } from './surface'

export const steel=paint(0x9caeb6,.29,.67)
export const glass=new T.MeshStandardMaterial({color:0x91cdda,transparent:true,opacity:.21,depthWrite:false,roughness:.18})
export const led=paint(0xfff5dc,.4,0,3.5)
export const green='#00A84D', yellow='#f5c518', navy='#0052A4'
const ink=paint(0x172938)
const prints=new Map<string,T.Material>()

export function board(g:T.Group,x:number,y:number,z:number,w:number,h:number,text:string,bg='#142e45',yaw=0){
  const key=bg+text
  let mat=prints.get(key)
  if(!mat){
    const W=Math.min(1024,Math.round(144*w/h))
    mat=label(W,144,c=>{
      c.fillStyle=bg
      c.fillRect(0,0,W,144)
      c.fillStyle=bg===yellow?'#181d23':'white'
      c.textAlign='center'
      c.textBaseline='middle'
      c.font='bold 83px "Malgun Gothic",sans-serif'
      c.fillText(text,W/2,73,W-42)
    },.85)
    prints.set(key,mat)
  }
  const frame=new T.Group()
  frame.name='station-board'
  frame.position.set(x,y,z)
  frame.rotation.y=yaw
  g.add(frame)
  const top=y+h/2
  const ceiling=y>11.5?13:y>7.5&&y<9?9:y>-2.6&&y<-1.6?-1.55:0
  if(ceiling && ceiling>top){
    for(const side of [-1,1]){
      const dx=side*w*.36
      box(g,steel,x+dx*Math.cos(yaw),(top+ceiling)/2,z-dx*Math.sin(yaw),.035,ceiling-top,.035)
    }
  }
  box(frame,ink,0,0,0,w+.055,h+.055,.1)
  for(const s of [-1,1]){
    const face=new T.Mesh(new T.PlaneGeometry(w,h),mat)
    face.position.z=s*.052
    if(s<0) face.rotation.y=Math.PI
    frame.add(face)
  }
  return frame
}

export function guard(g:T.Group,x:number,y:number,z:number,w:number,d:number){
  box(g,glass,x,y+.53,z,w,1.06,d).name='station-pane'
  box(g,steel,x,y+1.07,z,w+.03,.065,d+.03).name='station-rail'
  box(g,steel,x,y+.05,z,w+.02,.1,d+.02)
}

// Local +X always runs from the lower landing to the upper landing.
export function flight(parent:T.Group,x:number,y:number,z:number,yaw:number,run:number,rise:number,width:number){
  const g=new T.Group()
  parent.add(g)
  g.position.set(x,y,z)
  g.rotation.y=yaw
  const count=Math.round(rise/.165), dx=run/count, dy=rise/count
  const pitch=Math.atan2(rise,run), length=Math.hypot(run,rise)
  box(g,ink,run/2,rise/2-.19,0,length,.22,width,0,0,pitch)
  for(let i=0;i<count;i++){
    box(g,steel,(i+.5)*dx,(i+.5)*dy-.1,0,dx,.2,width)
    box(g,paint(i%4?0x30efaf:0x45bfff,.35,.1,1.4),i*dx+.025,(i+.5)*dy,0,.036,.012,width-.1)
  }
  for(const s of [-1,1]){
    const edge=s*width/2
    box(g,glass,run/2,rise/2+.48,edge,length,.88,.055,0,0,pitch)
    box(g,steel,run/2,rise/2+.08,edge,length,.24,.11,0,0,pitch)
    rod(g,steel,0,1,edge,run,rise+1,edge,.049).name='station-rail'
    rod(g,ink,0,1.05,edge,run,rise+1.05,edge,.042)
  }
}

export function services(g:T.Group,f:'2F'|'B1',gx:number,gz:number,x:number,z:number){
  const y=FLOOR_Y[f]
  for(let i=-2;i<=2;i++){
    const lane=gz+i*1.65
    slab(g,steel,gx,y+.47,lane,1.52,.94,.32,.08)
    box(g,ink,gx,y+.95,lane,1.4,.04,.3)
    for(const s of [-1,1]){
      box(g,paint(s>0?0x34ffa2:0x36bbff,.4,0,2),gx+s*.53,y+.982,lane,.22,.035,.2)
      box(g,paint(green,.4,0,1),gx+s*.76,y+.72,lane,.02,.09,.22)
    }
    block(f,gx,lane,1.52,.32)
  }
  board(g,gx,y+2.8,gz,4,.55,'표 내는 곳 / 개찰구   T-money',undefined,Math.PI/2)
  block(f,x,z,3.8,2.4)
  box(g,paint(0xd7c7a9),x,y+.5,z,3.8,1,2.4)
  box(g,glass,x,y+1.73,z,3.7,1.46,2.3).name='station-pane'
  box(g,steel,x,y+1,z,4,.08,2.6)
  box(g,ink,x,y+2.57,z,3.9,.32,2.45)
  for(const s of [-1,1])for(const t of [-1,1])box(g,steel,x+s*1.8,y+1.72,z+t*1.1,.08,1.5,.08)
  board(g,x,y+2.58,z+1.25,3.8,.46,'ⓘ  고객안내센터   Information','#ae612b')
}

export function lift(g:T.Group,f:'2F'|'B1'|'3F',x:number,z:number){
  const y=FLOOR_Y[f], h=f==='2F'?4.2:3.6
  block(f,x,z,1.94,2)
  box(g,paint(yellow),x,y+h/2,z,1.94,h,2)
  for(const s of [-1,1])box(g,steel,x+s*.338,y+1.12,z+1,.665,2.24,.05)
  board(g,x,y+2.55,z+1.05,1.7,.36,'↕  엘리베이터  '+f)
}

export function buildSindorimUpper(root:T.Group):T.Group{
  const g=new T.Group()
  g.name='sindorimUpper'
  root.add(g)
  const stone=concrete('concrete_floor',0xfff3d9,.28,.15,'floor')
  const deck=(x:number,z:number,w:number,d:number,y:number)=>{
    box(g,paint(0xe6ddcd),x,y-.2,z,w,.398,d)
    paving(g,stone,x,z,w,d,4,y)
  }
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
      box(g,steel,a,7.1,curve(a),.09,3.85,.14)
    }
    box(g,steel,0,4.88,-5+s*8.4,35,.48,.22)
    box(g,steel,0,8.98,-5+s*8.5,35,.19,.55)
    for(const [a,b] of s<0?[[-13.5,-9.5],[-6.5,-.5],[2.5,3.5]]:[[-13.5,-11.5],[-8.5,3.5]]){
      box(g,glass,s*17.5,7.1,(a+b)/2,.05,3.8,b-a).name='station-pane'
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
    for(let u=x-w/2+1;u<x+w/2;u+=2.5)box(g,led,u,8.96,z,.14,.07,d-.4)
  }
  deck(-3,-11.675,21,3.65,9.4)
  deck(-.25,-7.425,15.5,4.85,9.4)
  guard(g,-.25,9.4,-5,15.5,.05)
  guard(g,-8,9.4,-7.425,.05,4.85)
  guard(g,-12.25,9.4,-9.85,2.5,.05)
  box(g,glass,-3,13.06,-7.4,21,.12,12.2)
  for(const x of [-13.5,7.5]){
    box(g,glass,x,11,-7.4,.05,4,12.2).name='station-pane'
    for(let z=-13.5;z<-1;z+=2)box(g,steel,x,11,z,.12,4,.12)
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
