import * as T from 'three'
import { box, label, paint, random, rod } from './parts'
import { concrete, paving } from './surface'
import { registerFloorObstacle as block, registerBoxCollider } from './navMesh'
import { board, granite, flight, glass, green, guard, led, lift, navy, services, steel, yellow } from './sindorimUpper'

type Rect=[number,number,number,number]
const hall:Rect=[-30,30,-25,10], corridor:Rect=[-5,5,10,33]
const islands:Rect[]=[[-44,44,-4.5,3],[-38,38,-16,-9.2]]
const stairs:Rect[]=[[-19.6,-10,-2.2,.6],[10,19.6,-2.2,.6],[6,15.6,-13.8,-11.2]]
const passage:Rect[]=[[-8.5,-4,-4.2,-2],[4,8.5,-12,-9.8]]
const white=paint(0xe3e7e5,.52,0), charcoal=paint(0x303941)
const line=paint(green,.45,0)

// Clip grid seams and luminaires at the same openings as the slabs.
function panels(g:T.Group,stone:T.Material,y:number,bounds:Rect,holes:Rect[],ceiling=false):void{
  const [a,b,c,d]=bounds
  const [hole,...rest]=holes
  if(hole){
    const l=Math.max(a,hole[0]),r=Math.min(b,hole[1]),t=Math.max(c,hole[2]),u=Math.min(d,hole[3])
    if(l>=r||t>=u)return panels(g,stone,y,bounds,rest,ceiling)
    for(const q of [[a,b,c,t],[a,b,u,d],[a,l,t,u],[r,b,t,u]] as Rect[])
      if(q[1]>q[0]&&q[3]>q[2])panels(g,stone,y,q,rest,ceiling)
    return
  }
  const x=(a+b)/2,z=(c+d)/2,w=b-a,h=d-c
  box(g,white,x,y+(ceiling?.121:-.121),z,w,.24,h)
  if(!ceiling){
    paving(g,stone,x,z,w,h,3,y)
    return
  }
  if(y===-6){
    for(let j=Math.ceil(c*5);j<d*5;j++)box(g,steel,x,y-.033,j/5,w,.065,.055)
  }
  const seam=y-.02
  for(let i=Math.ceil(a);i<b;i++)box(g,steel,i,seam,z,.032,.045,h)
  for(let j=Math.ceil(c);j<d;j++){
    box(g,steel,x,seam,j,w,.045,.032)
    if(j%3===0&&j>c+.2&&j<d-.2){
      box(g,charcoal,x,y-.067,j,w,.052,.365)
      for(const side of [-1,1])box(g,steel,x,y-.107,j+side*.16,w,.07,.041)
      for(let k=a;k<b-.2;k+=2) {
        const span=Math.min(2,b-k)
        box(g,led,k+span/2,y-.103,j,span-.085,.022,.231)
      }
    }
  }
}

function descent(g:T.Group,q:Rect,y:number,rise:number,west:boolean){
  const [l,r,t,u]=q, z=(t+u)/2
  flight(g,west?l:r,y-rise,z,west?0:Math.PI,r-l,rise,u-t)
  for(const edge of [t,u])guard(g,(l+r)/2,y,edge,r-l,.045)
  guard(g,west?l:r,y,z,.045,u-t)
}

