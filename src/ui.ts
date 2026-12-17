import { waterSSR } from './waterline'
import { isMobile } from './device'
import { floorPresets, type FloorId } from './navMesh'
import type { FpsHudState } from './fpsGame'

const messages={
  ko:{
    controls:{reflectionTitle:'수면 반사',planar:'평면 반사',ratioAuto:'자동'},
    touch:{crouch:'앉기',mute:'음소거',restart:'처음으로',perf:'성능'},
    touchCanvas:'신도림역. 왼쪽 스틱으로 이동하고 화면을 드래그해 둘러보세요.',
    canvas:'신도림역 3D 체험. 클릭하여 시작. 마우스로 시점 회전, WASD 이동, Shift 달리기, C 앉기, 1~6 층 이동, G 신도림역 안내도, V 시점 전환(FPS/TPS/스트림), T 2026↔2126 시대 전환, R 초기화, M 음소거, P 성능, H 도움말.',
    nowTitle:'신도림역 17:24 ｜ Sindorim Station, Seoul',futureTitle:'신도림역 2126년 여름 ｜ Sindorim Station, Seoul',
    now:'현재 (2026)',future:'100년 후 (2126)',station:'신도림역',forward:'2126년으로',back:'2026년으로',
    webgpu:'WebGPU를 시작할 수 없습니다. WebGPU 지원 브라우저(Chrome/Edge)와 하드웨어 가속을 확인해 주세요.',
    hdr:'HDR 렌더링을 지원하는 GPU가 필요합니다.',
    lost:'그래픽 초기화 중 GPU 연결이 끊어졌습니다. 페이지를 새로고침해 주세요.',
    compression:'압축 텍스처를 표시하려면 다음 GPU 기능이 필요합니다.',
    load:'역 데이터를 불러오지 못했습니다. 페이지를 새로고침해 주세요.'
  },
  en:{
    controls:{reflectionTitle:'Water reflections',planar:'Planar',ratioAuto:'Auto'},
    touch:{crouch:'Crouch',mute:'Mute',restart:'Restart',perf:'Stats'},
    touchCanvas:'Sindorim Station. Move with the left stick and drag to look around.',
    canvas:'Sindorim Station 3D walkthrough. Click to start. Look around with mouse, WASD move, Shift run, C crouch, 1-6 switch floors, G station map, V view mode, T switch years, R restart, M mute, P stats, H controls.',
    nowTitle:'Sindorim Station at 17:24 | Seoul',futureTitle:'Sindorim Station in Summer 2126 | Seoul',
    now:'Present day',future:'100 years later',station:'Sindorim',forward:'Travel to 2126',back:'Back to 2026',
    webgpu:'WebGPU could not start. Use a WebGPU-capable browser with hardware acceleration enabled.',
    hdr:'This scene requires a GPU that supports HDR rendering.',
    lost:'The graphics context was lost during startup. Reload the page to try again.',
    compression:'Your GPU needs this feature to display compressed textures.',
    load:'Could not load the station. Reload the page to try again.'
  }
}

export class StartupError extends Error {
  constructor(readonly reason:'webgpu'|'hdr'|'compression'|'lost',readonly detail='',cause?:unknown){
    super(reason+' '+detail,{cause})
  }
}

