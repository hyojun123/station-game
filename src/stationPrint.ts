import { label, random } from './parts'
import { rect, txt, disc, lineBadge, exitTile, roundel, ink, myeongjo, white, navy, line1, line2, type Page } from './stationArt'

function paper(c: Page) {
  const rand = random(207)
  const v = c.createLinearGradient(0,40,792,0)
  for (let i = 0; i <= 31; i++) v.addColorStop(i/31, i%7 === 0 ? '#ffffff1b' : '#2818050c')
  c.fillStyle = v
  c.fillRect(0,0,800,1100)
  for (let i = 0; i < 7000; i++) {
    rect(c, i%3 === 0 ? '#ffffff35' : '#301a1018',rand()*790,rand()*1100,rand()*2+1,1)
  }
}

function vertical(c: Page, str: string, x: number, y: number, size: number, color: string) {
  Array.from(str).forEach((ch,i) => txt(c,ch,x,y+i*size*1.12,size,color,700,myeongjo))
}

function stroke(c: Page, color: string, width: number, points: number[]) {
  c.beginPath()
  c.moveTo(points[0],points[1])
  for (let i=2;i<points.length;i+=2) c.lineTo(points[i],points[i+1])
  c.strokeStyle=color
  c.lineWidth=width
  c.lineCap='round'
  c.lineJoin='round'
  c.stroke()
}

function stop(c: Page, x: number, y: number, name: string, dx: number, dy: number, big = false) {
  disc(c,ink,x,y,big?21:13)
  disc(c,white,x,y,big?15:9)
  txt(c,name,x+dx,y+dy,big?40:27,ink,big?900:700)
}

// 신도림역 환승 안내: the two lines crossing at Sindorim with a floor guide.
function transferGuide() {
  return label(800, 1100, c => {
    rect(c, white, 0, 0, 800, 1100)
    rect(c, navy, 0, 0, 800, 112)
    txt(c,'신도림역 환승 안내',300,58,54,white,900)
    txt(c,'Sindorim Transfer Guide',640,62,24,white)
    // Line 1 runs down the sheet, Line 2 across it, with the Sinjeong branch.
    stroke(c,line1,18,[250,160,250,620])
    stroke(c,line2,18,[60,392,740,392])
    stroke(c,line2,12,[250,392,330,470,560,470,640,560])
    stop(c,250,196,'영등포',104,0)
    stop(c,250,566,'구로',78,0)
    stop(c,96,392,'대림',0,-44)
    stop(c,430,392,'문래',0,-44)
    stop(c,640,392,'영등포구청',0,-44)
    stop(c,430,470,'도림천',0,40)
    stop(c,640,560,'까치산',76,6)
    stop(c,250,392,'',0,0,true)
    rect(c,white,268,318,196,54,8)
    txt(c,'신도림',366,346,44,ink,900)
    lineBadge(c,'1',196,150,24,line1)
    lineBadge(c,'2',40,356,24,line2)
    roundel(c,'140',300,440,25,line1)
    roundel(c,'234',364,440,25,line2)
    rect(c,'#eef1f5',40,650,720,300,14)
    const floors: [string,string,string,string][] = [
      ['3F','1호선 대합실 (상층)','Upper Concourse',line1],
      ['2F','1호선 선상대합실 · 4·5·6번 출구','Line 1 Concourse',line1],
      ['1F','1호선 승강장  ◀ 현위치','Line 1 Platforms',line1],
      ['B1','2호선 대합실 · 1·2·3번 출구','Line 2 Concourse',line2],
      ['B2','2호선 승강장 (문래 · 대림 · 까치산)','Line 2 Platforms',line2],
    ]
    floors.forEach(([level,ko,en,color],i)=>{
      const y=682+i*56
      rect(c,color,60,y-22,84,44,8)
      txt(c,level,102,y+2,30,white,900)
      c.textAlign='left'
      c.fillStyle=ink
      c.textBaseline='middle'
      c.font='700 28px "Malgun Gothic", "Noto Sans KR", sans-serif'
      c.fillText(ko,164,y-2)
      c.fillStyle='#5d6670'
      c.font='400 17px Arial'
      c.fillText(en,600,y)
    })
    rect(c, navy, 0, 968, 800, 132)
    txt(c,'2호선 갈아타는 곳',214,1012,40,white,900)
    txt(c,'승강장 양쪽 계단으로 내려가세요  ↓ B1',560,1014,25,white)
    ;['1','2','3','4','5','6'].forEach((n,i)=>exitTile(c,n,96+i*62,1066,44))
    txt(c,'나가는 곳  Exit',600,1068,26,white)
    paper(c)
  },.16)
}

