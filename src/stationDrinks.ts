import { type Group, Mesh, MeshStandardMaterial, CylinderGeometry } from 'three'
import { block, box, label, paint, rod, slab, random } from './parts'
import { group, rect, txt, sheet, disc, ink, myeongjo, white } from './stationArt'

const chalk = paint(0xe2e1d8,.37,.25)
const silver = paint(0xb2b8b7,.28,.7)
const trim = paint(0x555958,.45,.56)
const dark = paint(0x1f2424,.4,.18)
const aqua = paint(0x1287a5,.32,.28)
const accent = paint(0xff9816,.28,.12,.34)
const glow = paint(0xe2f9fe,.5,.08,1.42)
const glass = new MeshStandardMaterial({
  color:0x9dc3c7,transparent:true,depthWrite:false,opacity:.079,roughness:.081,metalness:.26
})

// Korean station vending staples. Slots 4 and 8 are the short coffee cans.
const brands = [
  ['생수','제주','#daebfb','#077597',0xb3dbed],
  ['녹차','보성','#6cb122','#f8ffdc',0xb1a12e],
  ['보리차','구수한','#8a5a26','#f6e3b0',0x9e6b1d],
  ['탄산수','SPARKLING','#0849c4','#f2f7ff',0x9de1ff],
  ['아메리카노','BLACK','#14171c','#dca865',0x1b1611],
  ['라떼','MILK','#ded9bb','#3b2117',0xbf7d38],
  ['식혜','전통','#f3ead2','#a0521a',0xe9dcb4],
  ['유자차','고흥','#f4d929','#186346',0xffd839],
  ['캔커피','달콤','#a8511d','#ffdb7c',0x312113],
  ['콜라','CLASSIC','#be071e','#ffeee7',0x2a1511],
  ['이온음료','SPORT','#79d5de','#0949a7',0xb2dcdf],
  ['홍차','복숭아','#f5cda9','#932718',0xd87b23],
] as const

function stock() {
  const print = label(2048,1536,c => {
    brands.forEach(([name,sub,bg,fg],i) => {
      c.save()
      c.translate((i%4)*512, Math.floor(i/4)*512)
      rect(c,bg,0,0,512,512)
      rect(c,fg,0,14,512,8)
      rect(c,fg,0,473,512,21)
      txt(c, sub, 256, 81, 42, fg)
      c.save()
      c.translate(256,239)
      c.rotate(-.14)
      // Hangul names run down the label, sized to the number of syllables.
      const step = Math.min(91, 250/name.length)
      for(let j=0;j<name.length;j++) {
        txt(c,name[j],0,(j-(name.length-1)*.5)*step,step*1.1,fg,900)
      }
      c.restore()
      rect(c,fg,175,401,162,47,6)
      txt(c, i===4||i===8 ? '175 ml' : '500 ml',256,426,35,bg)
      for(let j=0;j<21;j++) rect(c,fg,12+j*4,97,1+j%4,233)
      const v=c.createLinearGradient(86,0,421,0)
      for(const [position,shade] of [[0,.6],[.22,0],[.27,.25],[.55,0],[.61,.43],[.74,0],[1,.62]]) {
        v.addColorStop(position,'rgba(255,255,255,'+shade+')')
      }
      c.fillStyle = v
      c.fillRect(0,0,512,512)
      c.restore()
    })
  },.42)
  print.roughness = .28
  return brands.map(([, , , , liquid], i) => {
    const bottle = new CylinderGeometry(.032,.032,.11,12,1,true,-Math.PI)
    const uv = bottle.getAttribute('uv')
    for(let j=0;j<uv.count;j++) {
      uv.setXY(j, (i%4+.004+uv.getX(j)*.992)/4,(2-Math.floor(i/4)+.004+uv.getY(j)*.992)/3)
    }
    return { bottle, print, liquid: paint(liquid,.145,.21,.45), can:i===4||i===8 }
  })
}