const enamel=label(320,832,c=>{
  const rand=random(1784)
  const wash=c.createLinearGradient(0,0,0,832)
  wash.addColorStop(0,'#bdc1c2')
  wash.addColorStop(.08,'#e9eae7')
  wash.addColorStop(.86,'#deded8')
  wash.addColorStop(1,'#8f8b80')
  c.fillStyle=wash
  c.fillRect(0,0,320,832)
  for(let j=0;j<500;j++){
    c.fillStyle='#4d423425'
    c.fillRect(rand()*320,720+rand()*112,rand()*12,rand()*2)
  }
  for(const y of [0,236,505,773]){
    c.fillStyle='#757978'
    c.fillRect(0,y,320,3)
  }
})
const plinth=paint(0x484947,.43,.13)
function wall(g:T.Group,x:number,z:number,w:number,d:number){
  const along=w>d, length=Math.max(w,d), n=Math.ceil(length/1.25)
  registerBoxCollider(x-w/2,x+w/2,-4.8,-1.55,z-d/2,z+d/2)
  for(let i=0;i<n;i++){
    const p=length*((i+.5)/n-.5), span=length/n
    box(g,enamel,x+(along?p:0),-3.175,z+(along?0:p),along?span:w,3.25,along?d:span)
    box(g,steel,x+(along?p-span/2:0),-3.175,z+(along?0:p-span/2),along?.019:w+.012,3.25,along?d+.012:.019)
  }
  box(g,plinth,x,-4.69,z,w+.035,.22,d+.035)
}
function stripe(color:string){
  const rand=random(113)
  return label(256,1024,c=>{
    c.fillStyle=color
    c.fillRect(0,0,256,1024)
    for(let i=0;i<5300;i++){
      c.fillStyle='#bab9b673'
      c.fillRect(rand()*256,rand()*1024,1+rand()*8,rand()*1.4)
    }
  })
}

function transfer(g:T.Group,stone:T.Material){
  panels(g,stone,-4.8,hall,stairs)
  panels(g,stone,-4.8,corridor,[])
  // Keep B1 ceiling slab top (-1.43) cleanly below 1F ballast & rails (-1.10..-1.25).
  panels(g,stone,-1.55,hall,[[-1.45,1.45,-22,-12]],true)
  panels(g,stone,-1.55,corridor,[[-1.45,1.45,20,30]],true)
  stairs.forEach((q,i)=>descent(g,q,-4.8,4.8,i===0))
  wall(g,0,-25,60,.16)
  wall(g,0,33,10,.16)
  for(const s of [-1,1]){
    wall(g,s*17.5,10,25,.16)
    wall(g,s*5,21.5,.16,23)
    lift(g,'B1',s*27,-18)
    for(const x of [6,22])for(const z of [-20,-7,6]){
      block('B1',s*x,z,.85,.85)
      box(g,enamel,s*x,-3.175,z,.82,3.25,.82)
      box(g,line,s*x,-2.2,z,.84,.16,.84)
      box(g,steel,s*x,-4.61,z,.85,.38,.85)
    }
  }
  for(const [s,z,name] of [[1,-6,'1번 출구 (디큐브시티)'],[-1,-13,'2번 출구 (신도림오페라하우스)'],[-1,0,'3번 출구 (테크노마트)']] as const){
    flight(g,30*s,-4.8,z,s===1?0:Math.PI,9.6,4.8,3.6)
    board(g,s*29.5,-2.2,z,4.3,.56,name,yellow,-s*Math.PI/2)
  }
  for(const [s,a,b] of [[1,-25,-7.8],[1,-4.2,10],[-1,-25,-14.8],[-1,-11.2,-1.8],[-1,1.8,10]])
    wall(g,s*30,(a+b)/2,.16,b-a)
  board(g,29.8,-2.6,-11,3,.55,'화장실   Restrooms',navy,-Math.PI/2)
  services(g,'B1',-9,-8,-5,3)
  board(g,0,-2.2,-10,6,.68,'↑ 1호선 갈아타는 곳 (Transfer)',navy)
  board(g,0,-2.2,2,7,.68,'↓ 2호선 승강장 (대림 · 문래 · 까치산)',green)
  board(g,9,-2.2,-23,4,.52,'개방통로   Open Passage')
  board(g,5,-2.18,-17,4,.5,'← 2·3번 출구   1번 출구 →',yellow)
  for(const x of [-23,4,24]){
    box(g,steel,x,-3.55,-24.86,.92,1.56,.14)
    box(g,paint(0xa82120),x,-3.55,-24.77,.84,1.48,.045)
    board(g,x,-3.57,-24.71,.69,.21,'소 화 전','#9d1816')
    rod(g,paint(0xed321e,.33,.1,1),x,-3.05,-24.75,x,-3.05,-24.69,.061)
    box(g,steel,x+.31,-3.8,-24.72,.029,.18,.053)
  }
  for(const x of [-15,13]){
    board(g,x,-3.15,-24.8,4.6,1.65,x<0?'오늘도 서울을 잇다   서울교통공사':'구로에서 만나는 예술   문화철도959',x<0?'#246682':'#ba6141')
  }
  for(const x of [-2,2]){
    const color=x<0?paint(navy):line
    for(const z of [-4,6,15,25])for(const s of [-1,1])
      box(g,color,x+s*.12,-4.772,z,.09,.006,.43,0,-s*.72)
  }
  const route=stripe(green)
  box(g,stripe(navy),-2,-4.79,5,.23,.012,52)
  box(g,route,0,-4.788,-.8,20,.012,.27)
  box(g,route,2,-4.79,9.25,.24,.012,43.5)
  box(g,route,4,-4.79,-12.5,4,.012,.24)
  board(g,-5,-2.05,-24.71,4,.42,'신도림역 이용 및 비상대피 안내도')
  const texture=new T.TextureLoader().load(import.meta.env.BASE_URL+'sindorim-map.jpg')
  texture.colorSpace=T.SRGBColorSpace
  const map=new T.MeshStandardMaterial({map:texture,emissiveMap:texture,emissive:0xffffff,emissiveIntensity:.85})
  box(g,steel,-5,-3.22,-24.83,4.2,2.6,.15)
  const face=new T.Mesh(new T.PlaneGeometry(4,2.1),map)
  box(g,glass,-5,-3.32,-24.723,4.03,2.12,.012)
  face.position.set(-5,-3.32,-24.74)
  g.add(face)
}