// 디큐브시티: the curved teal tower beside the station at dusk.
function dcube() {
  return label(800,1100,c => {
    const sky=c.createLinearGradient(0,0,0,760)
    sky.addColorStop(0,'#27406f')
    sky.addColorStop(.55,'#e58c5a')
    sky.addColorStop(1,'#f7cf8a')
    c.fillStyle=sky
    c.fillRect(0,0,800,1100)
    const rand=random(88)
    // Apartment towers behind, then the glass tower and the stone podium.
    for(const [x,w,h] of [[40,120,470],[170,90,560],[610,130,430]]) {
      rect(c,'#5b5360',x,760-h,w,h)
      for(let y=760-h+14;y<750;y+=16) for(let k=x+8;k<x+w-8;k+=14) {
        if(rand()>.35) rect(c,rand()>.8?'#ffd98a':'#7d7384',k,y,8,9)
      }
    }
    const glass=c.createLinearGradient(300,0,560,0)
    glass.addColorStop(0,'#0f6f78')
    glass.addColorStop(.45,'#49c1b9')
    glass.addColorStop(1,'#136a78')
    c.fillStyle=glass
    c.beginPath()
    c.moveTo(312,760)
    c.lineTo(312,150)
    c.quadraticCurveTo(440,96,566,150)
    c.lineTo(566,760)
    c.fill()
    for(let y=168;y<760;y+=22) rect(c,'#0a4a5399',312,y,254,3)
    for(let x=330;x<566;x+=26) rect(c,'#d8fff655',x,150,2,610)
    rect(c,'#d9cdb5',226,610,430,150)
    for(let x=240;x<650;x+=34) rect(c,'#8c7f69',x,632,20,104)
    rect(c,'#2d6aa8',0,742,800,26)
    rect(c,'#1c2434',0,768,800,332)
    txt(c,'디큐브시티',400,858,112,white,900)
    txt(c,'D-CUBE CITY',400,944,46,'#58d3c8',900,'Arial')
    rect(c,'#58d3c8',250,980,300,4)
    txt(c,'쇼핑 · 문화 · 호텔이 한곳에',400,1016,32,white)
    txt(c,'신도림역 1 · 2번 출구 연결',400,1064,28,'#ffd98a')
    paper(c)
  },.12)
}

// 도림천 산책로: the stream-side walk under the Line 2 viaduct.
function stream() {
  return label(800,1100,c => {
    const sky=c.createLinearGradient(0,0,0,560)
    sky.addColorStop(0,'#9fd2ee')
    sky.addColorStop(1,'#e9f6e4')
    c.fillStyle=sky
    c.fillRect(0,0,800,1100)
    const rand=random(431)
    rect(c,'#9aa3a6',0,268,800,34)
    for(let x=60;x<800;x+=170) rect(c,'#868f92',x,300,34,210)
    rect(c,'#00A84D',0,262,800,8)
    rect(c,'#6fae5a',0,470,800,330)
    c.fillStyle='#63b7d8'
    c.beginPath()
    c.moveTo(250,470)
    c.bezierCurveTo(330,560,220,660,330,800)
    c.lineTo(560,800)
    c.bezierCurveTo(470,660,560,560,470,470)
    c.fill()
    stroke(c,'#e4d3b0',26,[560,470,640,600,610,800])
    for(let i=0;i<46;i++) {
      const x=rand()*800, y=380+rand()*150, r=18+rand()*30
      if(x>230&&x<500)continue
      rect(c,'#6b4a36',x-3,y,6,60)
      disc(c,i%3?'#f7c6d6':'#fbe3ea',x,y,r)
      disc(c,'#ffffffaa',x-r*.3,y-r*.3,r*.4)
    }
    for(let i=0;i<260;i++) rect(c,'#ffffff66',290+rand()*220,480+rand()*310,2+rand()*18,2)
    rect(c,'#f7f4ea',0,800,800,300)
    vertical(c,'걷기 좋은 길',716,96,50,'#234a2f')
    txt(c,'도림천 산책로',400,880,104,'#1f5b3a',900)
    txt(c,'Dorimcheon Stream Walk',400,956,34,'#3a7f58')
    rect(c,'#1f5b3a',120,990,560,3)
    txt(c,'신도림역 → 도림천역  2.1 km  ·  도보 30분',400,1024,28)
    txt(c,'자전거도로 · 운동시설 · 벚꽃길',400,1068,26,'#55606a')
    paper(c)
  },.12)
}

// 구로 디지털단지: G-Valley towers on a circuit-board night sky.
function digital() {
  return label(800,1100,c => {
    const bg=c.createLinearGradient(0,0,800,1100)
    bg.addColorStop(0,'#071433')
    bg.addColorStop(1,'#123d7a')
    c.fillStyle=bg
    c.fillRect(0,0,800,1100)
    const rand=random(964)
    for(let i=0;i<60;i++) {
      const x=Math.floor(rand()*20)*40, y=Math.floor(rand()*16)*40
      const len=40+Math.floor(rand()*5)*40
      rect(c,'#3fd0ff33',x,y,i%2?len:3,i%2?3:len)
      disc(c,'#7fe4ffaa',x,y,5)
    }
    for(let i=0;i<9;i++) {
      const x=30+i*86, w=66, h=240+rand()*330
      rect(c,i%2?'#16305c':'#1d3f77',x,760-h,w,h)
      for(let y=760-h+14;y<748;y+=20) for(let k=x+8;k<x+w-10;k+=16) {
        if(rand()>.3) rect(c,rand()>.7?'#ffe9a3':'#58c9ff',k,y,9,11)
      }
    }
    rect(c,'#0b1c3d',0,760,800,340)
    txt(c,'G밸리',400,838,104,'#58c9ff',900)
    txt(c,'구로 디지털단지',400,932,76,white,900)
    txt(c,'GURO DIGITAL COMPLEX',400,996,30,'#9cc7ea',700,'Arial')
    rect(c,'#58c9ff',200,1024,400,3)
    txt(c,'IT · 벤처 · 스타트업 1만 2천 개 기업',400,1054,26,white)
    lineBadge(c,'2',226,1086,13,line2)
    txt(c,'구로디지털단지역  ·  신도림에서 2정거장',440,1086,22,'#ffe9a3')
    paper(c)
  },.13)
}

export async function posters() {
  return [dcube(),digital(),stream(),transferGuide()]
}