function coffeeAd() {
  return label(680,816,c=>{
    const bg=c.createRadialGradient(390,242,43,523,291,810)
    bg.addColorStop(0,'#d95123')
    bg.addColorStop(.69,'#801a11')
    bg.addColorStop(1,'#310f10')
    c.fillStyle=bg
    c.fillRect(0,0,680,816)
    const rand=random(321)
    for(let i=0;i<270;i++) {
      const x=rand()*680, y=rand()*790
      const r=1+rand()**5*25
      rect(c,'#ffd3771a',x,y,r,r,r/2)
    }
    c.save()
    c.translate(431,396)
    c.rotate(.205)
    function cylinder(y:number,w:number,h:number,shades:string[]) {
      const gradient=c.createLinearGradient(-w*.5,0,w*.5,0)
      shades.forEach((s,i)=>gradient.addColorStop(i/(shades.length-1),s))
      c.fillStyle=gradient
      c.beginPath()
      c.roundRect(-w/2,y,w,h,13)
      c.fill()
    }
    const gold=['#55382c','#f0d5a7','#fff4d7','#ddb571','#c99853','#ffdfa9','#755433']
    cylinder(-234,247,479,gold)
    cylinder(-207,274,439,['#100e14','#3c3936','#211e1f','#11101a','#0b0b0d','#2b2825','#111015'])
    cylinder(-221,262,27,gold)
    cylinder(202,264,24,gold)
    txt(c,'아메리카노',0,-89,50,'#eae4d3',900)
    txt(c,'서 울  로 스 팅',0,-13,29,'#f3ba65')
    txt(c,'BLACK',0,60,66,white,900,'Georgia')
    txt(c,'무  가  당',0,132,40,'#ead39c')
    c.restore()
    Array.from('한잔의 여유.').forEach((s,i)=>txt(c,s,108,78+i*88,80,white,700,myeongjo))
    rect(c,'#110e11',0,698,680,118)
    txt(c,'SINDORIM  COFFEE',340,763,58,'#e9d8ba',700,'Georgia')
  },.063)
}

function recyclingMark(){
  return label(400,410,c=>{
    rect(c,'#f3f5e9',0,0,400,410)
    rect(c,'#226854',10,10,380,390)
    txt(c,'분리수거',200,72,62,white,900)
    for(let i=0;i<3;i++){
      c.save()
      c.translate(200,205)
      c.rotate(2.094395*i)
      c.translate(0,-57)
      c.fillStyle=white
      c.beginPath()
      for(const [x,y] of [[-62,-14],[25,-14],[25,-34],[64,0],[25,34],[25,14],[-80,14]])c.lineTo(x,y)
      c.fill()
      c.restore()
    }
    txt(c,'음료 용기 전용',200,349,46,white)
  },.058)
}

