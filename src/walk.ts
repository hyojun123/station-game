import * as T from 'three'
import { Soundscape } from './audio'
import { waterMargin, splash } from './waterline'
import { transit, tremor, reveal, collapse } from './transit'
import type { stationUI } from './ui'
import type { createAvatar } from './avatar'
import type { createFpsGame } from './fpsGame'
import { chaseCamera } from './chase'
import { StepCycle, paceScale, runSpeed, walkSpeed } from './steps'
import { constrainNav, moveNav, floorPresets, type FloorId } from './navMesh'

const {damp,clamp}=T.MathUtils
const start=floorPresets['1F']
const isMovementKey=(code:string)=>/^Key[WASD]$/.test(code)
const isRunKey=(code:string)=>code==='ShiftLeft'||code==='ShiftRight'
const floorKeys:Record<string,FloorId>={
  F1:'3F',F2:'2F',F3:'1F',F4:'B1',F5:'B2',F6:'B3'
}

export function walker(canvas:HTMLCanvasElement, camera:T.PerspectiveCamera, ui:ReturnType<typeof stationUI>,avatar?:ReturnType<typeof createAvatar>) {
  const chase=chaseCamera(canvas,camera)
  const cam=avatar?.cam
  const player=avatar?.root??new T.Object3D()
  let fps:ReturnType<typeof createFpsGame>|undefined
  const pos=new T.Vector3(start.x,start.y,start.z)
  let currentFloor:FloorId='1F'
  let heldYaw:number|undefined
  const velocity=new T.Vector2()
  const target=new T.Vector2()
  const last=new T.Vector3()
  const keys=new Set<string>()
  const audio=new Soundscape()
  const help=(show:boolean)=>document.body.classList.toggle('help',show)
  let pitch=start.pitch,yaw=start.yaw,facing=yaw
  const steps=new StepCycle()
  let aim=yaw,tilt=pitch,crouch=0
  let dragging=false, crouchToggle=false
  let lookPointerId:number|null=null, lookX=0, lookY=0
  let stickPointerId:number|null=null, stickX=0, stickY=0
  let turnFrom:number|undefined
  let tiltFrom=0, manual=false
  const stick=document.getElementById('stick')
  const stickKnob=document.getElementById('stickKnob')
  const btnCrouch=document.getElementById('btnCrouch')
  const btnMute=document.getElementById('btnMute')
  const btnRestart=document.getElementById('btnRestart')
  function resetStick(){
    stickPointerId=null
    stickX=0; stickY=0
    stick?.classList.remove('active')
    if(stickKnob)stickKnob.style.transform=''
  }
  function updateStick(clientX:number,clientY:number){
    if(!stick||!stickKnob)return
    const rect=stick.getBoundingClientRect()
    const radius=rect.width*.34
    const dx=clientX-(rect.left+rect.width*.5)
    const dy=clientY-(rect.top+rect.height*.5)
    const dist=Math.hypot(dx,dy)
    const clamped=Math.min(dist,radius)
    const nx=dist>0?dx/dist:0, ny=dist>0?dy/dist:0
    const mag=clamped/radius
    stickKnob.style.transform=`translate(${(nx*clamped).toFixed(1)}px,${(ny*clamped).toFixed(1)}px)`
    if(mag<.08){stickX=0;stickY=0}
    else{
      const scaled=(mag-.08)/.92
      stickX=nx*scaled
      stickY=-ny*scaled
    }
  }
  function move(dx:number,dy:number) {
    if(transit.seconds>=0 && (dx||dy))manual=true
    const adsScale=fps?fps.getFovMultiplier():1
    aim-=clamp(dx,-350,350)*.00192*adsScale
    tilt=clamp(tilt-clamp(dy,-350,350)*.00192*adsScale,-1.08,.55)
    if(chase.firstPerson)fps?.addLookDelta(dx,dy)
  }
  const locked=()=>document.pointerLockElement===canvas
  function begin(){
    transit.running=true
    audio.start()
    if(!chase.streaming)help(false)
  }
  function resetPointer(){
    dragging=false
    if(lookPointerId!==null && canvas.hasPointerCapture(lookPointerId))canvas.releasePointerCapture(lookPointerId)
    lookPointerId=null
    resetStick()
  }
  function clear(){
    resetPointer()
    keys.clear()
    heldYaw=undefined
    velocity.set(0,0)
    fps?.setFiring(false)
    fps?.setAds(false)
  }
  function goToFloor(floor:FloorId){
    const p=floorPresets[floor]
    pos.set(p.x,p.y,p.z)
    currentFloor=constrainNav(pos)
    aim=yaw=p.yaw
    tilt=pitch=p.pitch
    facing=yaw
    velocity.set(0,0)
    steps.reset()
    ui.setFloor(currentFloor)
    ui.closeMap()
    begin()
  }
  ui.bindFloorSelect(goToFloor)
  ui.setFloor(currentFloor)

  function restart(){
    pos.set(start.x,start.y,start.z)
    currentFloor=constrainNav(pos)
    aim=yaw=start.yaw
    tilt=pitch=start.pitch
    facing=yaw
    chase.restart()
    avatar?.restart()
    steps.reset()
    crouch=0
    crouchToggle=false
    btnCrouch?.setAttribute('aria-pressed','false')
    transit.restart()
    ui.resetCrossing()
    ui.setFloor(currentFloor)
    fps?.restartCombat()
    begin()
    clear()
  }
  function nextMode(){
    if(!cam)return
    chase.nextMode()
    help(!locked() || chase.streaming)
    if(!chase.firstPerson && !chase.streaming)return
    resetPointer()
    for(const code of keys)if(!isMovementKey(code) && !isRunKey(code))keys.delete(code)
    if([...keys].some(isMovementKey))heldYaw??=chase.viewYaw
    else velocity.set(0,0)
    steps.turn=0
    if(transit.seconds>=0)manual=true
    if(chase.streaming){
      if(locked())document.exitPointerLock()
      void cam.start()
    }else{
      cam.stop()
      aim=yaw=facing
    }
  }
  document.getElementById('mode')!.onclick=nextMode
  window.addEventListener('pagehide',()=>{if(chase.streaming)nextMode()})
  document.addEventListener('pointerlockchange',()=>{
    if(chase.streaming || locked())resetPointer()
    else clear()
    if(chase.streaming && locked())document.exitPointerLock()
    help(!locked())
  })
  window.addEventListener('blur',()=>{clear();audio.pause()})
  window.addEventListener('focus',()=>{if(transit.running)audio.start()})
  canvas.addEventListener('contextmenu',e=>e.preventDefault())
  canvas.addEventListener('pointerdown',event=>{
    if(!document.body.classList.contains('ready'))return
    if(ui.isMapOpen()){ui.closeMap();return}
    if(event.button===2){
      // Not cancelled: that would also withhold the mouse events the chord
      // handler below relies on while this button is held.
      if(chase.firstPerson)fps?.setAds(true)
      return
    }
    if(chase.streaming || event.pointerType==='touch'){
      if(chase.streaming){
        if(event.pointerType!=='mouse'||event.button!==0)return
        canvas.focus()
      }else begin()
      if(lookPointerId===null){
        lookPointerId=event.pointerId
        lookX=event.clientX
        lookY=event.clientY
        try { canvas.setPointerCapture(event.pointerId) } catch { /* ignore */ }
      }
      return
    }
    if(event.button!==0)return
    dragging=true
    begin()
    canvas.focus()
    if(locked() && chase.firstPerson){
      fps?.setFiring(true)
    }else if(!locked()) {
      try {void canvas.requestPointerLock?.()?.catch(()=>{})} catch { /* drag */ }
    }
  })
  canvas.addEventListener('pointermove',event=>{
    if(event.pointerId===lookPointerId){
      const dx=event.clientX-lookX, dy=event.clientY-lookY
      lookX=event.clientX; lookY=event.clientY
      if(chase.streaming)chase.orbit(dx,dy)
      else move(dx*1.45,dy*1.45)
    }
  })
  const endLook=(event:PointerEvent)=>{
    if(event.pointerId===lookPointerId)lookPointerId=null
  }
  canvas.addEventListener('pointerup',endLook)
  canvas.addEventListener('pointercancel',endLook)
  canvas.addEventListener('lostpointercapture',endLook)
  canvas.addEventListener('dblclick',()=>{if(chase.streaming)chase.front()})
  canvas.addEventListener('touchend',()=>{if(transit.running)audio.start()},{passive:true})

  if(stick){
    stick.addEventListener('pointerdown',event=>{
      if(!document.body.classList.contains('ready') || stickPointerId!==null)return
      event.stopPropagation()
      begin()
      stickPointerId=event.pointerId
      stick.classList.add('active')
      try { stick.setPointerCapture(event.pointerId) } catch { /* ignore */ }
      updateStick(event.clientX,event.clientY)
    })
    stick.addEventListener('pointermove',event=>{
      if(event.pointerId!==stickPointerId)return
      event.stopPropagation()
      updateStick(event.clientX,event.clientY)
    })
    const endStick=(event:PointerEvent)=>{
      if(event.pointerId===stickPointerId)resetStick()
    }
    stick.addEventListener('pointerup',endStick)
    stick.addEventListener('pointercancel',endStick)
  }

  window.addEventListener('pointerup',e=>{
    if(e.button===0){dragging=false;fps?.setFiring(false)}
    if(e.button===2){fps?.setAds(false)}
  })
  // Only the first button of a chord raises pointerdown and only the last
  // raises pointerup. A trigger pulled while aiming (or a sight raised while
  // firing) arrives as a pointermove naming the changed button, so read those
  // too, with the plain mouse events as a fallback.
  function chord(button:number,buttons:number){
    if(!chase.firstPerson||chase.streaming)return
    if(button===0){
      const down=(buttons&1)!==0
      if(!down)dragging=false
      fps?.setFiring(down&&locked())
    }
    if(button===2)fps?.setAds((buttons&2)!==0)
  }
  window.addEventListener('pointermove',e=>{
    if(e.pointerType==='mouse'&&e.button>=0)chord(e.button,e.buttons)
  })
  window.addEventListener('mousedown',e=>{
    if(e.target===canvas&&document.body.classList.contains('ready')&&!ui.isMapOpen())chord(e.button,e.buttons)
  })
  window.addEventListener('mouseup',e=>chord(e.button,e.buttons))
  window.addEventListener('mousemove',e=>{
    if(!chase.streaming && (locked()||dragging))move(e.movementX,e.movementY)
  })
  function cross(){
    ui.acknowledgeTravel()
    if(!chase.streaming)begin()
    transit.travel()
    canvas.focus()
  }
  document.querySelectorAll('#cross,#mobileCross,#returnHint').forEach(button=>button.addEventListener('click',cross))
  btnCrouch?.addEventListener('click',()=>{
    begin()
    crouchToggle=!crouchToggle
    btnCrouch.setAttribute('aria-pressed',String(crouchToggle))
  })
  btnMute?.addEventListener('click',()=>{
    begin()
    const muted=audio.toggle()
    fps?.setMuted(muted)
    btnMute.setAttribute('aria-pressed',String(muted))
  })
  btnRestart?.addEventListener('click',restart)
  window.addEventListener('keydown',e=>{
    if(e.metaKey||e.ctrlKey||e.altKey||e.repeat||!document.body.classList.contains('ready'))return
    if(e.target instanceof HTMLSelectElement && e.code.startsWith('Arrow'))return
    if(e.code==='KeyG'){
      if(locked())document.exitPointerLock()
      ui.toggleMap()
      return
    }
    if(e.code==='Escape' && ui.isMapOpen()){
      ui.closeMap()
      return
    }
    if(floorKeys[e.code]){
      e.preventDefault()
      goToFloor(floorKeys[e.code])
      return
    }
    if(chase.firstPerson){
      if(e.code==='Digit1'){fps?.switchWeapon(0);return}
      if(e.code==='Digit2'){fps?.switchWeapon(1);return}
      if(e.code==='KeyQ'){fps?.switchWeapon();return}
      if(e.code==='KeyB'){fps?.toggleCombat();return}
      if(e.code==='KeyR'){fps?.reload();return}
    }
    if(e.code==='KeyF'){ui.toggleReflections();return}
    if(e.code==='KeyH'){document.body.classList.toggle('help'); return}
    if(e.code==='KeyM'){const muted=audio.toggle();fps?.setMuted(muted);btnMute?.setAttribute('aria-pressed',String(muted));return}
    if(e.code==='KeyP'){ui.togglePerf();return}
    if(e.code==='KeyT'){e.preventDefault();cross();return}
    if(e.code==='Escape'){clear();help(true);return}
    if(e.code==='KeyV'){nextMode();return}
    const {streaming}=chase
    if(streaming && e.code==='KeyN'){cam?.recenter();return}
    if(!streaming && e.code==='Backquote'){restart();return}
    const lookOrCrouch=!streaming && /^(KeyC|Arrow(Up|Down|Left|Right))$/.test(e.code)
    if(!isMovementKey(e.code) && !isRunKey(e.code) && !lookOrCrouch)return
    e.preventDefault()
    if(isMovementKey(e.code))heldYaw=undefined
    keys.add(e.code)
    begin()
  })
  window.addEventListener('keyup',e=>{
    if(keys.delete(e.code) && isMovementKey(e.code))heldYaw=undefined
  })
  const down=(code:string)=>Number(keys.has(code))
  function update(dt:number,t:number){
    const {streaming}=chase
    const time=transit.seconds
    if(time<0){
      manual=false
      turnFrom=undefined
    }
    move(857*dt*(down('ArrowRight')-down('ArrowLeft')),631*dt*(down('ArrowDown')-down('ArrowUp')))
    const strafe=clamp(down('KeyD')-down('KeyA')+stickX,-1,1)
    const forward=clamp(down('KeyW')-down('KeyS')+stickY,-1,1)
    const stickMag=Math.hypot(stickX,stickY)
    if(!streaming && !transit.manual && time>.4 && time<4.5) {
      if(strafe||forward)manual=true
      if(!manual){
        if(turnFrom===undefined){turnFrom=aim;tiltFrom=tilt}
        const u=T.MathUtils.smootherstep(time,.67,4.18)
        const arc=-.396-turnFrom
        aim=turnFrom+Math.atan2(Math.sin(arc),Math.cos(arc))*u
        tilt=T.MathUtils.lerp(tiltFrom,.117,u)
      }
    }
    yaw=damp(yaw,aim,26,dt)
    pitch=damp(pitch,tilt,25,dt)
    crouch=damp(crouch,streaming?0:Math.max(down('KeyC'),crouchToggle?1:0),10,dt)
    const fast=down('ShiftLeft')||down('ShiftRight')||stickMag>.85
    const pace=(fast?runSpeed:walkSpeed)*(1-crouch*.58)
    const moveScale=Math.min(1,Math.hypot(strafe,forward))
    const viewYaw=heldYaw??(streaming?chase.viewYaw:yaw)
    const sin=Math.sin(viewYaw),cos=Math.cos(viewYaw)
    target.set(strafe*cos-forward*sin,-forward*cos-strafe*sin)
    if(target.lengthSq()>0)target.normalize().multiplyScalar(pace*moveScale)
    const fixedFacing=streaming || heldYaw!==undefined
    let rotation=0,brake=0
    if(fixedFacing){
      if(target.lengthSq()){
        const lateral=(target.y*Math.sin(facing)-target.x*Math.cos(facing))/target.length()
        target.multiplyScalar(paceScale(lateral))
      }
      steps.steer(dt,0)
    }else{
      const desired=target.lengthSq()?Math.atan2(-target.x,-target.y)-facing:0
      const angle=Math.atan2(Math.sin(desired),Math.cos(desired))
      rotation=steps.steer(dt,angle)
      facing+=rotation
      if(!chase.firstPerson)brake=T.MathUtils.smoothstep(Math.abs(angle),.38,1.92)
      target.multiplyScalar(1-.96*brake)
    }
    velocity.lerp(target,1-Math.exp(-dt*(target.lengthSq()?10+2*brake:14)))
    last.copy(pos)
    if(velocity.lengthSq()>0){
      const nextFloor=moveNav(pos,velocity.x*dt,velocity.y*dt)
      if(nextFloor!==currentFloor){
        currentFloor=nextFloor
        ui.setFloor(currentFloor)
      }
    }
    const dx=pos.x-last.x, dz=pos.z-last.z
    const traveled=Math.hypot(dx,dz)
    const speed=traveled/Math.max(.0001,dt)
    if(fixedFacing && traveled>.00001)steps.direction=Math.atan2(dx,dz)-(facing+Math.PI)
    else if(!fixedFacing && moveScale)steps.direction=0
    if(steps.advance(dt,traveled,speed,crouch,rotation)){
      const side=Math.floor(steps.cycle/Math.PI)%2?.111:-.111
      const heading=facing
      const x=pos.x+side*Math.cos(heading)-.17*Math.sin(heading)
      const z=pos.z-side*Math.sin(heading)-.17*Math.cos(heading)
      const onLine1=Math.abs(pos.y)<.7
      const wet=onLine1 && transit.age.value>.5?T.MathUtils.smoothstep(waterMargin(x,z),0,.21):0
      if(wet>0)splash(x,z,t)
      audio.step(Math.max(speed,Math.abs(steps.turn)),onLine1 && Math.abs(pos.x)>2.95,wet,side)
    }
    const {weight}=steps
    player.position.set(pos.x,pos.y,pos.z)
    player.rotation.y=facing+Math.PI
    const motion=weight+.39*steps.run
    const opacity=chase.update(dt,t,player,yaw,pitch,crouch,motion,steps.cycle,strafe,yaw-aim)
    if(chase.firstPerson && fps){
      const rec=fps.getRecoilOffset()
      camera.rotation.x+=rec.pitch
      camera.rotation.y+=rec.yaw
    }
    audio.position(pos.x,pos.z,chase.viewYaw)
    const blend=chase.blend
    if(avatar){
      avatar.opacity=opacity
      avatar.update(dt,t,steps,crouch,blend>0?{
        capture:avatar.cam.capture,lens:camera.position,blend
      }:undefined)
    }
    if(time>=0 && blend<1) {
      const kick=(1-blend)*(.51*tremor(time,.68)+tremor(time,reveal)+1.26*tremor(time,collapse))
      const tide=(1-blend)*transit.field.value.z
      camera.rotation.x+=.032*kick+.0026*tide*Math.sin(1.9*time)
      camera.rotation.y+=.009*kick*Math.cos(63*time)
      camera.rotation.z+=.019*kick+.014*tide*Math.cos(.79*time)
      camera.position.y+=.058*kick
    }
    return motion
  }
  return {
    update,
    goToFloor,
    bindFps(game:ReturnType<typeof createFpsGame>){
      fps=game
      ui.bindFpsActions(
        ()=>game.toggleCombat(),
        ()=>game.restartCombat(),
        (i:0|1)=>game.switchWeapon(i)
      )
    },
    get position(){return pos},
    get firstPerson(){return chase.firstPerson},
    get z(){return pos.z},
    get y(){return pos.y},
    get floor(){return currentFloor},
    get streaming(){return chase.streaming || chase.blend>0}
  }
}