export function stationUI(startInFuture:boolean){
  if(isMobile)document.body.classList.add('mobile')
  const reflections=document.getElementById('reflections')!
  const ssr=document.getElementById('ssr')!
  const planar=document.getElementById('planar')!
  const year=document.getElementById('year')!
  const era=document.getElementById('era')!
  const next=document.getElementById('destination')!
  const mobileCross=document.getElementById('mobileCross')!
  const touchUI=document.getElementById('touchUI')!
  const btnCrouch=document.getElementById('btnCrouch')!
  const btnMute=document.getElementById('btnMute')!
  const btnRestart=document.getElementById('btnRestart')!
  const btnPerf=document.getElementById('btnPerf')!
  const cross=document.querySelector<HTMLButtonElement>('#cross')!
  const returnHint=document.getElementById('returnHint')!
  const loading=document.getElementById('loading')!
  const line=loading.querySelector<HTMLElement>('.line')!
  const floorBadge=document.getElementById('floorBadge')!
  const floorName=document.getElementById('floorName')!
  const floorSub=document.getElementById('floorSub')!
  const mapModal=document.getElementById('mapModal')!
  const toggleMapBtn=document.getElementById('toggleMap')!
  const closeMapBtn=document.getElementById('closeMap')!
  const floorButtons=Array.from(document.querySelectorAll<HTMLButtonElement>('[data-floor]'))
  const fpsHud=document.getElementById('fpsHud')!
  const crosshair=document.getElementById('crosshair')!
  const hitMark=document.getElementById('hitMark')!
  const damageVignette=document.getElementById('damageVignette')!
  const fpsHpBar=document.getElementById('fpsHpBar')!
  const fpsHpVal=document.getElementById('fpsHpVal')!
  const fpsWave=document.getElementById('fpsWave')!
  const fpsEnemies=document.getElementById('fpsEnemies')!
  const fpsKills=document.getElementById('fpsKills')!
  const fpsScore=document.getElementById('fpsScore')!
  const fpsWeaponName=document.getElementById('fpsWeaponName')!
  const fpsAmmo=document.getElementById('fpsAmmo')!
  const fpsReserve=document.getElementById('fpsReserve')!
  const fpsReloadTag=document.getElementById('fpsReloadTag')!
  const fpsKillFeed=document.getElementById('fpsKillFeed')!
  const fpsGameOver=document.getElementById('fpsGameOver')!
  const fpsRestartBtn=document.getElementById('fpsRestartBtn')!
  const fpsToggleBtn=document.getElementById('fpsToggleBtn')!
  const weaponBtns=Array.from(document.querySelectorAll<HTMLButtonElement>('[data-weapon]'))

  let text=messages.ko
  let age=startInFuture?1:0, future=startInFuture, finish=0
  let crossed=startInFuture
  let failure:StartupError | 'load' | undefined
  let peekTimer=0
  let onPerfToggle:(()=>boolean)|undefined
  let onFloorSelect:((floor:FloorId)=>void)|undefined
  let onToggleCombat:(()=>void)|undefined
  let onRestartCombat:(()=>void)|undefined
  let onSwitchWeapon:((index:0|1)=>void)|undefined
  let currentFloor:FloorId='1F'
  const travelKey='sindorim.travelUsed'
  let travelUsed=false
  try { travelUsed=localStorage.getItem(travelKey)==='1' } catch { /* Storage may be blocked. */ }

  function setSSR(enabled:boolean){
    waterSSR.value=enabled
    ssr.setAttribute('aria-pressed',String(enabled))
    planar.setAttribute('aria-pressed',String(!enabled))
  }
  ssr.onclick=()=>setSSR(true)
  planar.onclick=()=>setSSR(false)
  setSSR(waterSSR.value)

  function renderFloor(){
    const isKo=document.documentElement.lang==='ko'
    const preset=floorPresets[currentFloor]
    floorBadge.textContent=currentFloor
    floorBadge.style.background=preset.color
    floorName.textContent=isKo?preset.ko:preset.en
    floorSub.textContent=isKo?preset.subKo:preset.subEn
    for(const btn of floorButtons){
      btn.setAttribute('aria-pressed',String(btn.dataset.floor===currentFloor))
    }
  }

  for(const btn of floorButtons){
    btn.onclick=()=>{
      const f=btn.dataset.floor as FloorId | undefined
      if(f)onFloorSelect?.(f)
    }
  }

  function isMapOpen(){
    return !mapModal.hidden
  }
  function closeMap(){
    mapModal.hidden=true
  }
  function toggleMap(){
    mapModal.hidden=!mapModal.hidden
  }
  toggleMapBtn.onclick=toggleMap
  closeMapBtn.onclick=closeMap
  fpsRestartBtn.onclick=()=>onRestartCombat?.()
  fpsToggleBtn.onclick=()=>onToggleCombat?.()
  for(const wb of weaponBtns){
    wb.onclick=()=>{
      const idx=Number(wb.dataset.weapon) as 0|1
      onSwitchWeapon?.(idx)
    }
  }
  mapModal.addEventListener('click',e=>{
    if(e.target===mapModal)closeMap()
  })

  function updateTime(){
    reflections.hidden=age===0
    if(age===1)crossed=true
    mobileCross.hidden=!crossed
    year.textContent=String(2026+Math.round(age*100))
    era.textContent=age===1?text.future:age===0?text.now:text.station
    const dest=future?text.back:text.forward
    next.textContent=dest
    mobileCross.textContent=dest
    const title=age>=.5?text.futureTitle:text.nowTitle
    if(document.title!==title)document.title=title
  }

  function localize(){
    text=document.documentElement.lang==='ko'?messages.ko:messages.en
    for(const [id,label] of Object.entries(text.controls))document.getElementById(id)!.textContent=label
    btnCrouch.setAttribute('aria-label',text.touch.crouch)
    btnMute.setAttribute('aria-label',text.touch.mute)
    btnRestart.setAttribute('aria-label',text.touch.restart)
    btnPerf.setAttribute('aria-label',text.touch.perf)
    document.querySelector('canvas')!.setAttribute('aria-label',isMobile?text.touchCanvas:text.canvas)
    renderFloor()
    updateTime()
    if(failure){
      document.getElementById('status')!.textContent=failure==='load'?text.load:
        [text[failure.reason],failure.detail].filter(Boolean).join(' ')
    }
  }
  localize()
  window.addEventListener('languagechange',localize)

  return {
    ready(){
      cross.disabled=false
      touchUI.setAttribute('aria-hidden',String(!isMobile))
      document.body.classList.add('ready')
    },
    setFloor(floor:FloorId){
      currentFloor=floor
      renderFloor()
    },
    bindFloorSelect(handler:(floor:FloorId)=>void){
      onFloorSelect=handler
    },
    bindFpsActions(toggle:()=>void,restart:()=>void,switchWeapon:(i:0|1)=>void){
      onToggleCombat=toggle
      onRestartCombat=restart
      onSwitchWeapon=switchWeapon
    },
    updateFpsHud(s:FpsHudState){
      const show=s.active && document.body.classList.contains('fps')
      fpsHud.hidden=!show
      fpsToggleBtn.setAttribute('aria-pressed',String(s.active))
      if(!show)return
      crosshair.style.setProperty('--spread',`${s.spread.toFixed(1)}px`)
      crosshair.classList.toggle('ads',s.ads)
      hitMark.style.opacity=s.hitMarker>0.02?String(Math.min(1,s.hitMarker)): '0'
      hitMark.classList.toggle('crit',s.headshot)
      damageVignette.style.opacity=s.damageFlash>0.01?String(Math.min(.85,s.damageFlash)): '0'
      const hpPct=Math.max(0,Math.min(100,(s.hp/Math.max(1,s.maxHp))*100))
      fpsHpBar.style.width=`${hpPct.toFixed(1)}%`
      fpsHpBar.classList.toggle('low',hpPct<35)
      fpsHpVal.textContent=String(Math.ceil(s.hp))
      fpsWave.textContent=`WAVE ${s.wave}`
      fpsEnemies.textContent=String(s.enemiesAlive)
      fpsKills.textContent=String(s.kills)
      fpsScore.textContent=String(s.score)
      fpsWeaponName.textContent=s.weaponName
      fpsAmmo.textContent=String(s.ammo)
      fpsAmmo.classList.toggle('low',s.ammo<=Math.ceil(s.magSize*0.25))
      fpsReserve.textContent=`/ ${s.reserve}`
      fpsReloadTag.hidden=!s.reloading
      fpsKillFeed.textContent=s.killFeed
      fpsKillFeed.hidden=!s.killFeed
      fpsGameOver.hidden=!s.gameOver
      for(const wb of weaponBtns){
        wb.setAttribute('aria-pressed',String(Number(wb.dataset.weapon)===s.weaponIndex))
      }
    },
    isMapOpen,
    closeMap,
    toggleMap,
    resetCrossing(){
      crossed=false
      mobileCross.hidden=true
    },
    acknowledgeTravel(){
      if(travelUsed)return
      travelUsed=true
      returnHint.classList.remove('show')
      try { localStorage.setItem(travelKey,'1') } catch { /* Remember for this page only. */ }
    },
    bindPerf(handler:()=>boolean){
      onPerfToggle=handler
      btnPerf.onclick=()=>{
        const on=handler()
        btnPerf.setAttribute('aria-pressed',String(on))
      }
    },
    syncPerf(on:boolean){
      btnPerf.setAttribute('aria-pressed',String(on))
    },
    togglePerf(){
      const on=onPerfToggle?.()
      if(typeof on==='boolean')btnPerf.setAttribute('aria-pressed',String(on))
    },
    toggleReflections(){
      if(reflections.hidden)return
      setSSR(!waterSSR.value)
      if(!document.body.classList.contains('help')){
        reflections.classList.add('peek')
        clearTimeout(peekTimer)
        peekTimer=window.setTimeout(()=>reflections.classList.remove('peek'),1600)
      }
    },
    progress(percent:number){
      line.style.setProperty('--progress',String(percent/100))
      line.setAttribute('aria-valuenow',String(Math.round(percent)))
    },
    display(t:number,value:number,target:boolean){
      if(age!==value||future!==target){
        returnHint.classList.toggle('show',value===1 && target && !travelUsed)
        finish=t+2.15
        age=value
        future=target
        updateTime()
      }
      document.body.classList.toggle('travel',t<finish)
    },
    fail(error:unknown){
      if(failure instanceof StartupError&&failure.reason==='lost')return
      failure=error instanceof StartupError?error:'load'
      loading.classList.add('failed')
      localize()
    }
  }
}