function machineGraphics() {
  const prices = [false,true].map(hot => label(1550,51,c => {
    rect(c,hot ? '#bd1e16' : '#1177ce',0,0,1550,51)
    for(let i=0;i<12;i++) {
      const x=(i+.5)*1550/12
      rect(c,white,x-53,15,106,34,5)
      txt(c,hot ? '따뜻한 음료' : '시원한 음료',x,8,13,white)
      txt(c,['1,500원','1,800원','1,200원','2,000원'][i%4],x,33,26,ink,900)
    }
  },.48))
  const ic = label(288,381,c => {
    rect(c,ink,0,0,288,381)
    rect(c,'#93dfcd',18,21,252,89,6)
    txt(c,'사용 가능',144,52,30)
    txt(c,'0 원',212,86,26)
    rect(c,'#27a4d2',26,133,236,159,30)
    txt(c,'T-money',144,196,52,white,900,'Arial')
    txt(c,'카드를 대주세요',144,258,24,white)
    txt(c,'교통카드 · 신용카드',144,335,23,white)
  },.64)
  const logo = label(731,105,c => {
    rect(c,'#f3faf7',0,0,731,105)
    txt(c,'음료 자판기',170,52,60,'#00a3bc',900)
    txt(c,'잠깐의 휴식, 시원하게',492,53,30,'#045672')
    rect(c,'#0885b0',652,0,79,105)
    txt(c,'24h',690,59,31,white)
  },.78)
  const advert = label(850,300,c => {
    const water=c.createLinearGradient(0,0,830,300)
    water.addColorStop(0,'#01558d')
    water.addColorStop(1,'#73c9db')
    c.fillStyle=water
    c.fillRect(0,0,850,300)
    const r=random(51)
    for(let i=0; i<70;i++) {
      const x=r()*850, y=r()*300,s=r()**3*28+3
      rect(c,'#ffffff20',x-s,y-s,s*2,s*2,s)
      rect(c,'#ffffff50',x-s*.58,y-s*.46,s*.37,s*.32,s)
    }
    txt(c,'제주의 맑은 물',318,112,70,white,700,myeongjo)
    txt(c,'화 산 암 반 수',315,225,36,white)
    c.translate(734,141)
    c.rotate(.25)
    rect(c,'#a1deff',-51,-92,102,219,24)
    rect(c,white,-26,-117,52,29,6)
    rect(c,'#f4fcff',-52,-42,104,122,3)
    txt(c,'생수',0,15,36,'#116887',900)
  })
  const info = label(412,400,c => {
    rect(c,white,0,0,412,400)
    rect(c,'#156287',0,0,412,61)
    txt(c,'자판기 관리번호',207,32,35,white)
    txt(c,'S D R – 0 1 4 0',206,113,50)
    txt(c,'상품이 나오지 않거나 거스름돈이 모자랄 때',206,181,20)
    txt(c,'금액과 상품명을 알려 주세요',206,221,23)
    rect(c,'#fbe53a',16,260,380,66)
    txt(c,'역무실로 문의하세요',206,296,30)
    txt(c,'코레일유통 고객센터',206,362,30)
  })
  return {prices,ic,logo,advert,info,stock:stock()}
}

function drinks(g: Group, art: ReturnType<typeof machineGraphics>, blue: boolean) {
  box(g,glow,0,1.36,.241,1.113,.88,.03)
  box(g,glow,0,1.737,.345,1.105,.015,.155)
  for(let row=0;row<3;row++) {
    const y=.953+row*.268
    const hot = row===0 && blue
    const led = hot ? paint(0xff400e,.27,.12,1.75) : paint(0x38b8ff,.25,.1,1.8)
    box(g,chalk,0,y-.026,.349,1.109,.065,.193)
    sheet(g,art.prices[+hot],0,y-.012,.447,1.10,.036)
    box(g,trim,0,y-.047,.445,1.102,.025,.012)
    for(let i=0;i<12;i++) {
      const x=(i-5.5)*1.1/12
      const choice=hot ? [4,8,5][i%3] : (i+row*3+(blue ? 1:0)) % 12
      const {bottle, print, liquid, can} = art.stock[choice]
      const canister = new Mesh(bottle,print)
      canister.position.set(x,y+.079,.367)
      canister.rotation.y=.085*Math.sin(31*i+row)
      g.add(canister)
      rod(g,can ? silver : liquid,x,y+.006,.367,x,y+.025,.367,.031,12)
      rod(g,can ? silver : liquid,x,y+.133,.367,x,y+(can ? .14 : .168),.367,.031,12)
      if(!can) {
        rod(g,liquid,x,y+.167,.367,x,y+.18,.367,.023)
        rod(g,choice===1 ? aqua:chalk,x,y+.18,.367,x,y+.201,.367,.015)
      }
      rod(g,silver,x,y-.047,.449,x,y-.047,.463,.011,10).scale.x *= 2.42
      rod(g,led,x,y-.047,.463,x,y-.047,.466,.008,10).scale.x *= 2.41
    }
  }
  box(g,glass,0,1.319,.433,1.105,.847,.002)
  for(const dir of [-1,1]) {
    box(g,chalk,.585*dir,1.374,.359,.061,.973,.187)
    box(g,silver,.553*dir,1.374,.445,.009,.964,.01)
  }
}

