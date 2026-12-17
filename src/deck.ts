import { registerBoxCollider } from './navMesh'
import * as T from 'three'
import { ball, block, box, label, paint, random, rod } from './parts'
import { concrete, paving } from './surface'

const steel=paint(0x999997,.3,.78)
const offwhite=paint(0xdddacb)
const black=paint(0x242728)
const oxide=paint(0x4e463c,.84,.21)
const caution=paint(0xe9b229,.61,.08)
const korail=paint(0x0052a4,.52,.1)
const riser=paint(0x6f716d,.82,.04)
const stringer=paint(0xb9bcb8,.6,.12)
const tau=Math.PI*2
const korean='"Malgun Gothic", "Noto Sans KR", "Apple SD Gothic Neo", sans-serif'

// Two open wells descend to the B1 transfer concourse. `mouth` is the top
// step at platform level and `dir` the direction of descent along Z.
export const stairWells=[{mouth:-12,dir:-1},{mouth:20,dir:1}] as const
const wellHalf=1.45, wellRun=10, drop=4.8
// Tactile guidance leads to both wells and to the foot of the escalators.
const mouths=[[-12,1],[20,-1],[8.4,1]] as const

function inWell(x:number,z:number,pad=0) {
  return Math.abs(x)<wellHalf+pad && stairWells.some(({mouth,dir})=>{
    const d=(z-mouth)*dir
    return d>-pad && d<wellRun+pad
  })
}

function tactile(root:T.Group) {
  const rnd=random(121)
  const tileMats=[0xe0ab26,0xd19a1b,0xdaa418,0xe6af25,0xeab334].map(c=>paint(c,.5,.08))
  const stud=new T.CylinderGeometry(.0105,.013,.0055,10)
  const surface=paint(0xf7be36,.41,.12)
  // A single 108 m bounding sphere kept every stud on both edges in view.
  // Short independent rows allow regular frustum culling in all three views.
  const row=()=>new T.InstancedMesh(stud,surface,40*25)
  let studs=row()
  let count=0
  const flush=()=>{
    studs.count=count
    studs.userData.studs=true
    root.add(studs)
    studs=row()
    count=0
  }
  const matrix=new T.Matrix4()
  const plate=(x:number,z:number) => {
    if(count===studs.instanceMatrix.count)flush()
    box(root,tileMats[Math.floor(rnd()*5)],x,.002,z,.298,.01,.298)
    for(let a=-2;a<=2;a++) for(let b=-2;b<=2;b++)
      studs.setMatrixAt(count++,matrix.makeTranslation(x+a*.054,.0097,z+b*.054))
  }
  for(const sign of [-1,1]) {
    for(let i=0;i<360;i++) {
      const z=-53.85+i*.3
      plate(3.18*sign,z)
      box(root,tileMats[i%4],2.997*sign,.002,z,.062,.01,.298)
      box(root,tileMats[i%4],2.992*sign,.009,z,.028,.005,.278)
    }
    flush()
  }
  // Bar tiles run from each edge strip to the stair mouths, ending in a
  // warning field of studs across the top step.
  for(const [mouth,out] of mouths) {
    const z=mouth+out*.45
    for(const sign of [-1,1]) {
      for(let i=0;i<5;i++) {
        const x=sign*(1.637+.295*i)
        box(root,tileMats[0],x,.002,z,.293,.01,.298)
        for(let j=-2;j<2;j++) box(root,tileMats[4],x,.009,z+.033+j*.069,.271,.005,.034)
      }
    }
    for(const dz of [.45,.75]) for(let i=-4;i<=4;i++) plate(i*.3,mouth+out*dz)
    flush()
  }
}