function stationPrint(branch:boolean){
  return label(384,544,c=>{
    c.fillStyle=green
    c.fillRect(0,0,384,544)
    c.fillStyle='#fafaf8'
    c.fillRect(7,7,370,530)
    c.fillStyle=green
    c.beginPath()
    c.arc(192,97,56,0,Math.PI*2)
    c.fill()
    c.textAlign='center'
    function row(text:string,y:number,size:number,color='#192025'){
      c.fillStyle=color
      c.font='bold '+size+'px "Malgun Gothic", sans-serif'
      c.fillText(text,192,y,354)
    }
    row('234',117,54,'white')
    row('신도림',247,78)
    row('Sindorim',295,36)
    row('新道林  シンドリム',334,29)
    row(branch?'○ ───→  (234-1)':'(235)  ←── ○ ──→  (233)',392,24)
    row(branch?'도 림 천':'문 래        대 림',450,39)
    row(branch?'Dorimcheon':'Mullae          Daerim',489,21,'#51595e')
  },.48)
}

const tile=label(256,1024,c=>{
    c.fillStyle='#787874'
    c.fillRect(0,0,256,1024)
    c.fillStyle='#faf9f3'
    for(let i=0;i<26;i++)for(let j=-1;j<3;j++)c.fillRect(j*96+i%2*48,i*40,93,37)
  })