function machine(parent: Group, art: ReturnType<typeof machineGraphics>, z: number, sign: number, blue: boolean) {
  block(.28*sign,z,.928,1.237,1.95)
  const g=group(parent,.28*sign,0,z,sign*Math.PI*.5)
  const body=blue ? aqua:chalk
  slab(g,body,0,.973,-.05,1.224,1.804,.643,.031)
  slab(g,body,0,.481,.336,1.225,.819,.219,.019)
  box(g,trim,0,.892,.35,1.198,.009,.194)
  slab(g,chalk,0,1.793,.356,1.224,.139,.207,.013)
  sheet(g,art.logo,0,1.794,.46,.895,.124)
  for (const dir of [-1,1]) {
    box(g,trim,0,.057,dir*.284,1.225,.077,.136)
    box(g,dark,dir*.606,.975,.255,.009,1.762,.024)
    rod(g,silver,.505*dir,.027,.36,.505*dir,.127,.36,.021)
    box(g,dark,.49*dir,.014,.10,.105,.027,.72)
    // Side panels are flush decals, readable when approaching along the platform.
    sheet(g,art.logo,.613*dir,1.498,-.049,.58,.092,dir*Math.PI*.5)
    sheet(g,art.info,.614*dir,.609,.088,.18,.173,dir*Math.PI*.5)
    for(let i=0;i<9;i++) box(g,trim,dir*.6125,.153+i*.019,-.068,.002,.008,.357)
    for(let i=0;i<2;i++) box(g,silver,.614*dir,.353+i*.994,.255,.017,.115,.037)
  }
  drinks(g,art,blue)
  // Payment module and change return.
  slab(g,silver,.352,.68,.455,.415,.356,.031,.013)
  slab(g,dark,.266,.69,.495,.182,.261,.076,.019)
  sheet(g,art.ic,.266,.692,.534,.155,.211)
  rod(g,silver,.464,.762,.461,.464,.762,.502,.06,16)
  box(g,dark,.464,.761,.505,.009,.067,.007)
  rod(g,accent,.465,.619,.479,.465,.619,.509,.029,12)
  slab(g,accent,.487,.617,.516,.084,.021,.025,.007,0,0,-.34)
  box(g,dark,.339,.45,.459,.222,.061,.039)
  box(g,accent,.339,.451,.482,.175,.006,.008)
  slab(g,silver,.353,.303,.455,.197,.129,.028,.009)
  box(g,dark,.353,.302,.474,.175,.106,.009)
  box(g,silver,.353,.325,.481,.163,.052,.009,-.18)
  rod(g,trim,.553,.424,.438,.553,.424,.462,.016)
  box(g,dark,.553,.424,.463,.004,.019,.006)
  // Hinged dispensing door and illuminated return marker.
  slab(g,silver,-.223,.392,.461,.689,.223,.043,.016)
  slab(g,dark,-.223,.392,.482,.641,.192,.026,.009)
  box(g,trim,-.223,.421,.497,.612,.121,.014,-.11)
  box(g,silver,-.223,.337,.495,.619,.014,.036)
  box(g,glow,-.223,.472,.507,.556,.006,.006)
  sheet(g,art.advert,-.219,.687,.447,.653,.227)
  for(let i=0;i<6;i++) box(g,trim,-.079,.128+i*.019,.447,.918,.006,.004)
  for(let i=0;i<12;i++) box(g,body,-.546+i*.083,.167,.45,.008,.122,.005)
  // Rear service hatch and cable.
  box(g,trim,.0,.94,-.376,1.135,1.652,.014)
  box(g,body,.0,.94,-.384,1.106,1.634,.016)
  for(let i=0;i<10;i++) box(g,trim,0,.233+i*.02,-.394,.68,.009,.005)
  rod(g,dark,-.5,.049,-.411,-.5,.45,-.39,.019)
  rod(g,dark,-.5,.049,-.411,.59,.033,-.415,.019)
}