function markings(root:T.Group) {
  const rand=random(3978)
  function stamp(text:string) {
    return label(768,224,c=>{
      c.fillStyle='#e6e8ea'
      c.fillRect(0,0,768,224)
      c.fillStyle='#0052a4'
      c.fillRect(7,7,754,210)
      c.fillStyle='#f4f6f8'
      c.textAlign='center'
      c.font='900 92px '+korean
      c.fillText(text,384,112)
      c.font='bold 52px Arial'
      c.fillText('Boarding',384,184)
      c.globalCompositeOperation='destination-out'
      for(let i=0;i<12500;i++) c.fillRect(rand()*768,rand()*224,rand()**4*5,rand()*3)
      for(let i=0;i<140;i++) c.fillRect(rand()*768,rand()*224,rand()*47,rand()*2)
    })
  }
  const arrow=label(128,128,c=>{
    c.fillStyle='#fff5da'
    c.beginPath()
    c.moveTo(64,6)
    c.lineTo(125,67)
    c.lineTo(91,67)
    c.lineTo(91,120)
    c.lineTo(37,120)
    c.lineTo(37,67)
    c.lineTo(3,67)
    c.closePath()
    c.fill()
    c.globalCompositeOperation='destination-out'
    for(let i=0;i<2400;i++)c.fillRect(rand()*128,rand()*128,rand()*3,rand()*2)
  })
  // Yellow "mind the gap" footprint band in front of each pair of doors.
  const gap=label(768,160,c=>{
    c.fillStyle='#f6c21c'
    c.fillRect(0,0,768,160)
    c.fillStyle='#1b1c1c'
    c.textAlign='center'
    c.font='900 74px '+korean
    c.fillText('발빠짐 주의',384,82)
    c.font='bold 40px Arial'
    c.fillText('WATCH YOUR STEP',384,138)
    c.globalCompositeOperation='destination-out'
    for(let i=0;i<7000;i++) c.fillRect(rand()*768,rand()*160,rand()**4*5,rand()*3)
  })
  const mark=stamp('승차위치')
  for(const m of [mark,arrow,gap]) {
    m.transparent=true
    m.depthWrite=false
    m.opacity=.8
    m.roughness=.82
  }
  for(const s of [-1,1]) {
    for(let z=-50;z<=50;z+=5) {
      const prints=[[mark,0,.62,.18,2.766],[arrow,-.54,.17,.17,2.766],[arrow,.54,.17,.17,2.766],[gap,0,.84,.175,3.56]] as const
      for(const [mat,d,w,h,x] of prints) {
        const p=new T.Mesh(new T.PlaneGeometry(w,h),mat)
        p.position.set(s*x,.002,z+d)
        p.rotation.set(-Math.PI/2,0,-s*Math.PI/2)
        root.add(p)
      }
      for (const d of [-.74,.74]) {
        box(root,offwhite,s*2.49,.001,z+d,.72,.001,.035)
        box(root,offwhite,s*2.05,.001,z+d,.078,.001,.035)
      }
    }
  }
}

// Concrete flight with yellow and black nosings, twin steel handrails on
// each side, a centre rail, and a guard around the opening in the platform.
function stairwell(root:T.Group,mouth:number,dir:number) {
  const tread=concrete('concrete_floor_worn_001',0xc1c1ba,.71,.56)
  const steps=30, going=wellRun/steps, rise=drop/steps
  const at=(d:number)=>mouth+dir*d
  const fall=(d:number)=>-drop*d/wellRun
  for(let i=0;i<steps;i++) {
    const y=-rise*(i+1), z=at((i+.5)*going)
    box(root,tread,0,y-.02,z,2*wellHalf,.04,going)
    box(root,riser,0,y-.3,z,2*wellHalf,.52,going)
    // Nosing on the leading edge of each tread.
    const lip=z+dir*(going/2-.035)
    box(root,steel,0,y+.002,lip-dir*.03,2*wellHalf-.02,.008,.05)
    box(root,caution,0,y+.004,lip,2*wellHalf-.02,.01,.045)
    for(const offset of [.045,.062,.079])
      box(root,black,0,y+.007,lip-dir*offset,2*wellHalf-.02,.004,.007)
  }
  // Stringer and solid balustrade follow the pitch below platform level as
  // one raked panel a side. Thirty separate posts, one per step, left the top
  // edge and the soffit as a row of teeth.
  const rail=.95, soffit=.72
  const level=(rail+.02)*wellRun/drop, foot=(drop-soffit)*wellRun/drop
  const panel=new T.Shape()
    .moveTo(0,-.02).lineTo(level,-.02).lineTo(wellRun,rail-drop)
    .lineTo(wellRun,-drop).lineTo(foot,-drop).lineTo(0,-soffit).closePath()
  const raked=new T.ExtrudeGeometry(panel,{depth:.1,bevelEnabled:false})
  for(const s of [-1,1]) {
    // The profile runs along the descent; its thickness lies across the well.
    const side=new T.Mesh(raked,stringer)
    side.rotation.y=-dir*Math.PI/2
    side.position.set(s*(wellHalf+.04)+dir*.05,0,mouth)
    root.add(side)
  }
  for(const s of [-1,1]) {
    const x=s*(wellHalf+.03)
    // Guard along the long sides of the opening.
    box(root,steel,x,.06,at(wellRun/2+.075),.07,.12,wellRun+.15)
    for(let i=0;i<=10;i++) {
      const z=at(i*1.015)
      rod(root,steel,x,.04,z,x,1.12,z,.028)
      if(i<10) box(root,offwhite,x,.56,at(i*1.015+.5075),.022,.78,.94)
    }
    for(const y of [.98,1.12]) rod(root,steel,x,y,at(-.02),x,y,at(wellRun+.15),.034,12)
    // Wall-side handrails, doubled for children.
    const hx=s*(wellHalf-.09)
    for(const h of [.62,.9]) {
      rod(root,steel,hx,h,at(.25),hx,fall(wellRun)+h,at(wellRun),.024,12)
      rod(root,steel,hx,h,at(.25),hx,h,at(-.05),.024,12)
    }
    for(let i=0;i<=5;i++) {
      const d=.3+i*1.92
      const y=fall(Math.max(0,d-.25))
      rod(root,steel,hx,y+.62,at(d),hx+s*.09,y+.62,at(d),.014)
      rod(root,steel,hx,y+.9,at(d),hx+s*.09,y+.9,at(d),.014)
    }
    registerBoxCollider(x-.05,x+.05,-drop,1.12,mouth,at(wellRun+.15))
    block(x,at(wellRun/2+.05),.06,wellRun-.1,1.12)
  }
  registerBoxCollider(-.027,.027,-drop,.93,at(.6),at(wellRun))
  // Centre rail on slender posts splits the up and down streams.
  rod(root,steel,0,.9,at(.6),0,fall(wellRun)+.9,at(wellRun),.026,12)
  rod(root,steel,0,0,at(.6),0,.9,at(.6),.026,12)
  for(let i=1;i<=5;i++) {
    const d=.6+i*1.88
    const y=fall(d)
    rod(root,steel,0,y-.1,at(d),0,y+.9,at(d),.02)
  }
  // Closed end of the opening.
  const back=at(wellRun+.15)
  box(root,steel,0,.06,back,2*wellHalf+.13,.12,.07)
  for(let i=-3;i<=3;i++) {
    rod(root,steel,i*.493,.04,back,i*.493,1.12,back,.028)
    if(i<3) box(root,offwhite,i*.493+.2465,.56,back,.42,.78,.022)
  }
  for(const y of [.98,1.12]) rod(root,steel,-wellHalf-.03,y,back,wellHalf+.03,y,back,.034,12)
  block(0,at(wellRun+.19),2*wellHalf+.12,.08,1.12)
}