function platforms(g:T.Group,stone:T.Material){
  const evacArrowMat=label(512,96,c=>{
    c.fillStyle=green
    c.fillRect(0,0,512,96)
    c.fillStyle='white'
    c.textAlign='center'
    c.textBaseline='middle'
    c.font='bold 54px "Malgun Gothic",sans-serif'
    c.fillText('← 비상대피경로',256,50,480)
  },.32)
  for(const [i,q] of islands.entries()){
    panels(g,stone,-9.6,q,[passage[i]])
    descent(g,passage[i],-9.6,2.2,i===1)
    const sign=stationPrint(i===1), z=i?-12.6:-.75
    for(const x of i?[-33,-24,-15,-6,1,21,30,36]:[-40,-31,-23,-3,5,23,31,40]){
      block('B2',x,z,.98,.98)
      box(g,tile,x,-7.8,z,.94,3.6,.94)
      box(g,plinth,x,-9.47,z,.98,.26,.98)
      for(const s of [-1,1])for(const t of [-1,1])
        box(g,steel,x+s*.46,-7.8,z+t*.46,.052,3.6,.052)
      for(let k=0;k<4;k++){
        const face=new T.Mesh(new T.PlaneGeometry(.86,1.22),sign)
        face.rotation.y=k*Math.PI/2
        face.position.set(x+.482*Math.sin(face.rotation.y),-8,z+.482*Math.cos(face.rotation.y))
        const a=Math.sin(face.rotation.y), b=Math.cos(face.rotation.y)
        box(g,steel,x+.474*a,-8,z+.474*b,.91,1.27,.012,0,face.rotation.y)
        box(g,glass,x+.49*a,-8,z+.49*b,.87,1.23,.008,0,face.rotation.y)
        g.add(face)
      }
    }
    for(const s of [-1,1]){
      const edge=s<0?q[2]+.15:q[3]-.15
      registerBoxCollider(q[0],q[1],-9.6,-6,edge-.075,edge+.075)
      block('B2',s*q[1],z,.09,q[3]-q[2])
      const count=i?19:22
      const text=i?(s<0?'3번 승강장 까치산 방면':'4번 승강장 외선 신도림 시발'):'대림 ← 신도림 → 문래'
      for(let k=0;k<count;k++){
        const x=q[0]+2+4*k
        box(g,glass,x,-8.16,edge,3.97,2.88,.056).name='station-pane'
        for(const dx of [-2,-.91,0,.91])box(g,steel,x+dx,-8.16,edge,dx===-2?.13:.047,2.88,.11)
        for(const dx of [-.86,0,.86])box(g,paint(0x14181b),x+dx,-8.16,edge,.032,2.88,.122)
        box(g,paint(0x42ef94,.3,0,1.5),x,-6.78,edge,.21,.04,.14)
        box(g,charcoal,x,-6.36,edge,4,.72,.19)
        box(g,steel,x,-9.48,edge,4,.24,.14)
        box(g,line,x,-8.26,edge,4,.115,.083)
        const arrival=k%5===2
        board(g,x,-6.39,edge-s*.15,3.25,.41,arrival?'열차 도착 안내   •   진입 중':text,arrival?'#192426':green)
        for(const side of [-1,1])for(const t of [-1,1])
          box(g,paint(0xf7efc6),x+side*.22,-8.26+t*.017,edge,.074,.015,.092,0,0,t*side*.55)
        if((i&&s===1&&x>2&&x<11)||(!i&&s===-1&&x>=-10&&x<=-2))continue
        box(g,paint(yellow),x,-9.58,edge-s*.56,3.98,.027,.31)
        for(const offset of [-.09,0,.09])box(g,paint(0xe1a717),x,-9.56,edge-s*(.56+offset),3.94,.015,.032)
        if(k%3===1){
          const arrow=new T.Mesh(new T.PlaneGeometry(1.85,.34),evacArrowMat)
          arrow.position.set(x,-9.592,edge-s*1.07)
          arrow.rotation.x=-Math.PI/2
          g.add(arrow)
        }
      }
    }
  }
}