function recycle(g: Group, z: number, sign: number) {
  block(.258*sign,z,.577,.655,1.1)
  const body = group(g,.258*sign,0,z,sign*Math.PI/2)
  slab(body,trim,0,.552,0,.65,1.043,.554,.028)
  slab(body,dark,0,.58,.275,.605,.968,.023,.011)
  box(body,trim,0,.376,.298,.567,.512,.018)
  box(body,dark,0,.041,0,.629,.082,.486)
  box(body,silver,0,.651,.313,.58,.015,.012)
  const print=label(620,107,c=>{
    rect(c,white,0,0,620,107)
    rect(c,'#0684b2',0,0,310,34)
    rect(c,'#19824c',310,0,310,34)
    txt(c,'CANS / BOTTLES',156,18,25,white)
    txt(c,'PET BOTTLES',465,18,25,white)
    txt(c,'캔 · 병',156,75,38)
    txt(c,'페트병',465,75,38)
  })
  sheet(body,print,0,.744,.288,.57,.098)
  sheet(body,recyclingMark(),-.326,.711,.03,.241,.248,-Math.PI*.5)
  for (const x of [-.326,.326]) {
    box(body,dark,x,.153,0,.004,.006,.496)
    box(body,dark,x,.99,0,.004,.007,.496)
    for(let j=-1;j<=1;j++)box(body,dark,x,.231+j*.022,0,.004,.007,.28)
  }
  for(const dir of [-1,1]) {
    rod(body,silver,.141*dir,.909,.285,.141*dir,.909,.306,.099,24)
    rod(body,paint(0x07090a),.141*dir,.909,.305,.141*dir,.909,.312,.081,24)
    rod(body,silver,.256*dir,.598,.307,.256*dir,.598,.316,.011)
  }
}