function ends(root:T.Group) {
  for(const z of [-53.7,53.7])registerBoxCollider(-4,4,0,1.6,z-.075,z+.075)
  const stop=label(512,256,c=>{
    c.fillStyle='#e8e6d9'
    c.fillRect(0,0,512,256)
    c.fillStyle='#b42e17'
    c.fillRect(6,6,500,156)
    c.fillStyle='white'
    c.textAlign='center'
    c.font='900 104px '+korean
    c.fillText('출입금지',256,122)
    c.fillStyle='#252525'
    c.font='bold 49px Arial'
    c.fillText('NO ENTRY',256,225)
  })
  for(const s of [-1,1]) {
    const z=s*53.72
    for(let i=-4;i<=4;i++) {
      rod(root,steel,i,0,z,i,1.25,z,.043,12)
      box(root,oxide,i,.04,z,.21,.08,.19)
    }
    for(let j=0;j<=3;j++) rod(root,steel,-4,.163+j*.36,z,4,.163+j*.36,z,.036,12)
    for(let j=-31;j<=31;j++) rod(root,steel,j*.125,.14,z,j*.125,1.22,z,.012,6)
    for(const x of [-2.5,.5,2.5]) box(root,stop,x,.858,z,.68,.34,.12)
  }
}

// Debris collects at posts and drainage channels, more rarely on the footway.
function traces(root:T.Group) {
  const rnd=random(7530)
  const colors=[0x946336,0xad7e35,0x6d5832,0x978448].map(c=>paint(c,.78,0))
  const leaf=new T.Shape()
  leaf.moveTo(-.03,0)
  leaf.lineTo(-.011,.012)
  leaf.lineTo(.014,.01)
  leaf.lineTo(.045,-.001)
  leaf.lineTo(0,-.013)
  leaf.closePath()
  const geo=new T.ShapeGeometry(leaf)
  for(let i=0;i<285;i++) {
    const x=(rnd()<.5?-1:1)*(rnd()<.75?3.47+rnd()*.16:.32+rnd()*2.5)
    const spin=rnd()*tau, z=rnd()*105-52, size=.32+rnd()*.95
    if(inWell(x,z,.12))continue
    const m=new T.Mesh(geo,colors[i%4])
    m.rotation.set(-1.54,0,spin)
    m.position.set(x,.003,z)
    m.scale.setScalar(size)
    root.add(m)
  }
  // A paper Korail ticket and two single-journey cards dropped by the stairs.
  const ticket=label(320,170,c=>{
    c.fillStyle='#e9d9b8'
    c.fillRect(0,0,320,170)
    c.fillStyle='#0052a4'
    c.fillRect(0,0,320,34)
    c.fillStyle='#ffffff'
    c.font='bold 22px '+korean
    c.fillText('KORAIL  승차권',14,25)
    c.fillStyle='#35302b'
    c.font='bold 32px '+korean
    c.fillText('신도림 → 서울역',20,84)
    c.font='bold 30px '+korean
    c.fillText('1,400원',20,126)
    c.font='17px '+korean
    c.fillText('발매당일 1회에 한하여 유효',20,156)
  })
  const card=label(320,200,c=>{
    c.fillStyle='#f39a1e'
    c.fillRect(0,0,320,200)
    c.fillStyle='#fff6e2'
    c.fillRect(0,128,320,72)
    c.fillStyle='#ffffff'
    c.font='900 44px '+korean
    c.fillText('1회용 교통카드',14,62)
    c.font='bold 22px Arial'
    c.fillText('Single Journey Ticket',16,102)
    c.fillStyle='#5c3a10'
    c.font='bold 20px '+korean
    c.fillText('보증금 500원 · 하차 후 환급',16,172)
  })
  const drops=[[ticket,.51,12.9,.046,-.57],[card,-1.196,-9.6,.054,.9],[card,2.81,25.6,.054,-.21]] as const
  for(const [print,x,z,h,turn] of drops) {
    box(root,print,x,.002,z,.086,h,.001,-Math.PI/2,0,turn)
    ball(root,black,x+.019,.003,z+.002,.0016,.0007,.0016)
  }
}

