import {MathUtils} from '../../vendor/three.module.min.js'
const {clamp}=MathUtils
const $=q=>document.querySelector(q)
const view=$('#view')
const keys=new Set()
const stick={x:0,y:0}
const input={pitch:.112,distance:4.78,sprint:false,keys,stick}
let timer
export function message(text) {
  const note=$('#notice')
  note.textContent=text
  note.hidden=false
  clearTimeout(timer)
  timer=setTimeout(()=>note.hidden=true,2100)
}

export function controls(player,motion,cycle,board,buyFood,sound) {
  const speaker=$('#sound')
  function volume(){
    speaker.title=sound.muted?'Unmute sound':'Mute sound'
    speaker.setAttribute('aria-label',speaker.title)
    speaker.setAttribute('aria-pressed',sound.muted)
    speaker.querySelector('use').setAttribute('href',sound.muted?'#silent':'#speaker')
  }
  volume()
  speaker.onclick=()=>{sound.toggle();volume();view.focus()}
  $('#board').onclick=()=>{board();view.focus()}
  $('#food').onclick=()=>{buyFood();view.focus()}
  const jump=$('#jump')
  $('#ride').onclick=()=>{cycle();view.focus()}
  jump.onpointerdown=e=>{
    jump.setPointerCapture(e.pointerId)
    if(motion.mode!=='walk')keys.add('Brake')
    else motion.jump()
  }
  jump.onlostpointercapture=()=>keys.delete('Brake')
  jump.onclick=e=>{
    if(!e.detail)motion.jump()
    view.focus()
  }
  function releaseStick(){
    stick.x=stick.y=0
    $('#stick div').style.transform=''
  }
  const pointers=new Map()
  const locked=()=>document.pointerLockElement===view
  const playing=()=>document.hasFocus()&&!$('dialog[open]')&&$('#arrival').hidden
  let resumeLook=false
  async function capture(){
    if(!view.requestPointerLock||!playing())return
    // A browser can reject a new lock immediately after Esc. Dragging still works.
    try{await view.requestPointerLock()}catch{}
  }
  document.addEventListener('pointerlockchange',()=>{
    pointers.clear()
    $('#lookHint').textContent=locked()?'Esc for cursor':'Click to look'
    if(locked()&&!playing())document.exitPointerLock()
  })
  function clear(){
    keys.clear()
    pointers.clear()
    if(motion.mode==='walk')motion.stopWalking()
    releaseStick()
    if(locked())document.exitPointerLock()
  }
  window.onblur=()=>{resumeLook=false;clear()}
  window.onkeydown=e=>{
    const dialog=$('dialog[open]')
    if(e.ctrlKey||e.altKey||e.metaKey||e.target.matches?.('input[type=search]'))return
    if(e.code==='KeyG'){
      if(e.repeat)return
      if(!dialog)$('#settingsButton').click()
      else if(dialog.id==='settings')dialog.close()
      return
    }
    if(e.target.matches?.('select'))return
    if(e.code==='KeyM'||e.code==='KeyC'){
      e.preventDefault()
      if(e.repeat)return
      const map=e.code==='KeyM'
      if(!dialog)$(map?'#mapButton':'#avatarButton').click()
      else if(dialog.id===(map?'map':'character'))dialog.close()
      return
    }
    if(dialog)return
    if(e.code==='Escape'&&locked())document.exitPointerLock()
    if(e.code==='KeyB'){
      if(!e.repeat)board()
      return
    }
    if(e.code==='KeyR'){
      if(!e.repeat)buyFood()
      return
    }
    if(e.code==='KeyV'){
      if(!e.repeat)cycle()
      return
    }
    if(e.code==='Space'){
      if(e.target.matches?.('button:focus-visible'))return
      e.preventDefault()
      if(!e.repeat)motion.jump()
    }
    keys.add(e.code)
    if(e.code.startsWith('Arrow')) e.preventDefault()
    if(e.code==='KeyF'&&!e.repeat)$('#fullscreen').click()
  }
  window.onkeyup=e=>keys.delete(e.code)
  for(const close of document.querySelectorAll('.close'))close.onclick=()=>close.closest('dialog').close()
  for(const dialog of document.querySelectorAll('dialog')){
    dialog.addEventListener('focusin',()=>{
      if(locked())resumeLook=true
      clear()
    })
    dialog.addEventListener('close',()=>{
      if($('dialog[open]'))return
      view.focus()
      if(resumeLook)capture()
      resumeLook=false
    })
    dialog.addEventListener('click',e=>{
      if(e.target!==dialog)return
      const r=dialog.getBoundingClientRect()
      if(e.clientX<r.left||e.clientY<r.top||e.clientX>r.right||e.clientY>r.bottom)dialog.close()
    })
  }
  const fullscreen=$('#fullscreen')
  fullscreen.hidden=!document.fullscreenEnabled
  fullscreen.onclick=async()=>{
    view.focus()
    try{
      if(document.fullscreenElement)await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    }catch{message('Fullscreen is unavailable here')}
  }
  document.onfullscreenchange=()=>fullscreen.setAttribute('aria-label',document.fullscreenElement?'Exit fullscreen':'Enter fullscreen')
  function look(dx,dy){
    player.yaw+=dx*.005
    input.pitch=clamp(input.pitch+dy*.004,-.18,1.18)
  }
  view.onmousemove=e=>{
    if(locked())look(e.movementX,e.movementY)
  }
  view.onpointerdown=e=>{
    if(locked())return
    view.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId,[e.clientX,e.clientY])
    if(e.pointerType==='mouse'&&e.button===0)capture()
  }
  view.onpointermove=e=>{
    const origin=pointers.get(e.pointerId)
    if(!origin||locked())return
    if(pointers.size===1) {
      look(e.clientX-origin[0],e.clientY-origin[1])
    } else {
      const [x,y]=[...pointers.values()].find(p=>p!==origin)
      input.distance=clamp(input.distance+(Math.hypot(origin[0]-x,origin[1]-y)-Math.hypot(e.clientX-x,e.clientY-y))*.04,3.2,15)
    }
    pointers.set(e.pointerId,[e.clientX,e.clientY])
  }
  view.onlostpointercapture=e=>pointers.delete(e.pointerId)
  view.onwheel=e=>input.distance=clamp(input.distance+e.deltaY*.009,3.2,15)
  const pad=$('#stick')
  pad.onpointerdown=e=>{pad.setPointerCapture(e.pointerId);pad.onpointermove(e)}
  pad.onpointermove=e=>{
    if(!pad.hasPointerCapture(e.pointerId))return
    const b=pad.getBoundingClientRect(),r=b.width*.31
    const dx=e.clientX-b.left-b.width/2, dy=e.clientY-b.top-b.height/2
    const n=Math.max(r,Math.hypot(dx,dy))
    stick.x=dx/n;stick.y=dy/n
    pad.firstElementChild.style.transform='translate('+stick.x*r+'px,'+stick.y*r+'px)'
  }
  pad.onlostpointercapture=releaseStick
  $('#sprint').onclick=()=>{
    view.focus()
    input.sprint=!input.sprint
    $('#sprint').setAttribute('aria-pressed',input.sprint)
  }
  return input
}