function tunnels(g:T.Group){
  const dark=paint(0x0b0e10,.92,0)
  const lining=concrete('concrete_floor_worn_001',0x494b4e,.86,.64)
  for(const z of [7.8,-20.8]){
    const side=Math.sign(z)
    box(g,lining,0,-8.55,z,140,5.1,.32)
    for(const y of [-8.5,-8.7,-9.04])rod(g,steel,-60,y,z-side*.25,60,y,z-side*.25,.045)
    for(const x of [-39,39]){
      box(g,dark,x,-7.6,z-side*.32,.4,.97,.24)
      for(const j of [-1,1])rod(g,paint(j>0?0xff2a09:0x153829,.4,0,j>0?2:0),x,-7.6+j*.2,z-side*.45,x,-7.6+j*.2,z-side*.5,.1)
    }
  }
  // Solid end walls behind the two B2 platforms only; leave open tunnel portals along the 3 tracks!
  for(const s of [-1,1]){
    for(const [z,w] of [[-.75,7.5],[-12.6,6.8]]){
      box(g,charcoal,s*45.7,-8.55,z,.6,5.1,w)
      box(g,steel,s*(w===7.5?44:38),-8,z,.09,3.2,w)
    }
  }
  for(const z of [-18.2,-6.7,5.2]){
    const bridge=z===-6.7
    // Deep dark tunnel sleeves beyond x=+-46 so the Line 2 train glides out of real portals.
    for(const s of [-1,1]){
      box(g,dark,s*59,-6.1,z,26,.25,5.1)
      box(g,dark,s*59,-11.05,z,26,.2,5.1)
      for(const side of [-1,1])box(g,dark,s*59,-8.55,z+side*2.55,26,5.1,.18)
      const start=bridge?4:0
      const railStart=bridge?12:0
      box(g,dark,s*(46+start)/2,-11.05,z,46-start,.2,5)
      for(const side of [-1,1]){
        const axis=z+side*.718
        // Top of rail at y = -10.70 to match Line 2 train wheels (train y = -9.6, wheel bottom -1.10).
        box(g,steel,s*(59+railStart)/2,-10.77,axis,59-railStart,.14,.09)
        if(bridge)box(g,steel,s*8,-10.25,axis,Math.hypot(8,1.04),.1,.09,0,0,-s*Math.atan(1.04/8))
      }
      box(g,charcoal,s*45.7,-6.34,z,.6,.68,5)
      for(let j=start+.4;j<46;j+=.8){
        const offset=bridge?Math.max(0,12-j)*1.04/8:0
        box(g,charcoal,s*j,-10.92+offset/2,z,.21,.16+offset,2.8)
      }
    }
    if(bridge){
      for(const s of [-1,1])box(g,steel,0,-9.73,z+s*.718,8,.1,.09)
    }
  }
}

export function buildSindorimUnderground(root:T.Group):T.Group{
  const g=new T.Group()
  root.add(g)
  g.name='sindorimUnderground'
  const stone=granite()
  transfer(g,stone)
  platforms(g,stone)
  panels(g,stone,-6,[-46,46,-20.8,7.8],stairs,true)
  tunnels(g)
  panels(g,stone,-11.8,[-4,4,-12,-2],[])
  box(g,charcoal,0,-9.825,-7,8,.15,10)
  const ceramic=label(1024,256,c=>{
    c.fillStyle='#797c7c'
    c.fillRect(0,0,1024,256)
    for(let i=0;i<13;i++)for(let j=-1;j<26;j++){
      c.fillStyle=(i+j)%5?'#edece6':'#e1e3df'
      c.fillRect(j*40+i%2*20,i*20,39,19)
    }
  })
  for(const z of [-12,-2]){
    box(g,ceramic,0,-10.85,z,8,1.9,.07)
    registerBoxCollider(-4,4,-11.8,-9.9,z-.035,z+.035)
  }
  for(const s of [-1,1]){
    const z=s<0?-8.1:-5.9
    registerBoxCollider(s*4-.03,s*4+.03,-11.8,-9.9,z-3.9,z+3.9)
    for(const h of [-11.17,-10.92])rod(g,steel,s*3.87,h,z-3.9,s*3.87,h,z+3.9,.028)
    for(let j=-3;j<=3;j++)rod(g,steel,s*3.87,-10.92,z+j,s*4,-10.92,z+j,.017)
    box(g,charcoal,s*2,-9.902,-7,.25,.047,9.9)
    box(g,ceramic,s*4,-10.85,z,.06,1.9,7.8)
    box(g,line,s*3.96,-11.32,z,.04,.13,7.8)
    box(g,led,s*2,-9.93,-7,.14,.04,9.8)
    board(g,s*3.89,-10.48,z,5.2,.48,'← 본선(1·2번) / 도림천·까치산(3·4번) →',green,-s*Math.PI/2)
  }
  for(const [a,b,c,d] of passage){
    for(const z of [c,d]){
      registerBoxCollider(a,b,-11.8,-9.9,z-.02,z+.02)
      box(g,ceramic,(a+b)/2,-10.85,z,b-a,1.9,.04)
    }
  }
  return g
}