// StoryWay-style convenience kiosk under the concourse bridge: glazed counter
// on both platform faces, snack shelves inside and an orange fascia.
export const kioskZ = -5
function kiosk(parent: Group) {
  block(0,kioskZ,1.9,2.5,2.4)
  const g=group(parent,0,0,kioskZ)
  const brand=paint(0xf58220,.42,.12)
  const fascia=label(1024,128,c=>{
    rect(c,'#f58220',0,0,1024,128)
    c.save()
    c.translate(250,62)
    c.transform(1,0,-.18,1,0,0)
    txt(c,'StoryWay',0,0,84,white,900,'Arial Black, Arial, sans-serif')
    c.restore()
    txt(c,'스토리웨이',640,56,64,white,900)
    txt(c,'KORAIL 유통',902,48,30,'#fff1d6')
    txt(c,'편의점',902,92,30,'#fff1d6')
  },.5)
  const end=label(512,128,c=>{
    rect(c,'#f58220',0,0,512,128)
    c.save()
    c.translate(256,60)
    c.transform(1,0,-.18,1,0,0)
    txt(c,'StoryWay',0,0,82,white,900,'Arial Black, Arial, sans-serif')
    c.restore()
  },.5)
  const shelves=label(1024,512,c=>{
    rect(c,'#2b2f33',0,0,1024,512)
    const rand=random(140)
    const goods=['김밥','우유','껌','과자','생수','커피','초코','젤리','라면','빵']
    const tones=['#e8423a','#f4c531','#3f9ad6','#57b560','#f08a2e','#8a5bc0','#f3f1e6','#d9558c']
    for(let row=0;row<4;row++) {
      const y=row*128
      rect(c,'#c9cdd0',0,y+112,1024,16)
      for(let x=8;x<1010;) {
        const w=44+Math.floor(rand()*5)*14, h=62+rand()*40
        const tone=tones[Math.floor(rand()*tones.length)]
        rect(c,tone,x,y+110-h,w,h,4)
        rect(c,'#ffffff55',x+4,y+114-h,w*.25,h-8,2)
        if(w>70) txt(c,goods[Math.floor(rand()*goods.length)],x+w/2,y+110-h/2,24,tone==='#f3f1e6'?ink:white,900)
        rect(c,white,x+2,y+114,w-4,12)
        x+=w+6
      }
    }
  },.3)
  const menu=label(512,704,c=>{
    rect(c,'#fff7e8',0,0,512,704)
    rect(c,'#f58220',0,0,512,110)
    txt(c,'출출할 땐 스토리웨이',256,58,44,white,900)
    const rows=[['호두과자','3,000원'],['어묵 (1꼬치)','1,000원'],['삼각김밥','1,500원'],['바나나우유','1,800원'],['아메리카노','2,000원'],['신도림 신문','1,000원']]
    rows.forEach(([name,price],i)=>{
      const y=176+i*76
      disc(c,'#f58220',52,y,10)
      c.textAlign='left'
      c.textBaseline='middle'
      c.fillStyle=ink
      c.font='900 38px "Malgun Gothic", "Noto Sans KR", sans-serif'
      c.fillText(name,80,y)
      c.textAlign='right'
      c.fillStyle='#b4441a'
      c.fillText(price,484,y)
      rect(c,'#e6d7bd',40,y+36,440,2)
    })
    txt(c,'교통카드 결제 가능  ·  T-money',256,662,26,'#6a5a48')
  },.12)
  box(g,dark,0,.05,0,1.5,.1,2.4)
  slab(g,chalk,0,.55,0,1.46,.9,2.36,.02)
  box(g,brand,0,.18,0,1.47,.08,2.37)
  // Shelving core seen through the counter glazing.
  box(g,dark,0,1.56,0,.5,1.12,2.16)
  for(const s of [-1,1]) {
    sheet(g,shelves,s*.252,1.56,0,2.14,1.07,s*Math.PI/2)
    box(g,silver,s*.82,1.0,0,.24,.03,2.3)
    box(g,trim,s*.72,1.02,0,.03,.04,2.3)
    box(g,glass,s*.72,1.58,0,.004,1.06,2.24)
    for(const z of [-1.15,0,1.15]) box(g,silver,s*.72,1.57,z,.05,1.1,.05)
    sheet(g,fascia,s*.782,2.24,0,2.36,.295,s*Math.PI/2)
    // End walls carry the menu board.
    box(g,chalk,0,1.56,s*1.17,1.42,1.12,.04)
    sheet(g,menu,0,1.42,s*1.192,.96,1.32,s>0?0:Math.PI)
    sheet(g,end,0,2.24,s*1.232,1.44,.295,s>0?0:Math.PI)
  }
  slab(g,brand,0,2.24,0,1.56,.3,2.46,.02)
  box(g,dark,0,2.41,0,1.62,.04,2.52)
  box(g,glow,0,2.085,0,1.3,.012,2.2)
}

export function installVending(g: Group) {
  const art = machineGraphics()
  machine(g,art,13.25,1,false)
  sheet(g,coffeeAd(),.24,1.43,13.87,.568,.681)
  machine(g,art,-27.3,-1,true)
  machine(g,art,33.9,-1,false)
  recycle(g,14.25,1)
  recycle(g,-26.2,-1)
  recycle(g,34.9,-1)
  kiosk(g)
  // A crushed can near the waste bin.
  const can = new Mesh(art.stock[9].bottle,art.stock[9].print)
  can.rotation.set(.17,.4,1.58)
  can.position.set(.501,.029,14.86)
  can.scale.set(.89,.72,.92)
  g.add(can)
  rod(g,silver,.464,.029,14.877,.539,.029,14.844,.026,12)
}