export function buildDeck(root:T.Group) {
  const base=concrete('concrete_floor',0x747b84,.92,.8)
  // Green non-slip tiles down the middle, grey granite either side.
  const green=concrete('concrete_floor',0x8fbfac,.74,.6,'floor')
  green.color.multiplyScalar(1.75)
  const granite=concrete('concrete_floor',0xc9d2dc,.68,.6,'floor')
  const edge=concrete('concrete_floor_worn_001',0xffffff,1.18,.74,'edge')
  edge.color.multiplyScalar(2.35)
  const mid=2
  // Platform slab in five lengths, the two at the stairs split around the well.
  const breaks=[-54,-22,-12,20,30,54]
  for(let i=0;i<5;i++) {
    const from=breaks[i], to=breaks[i+1]
    const z=(from+to)/2, d=to-from
    if(i%2===0) {
      box(root,base,0,-.70,z,8.5,1.36,d)
      paving(root,green,0,z,mid*2,d,3.54)
      for(const s of [-1,1]) paving(root,granite,s*(mid+2.97)/2,z,2.97-mid,d,3.54)
    } else {
      for(const s of [-1,1]) {
        box(root,base,s*(wellHalf+4.25)/2,-.70,z,4.25-wellHalf,1.36,d)
        paving(root,green,s*(wellHalf+mid)/2,z,mid-wellHalf,d,3.54)
        paving(root,granite,s*(mid+2.97)/2,z,2.97-mid,d,3.54)
      }
    }
  }
  for(const s of [-1,1]) {
    paving(root,edge,s*3.61,0,1.28,108,2.32)
    for(const z of [-41.25,-28,-11.97,3.8,18.01,38.4,49]) {
      box(root,oxide,s*2.485,.0008,z,.96,.001,.013)
    }
    // Stainless border between the green and the granite courses.
    box(root,steel,s*mid,.0012,0,.018,.002,108)
    box(root,black,s*3.58,.001,0,.052,.002,108)
    // Korail blue safety line behind the screen doors, caution nosing at the edge.
    box(root,korail,s*3.46,.0022,0,.075,.003,108)
    box(root,caution,s*4.127,.003,0,.077,.005,108)
    box(root,steel,s*4.22,.002,0,.047,.005,108)
    for(let i=-53;i<54;i++) {
      for(const d of [-.017,.017]) box(root,steel,s*3.58+d,.003,i+.5,.009,.007,.998)
      for(let j=0;j<16;j++) box(root,oxide,s*3.58,.004,i+j/16,.046,.006,.01)
    }
  }
  tactile(root)
  markings(root)
  for(const {mouth,dir} of stairWells) stairwell(root,mouth,dir)
  ends(root)
  traces(root)
}
