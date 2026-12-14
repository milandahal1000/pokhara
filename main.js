import * as T from './vendor/three.module.min.js'
import {createAvatar,pedestrians} from './avatar.js'
import {indexCity,start,inside,onPath} from './city.js'
import {addHorizon,makeGround,loadTextures} from './landscape.js'
import {addBuildings} from './buildings.js'
import {addStreets,pathWidth} from './street.js'
import {lakeside,lakeBank} from './lakeside.js'
import {lighting} from './light.js'
import {createFoliage,setLeaves,wind} from './foliage.js'
import {createMotion} from './rides.js'
import {markets} from './markets.js'
import {createTraffic} from './traffic.js'
import {setupMap} from './map.js'
import {getHeight} from './terrain.js'
import {wardrobe} from './wardrobe.js'

const $=q=>document.querySelector(q)
const clamp=T.MathUtils.clamp
const player={...start}
const keys=new Set()
const stick={x:0,y:0}
const view=$('#view')
let pitch=.112, distance=4.78, sprint=false
let timer
function message(text) {
  const note=$('#notice')
  note.textContent=text
  note.hidden=false
  clearTimeout(timer)
  timer=setTimeout(()=>note.hidden=true,2100)
}

function controls(motion,cycle) {
  const jump=$('#jump')
  $('#ride').onclick=()=>{cycle();view.focus()}
  jump.onpointerdown=e=>{
    jump.setPointerCapture(e.pointerId)
    if(motion.vehicle)keys.add('Brake')
    else motion.jump()
  }
  jump.onlostpointercapture=()=>keys.delete('Brake')
  jump.onclick=e=>{
    if(!e.detail&&!motion.vehicle)motion.jump()
    view.focus()
  }
  function releaseStick(){
    stick.x=stick.y=0
    $('#stick div').style.transform=''
  }
  function clear(){
    keys.clear()
    releaseStick()
  }
  window.onblur=clear
  window.onkeydown=e=>{
    const dialog=$('dialog[open]')
    if(e.ctrlKey||e.altKey||e.metaKey||e.target.matches?.('input[type=search]'))return
    if(e.code==='KeyM'||e.code==='KeyC'){
      e.preventDefault()
      if(e.repeat)return
      const map=e.code==='KeyM'
      if(!dialog)$(map?'#mapButton':'#avatarButton').click()
      else if(dialog.id===(map?'map':'character'))dialog.close()
      return
    }
    if(dialog)return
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
    dialog.addEventListener('focusin',clear)
    dialog.addEventListener('close',()=>view.focus())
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
  const pointers=new Map()
  view.onpointerdown=e=>{
    view.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId,[e.clientX,e.clientY])
  }
  view.onpointermove=e=>{
    const origin=pointers.get(e.pointerId)
    if(!origin)return
    if(pointers.size===1) {
      player.yaw+=(e.clientX-origin[0])*.005
      pitch=clamp(pitch+(e.clientY-origin[1])*.004,-.18,1.18)
    } else {
      const [x,y]=[...pointers.values()].find(p=>p!==origin)
      distance=clamp(distance+(Math.hypot(origin[0]-x,origin[1]-y)-Math.hypot(e.clientX-x,e.clientY-y))*.04,3.2,15)
    }
    pointers.set(e.pointerId,[e.clientX,e.clientY])
  }
  view.onlostpointercapture=e=>pointers.delete(e.pointerId)
  view.onwheel=e=>distance=clamp(distance+e.deltaY*.009,3.2,15)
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
    sprint=!sprint
    $('#sprint').setAttribute('aria-pressed',sprint)
  }
}

function contact() {
  const c=document.createElement('canvas')
  c.width=c.height=64
  const ctx=c.getContext('2d'),g=ctx.createRadialGradient(32,32,2,32,32,32)
  g.addColorStop(0,'#160f08aa');g.addColorStop(1,'#160f0800')
  ctx.fillStyle=g;ctx.fillRect(0,0,64,64)
  const shadow=new T.Mesh(new T.PlaneGeometry(1.1,.84),new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false}))
  shadow.rotation.order="ZXY"
  return shadow
}

async function main(){
  const renderer=new T.WebGLRenderer({canvas:view,antialias:false,powerPreference:'high-performance'})
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  const [data,grid,textures]=await Promise.all([
    window.town || fetch('data/city.json').then(r=>r.json()),
    window.heights || fetch('data/heights.json').then(r=>r.json()),loadTextures()
  ])
  delete window.images
  setLeaves(textures.leaves)
  const elevation=getHeight(grid)
  const city=indexCity(data)
  const lakeEdges=[data.water[0],data.islands[0],data.water.find(p=>inside(13227.4,3586.5,p))].filter(Boolean)
  const scene=new T.Scene()
  scene.fog=new T.FogExp2(0x89a8bd,.0055)
  const camera=new T.PerspectiveCamera(55,1,.06,1250)
  let resolution=1
  function resize(){
    renderer.setPixelRatio(resolution*Math.min(window.devicePixelRatio,1.6,Math.sqrt(1850000/(innerWidth*innerHeight))))
    renderer.setSize(innerWidth,innerHeight,false)
    camera.aspect=innerWidth/innerHeight
    camera.fov=camera.aspect<.85?65:54
    camera.updateProjectionMatrix()
  }
  resize()
  window.addEventListener('resize',resize)
  const sun=new T.DirectionalLight(0xffe0ad,4.05)
  const sunDir=new T.Vector3(-.81,.56,-.33).normalize()
  sun.castShadow=true
  sun.shadow.radius=1.5
  sun.shadow.mapSize.set(2048,2048)
  Object.assign(sun.shadow.camera,{left:-27,right:27,bottom:-27,top:27,near:1,far:140})
  sun.shadow.normalBias=.026
  sun.shadow.bias=-.00016
  scene.add(sun,sun.target,new T.HemisphereLight(0xc4ddff,0xeac7ab,1.54))
  const render=lighting(renderer,camera,sun)
  const sky=addHorizon(scene,textures,sunDir),ground=makeGround(scene,textures,elevation)
  const shore=lakeside(textures)
  const avatar=createAvatar(),shadow=contact()
  const motion=createMotion(avatar.group)
  avatar.group.rotation.order='YXZ'
  const market=markets(scene,city,elevation),traffic=createTraffic(scene,city,elevation)
  data.places.push(...market.stops)
  // Limit the reflection pass to the lakefront, player and sky.
  for(const root of [shore.group,avatar.group])root.traverse(obj=>obj.layers.enable(1))
  scene.add(avatar.group,shadow,shore.group)
  const preview=wardrobe(avatar)
  const pedestriansOnStreets=pedestrians(scene,elevation)
  let district,obstacles=[]
  function nearProp(x,z){
    return obstacles.some(([a,b,r])=>(x-a)**2+(z-b)**2<(r+.22)**2)
  }
  function rebuild(){
    const {x,z}=player
    if(district) {
      scene.remove(district)
      district.traverse(obj=>{
        if(obj.isInstancedMesh)obj.dispose()
        else if(obj.isMesh)obj.geometry.dispose()
      })
    }
    district=new T.Group()
    district.userData.center={x,z}
    const local=city.nearby(x,z,235)
    const a=Math.round(x/8)*8,b=Math.round(z/8)*8
    ground(local,a,b)
    sky.place(a,b,elevation,local)
    shore.group.visible=Math.hypot(x-start.x,z-start.z)<300
    obstacles=shore.group.visible?[...shore.obstacles]:[]
    const trees=[]
    district.userData.paths=addStreets(local.roads,district,trees,city.blocked,obstacles,elevation)
    const bushes=[],grass=[]
    for(let i=Math.floor((x-132)/18);i<(x+132)/18;i++){
      for(let j=Math.floor((z-132)/18);j<(z+132)/18;j++){
        const seed=i*123+j*13
        const a=i*18+6*Math.sin(seed),b=j*18+6*Math.cos(seed*37)
        const park=local.parks.some(p=>inside(a,b,p))
        if (!park && Math.sin(seed*2)<.69)continue
        if(Math.hypot(a-start.x,b-start.z)<62||city.blocked(a,b,1.7)||nearProp(a,b))continue
        if(local.roads.some(([type,name,p])=>onPath(a,b,p,pathWidth(type,name)*.5+2.4)))continue
        const y=elevation(a,b)
        trees.push([a,y,b,6.7+Math.sin(seed*7)*2.2])
        obstacles.push([a,b,.29])
        if (park) {
          bushes.push([a+1,y,b,.84])
          for(let k=0;k<8;k++)grass.push([a+1.2*Math.cos(k),y,b+1.2*Math.sin(k),.36])
        }
      }
    }
    for(const bank of lakeEdges){
      if(local.water.includes(bank)||local.islands.includes(bank))lakeBank(district,bank,grass,bushes,elevation)
    }
    for(const [a,b,h] of [
      [-663,282,11],[-663,272,9],[-658,284,8],[-649,270,10],[-645,264,8],[-644,290,7],[-635,295,7],
      [-642,279,8],[-620,275,11],[-616,296,10],
      [-1494,964,9],[-1503,966,7],[-1464,985,8],[-1458,977,10],[-1485,958,9],[-1451,981,6]
    ]){
      if(Math.hypot(x-a,z-b)>130||city.blocked(a,b,1)||nearProp(a,b))continue
      const y=elevation(a,b)
      trees.push([a,y,b,h])
      obstacles.push([a,b,.45])
      for(let i=0;i<6;i++){
        const u=a+.74*Math.sin(i),v=b+.74*Math.cos(i)
        bushes.push([u,elevation(u,v),v,.63+Math.sin(a+i)*.2])
      }
    }
    district.add(createFoliage(trees,bushes,grass,elevation))
    addBuildings(local.buildings,district,textures,elevation,local.roads)
    market.place(district,local,obstacles)
    traffic.place(local.roads,player,obstacles)
    scene.add(district)
  }
  const open=(a,b)=>!nearProp(a,b)&&!city.blocked(a,b)&&!traffic.blocked(a,b)
  function fits(x,z,yaw,vehicle){
    const check=offset=>open(x-offset*Math.sin(yaw),z+offset*Math.cos(yaw))
    return check(vehicle.front)&&check(vehicle.rear)
  }
  function setMode(mode){
    motion.setMode(mode)
    const riding=!!motion.vehicle,ride=$('#ride'),jump=$('#jump')
    const label={walk:'Ride',bike:'Bicycle',scooter:'E-scooter'}[mode]
    const next={walk:'Ride a bicycle',bike:'Ride an electric scooter',scooter:'Walk'}[mode]
    ride.title=next+' (V)'
    ride.setAttribute('aria-label',next)
    ride.classList.toggle('active',riding)
    ride.querySelector('span').textContent=label
    ride.querySelector('use').setAttribute('href',mode==='scooter'?'#scooter':'#bike')
    jump.querySelector('use').setAttribute('href',riding?'#brake':'#leap')
    jump.setAttribute('aria-label',riding?'Brake':'Jump')
    $('#sprint').setAttribute('aria-label',riding?'Boost':'Run')
    $('#moveHint').textContent=riding?'Ride / steer':'Move'
    $('#runHint').textContent=riding?'Boost':'Run'
    $('#jumpHint').textContent=riding?'Brake':'Jump'
    avatar.group.rotation.set(0,-player.yaw,0)
    shadow.scale.y=riding?2:1
  }
  function cycle(){
    if(motion.air)return
    const mode={walk:'bike',bike:'scooter',scooter:'walk'}[motion.mode]
    setMode(mode)
    if(motion.vehicle&&!fits(player.x,player.z,player.yaw,motion.vehicle)){
      setMode('walk')
      return message('Move to an open spot to ride')
    }
    message({walk:'On foot',bike:'Bicycle',scooter:'Electric scooter'}[mode])
  }
  function travel(place){
    const previous={...player}
    player.x=place.x
    player.z=place.z
    player.yaw=place.yaw
    pitch=place.pitch??.112
    distance=place.distance??4.78
    rebuild()
    if (nearProp(player.x,player.z)||city.blocked(player.x,player.z)){
      const free=city.arrival(player.x,player.z,(a,b)=>!nearProp(a,b))
      if(!free || Math.hypot(free.x-player.x,free.z-player.z)>65){
        Object.assign(player,previous)
        rebuild()
        return false
      }
      player.x=free.x
      player.z=free.z
    }
    setMode('walk')
    $('#notice').hidden=true
    keys.clear()
    return true
  }
  travel(start)
  const hud=setupMap(city,player,travel,grid)
  controls(motion,cycle)
  const pressed=(a,b)=>Number(keys.has(a)||keys.has(b))
  function move(dt){
    const boost=pressed('ShiftLeft','ShiftRight')||sprint
    let f=clamp(pressed('KeyW','ArrowUp')-pressed('KeyS','ArrowDown')-stick.y,-1,1)
    let side=clamp(pressed('KeyD','ArrowRight')-pressed('KeyA','ArrowLeft')+stick.x,-1,1)
    const {vehicle}=motion
    const {x,z}=player
    player.yaw+=dt*1.85*(pressed('KeyE')-pressed('KeyQ'))
    let speed=boost?7:2.8
    if(vehicle){
      motion.accelerate(dt,f,boost,pressed('Space','Brake'))
      player.yaw+=dt*side*1.85
      const steering=side||motion.speed
      if(steering&&fits(x,z,player.yaw,vehicle))avatar.group.rotation.y=-player.yaw
      avatar.group.rotation.z=T.MathUtils.damp(avatar.group.rotation.z,-side*motion.speed*.016,7,dt)
      f=1;side=0;speed=motion.speed
    }
    if(!speed||(!f&&!side))return 0
    const heading=vehicle?-avatar.group.rotation.y:player.yaw
    const sin=Math.sin(heading),cos=Math.cos(heading)
    const step=dt*speed/Math.max(1,Math.hypot(f,side))
    const dx=(sin*f+cos*side)*step,dz=(-cos*f+sin*side)*step
    const steps=Math.ceil(Math.hypot(dx,dz)/.2)
    for(let i=0;i<steps;i++){
      const a=player.x+dx/steps, b=player.z+dz/steps
      if(vehicle&&(!open(a,b)||!fits(a,b,heading,vehicle))){
        motion.speed=0
        break
      }
      if(vehicle||open(a,b)){player.x=a;player.z=b}
      else if(open(a,player.z))player.x=a
      else if(open(player.x,b))player.z=b
    }
    if (player.x===x && player.z===z)return 0
    if(vehicle)motion.spin(Math.sign(speed)*Math.hypot(player.x-x,player.z-z))
    else{
      const turn=Math.atan2(x-player.x,z-player.z)-avatar.group.rotation.y
      avatar.group.rotation.y+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-16*dt))
    }
    const center=district.userData.center
    if(Math.hypot(player.x-center.x,player.z-center.z)>55)rebuild()
    return Math.hypot(player.x-x,player.z-z)/Math.max(dt,.001)
  }
  let last=0,time=0,sample=0,frames=0
  const frame=now=>{
    const dt=Math.min(.10,(now-last)*.001)
    last=now
    if($('#character').open){preview(dt);return}
    if($('#map').open)return
    time+=dt
    // Preserve detail on fast GPUs and avoid resizing on single slow frames.
    sample+=dt
    frames++
    if(sample>=3){
      const fps=frames/sample
      const scale=fps<21 ? .82 : fps>42 ? 1 : resolution
      if(scale!==resolution){resolution=scale;resize()}
      sample=frames=0
    }
    const previous=elevation(player.x,player.z)
    const speed=move(dt)
    const {x,z,yaw}=player
    const y=elevation(x,z)
    motion.step(dt,y-previous)
    avatar.update(dt,speed,motion)
    if(motion.vehicle){
      const {front,rear}=motion.vehicle
      const heading=-avatar.group.rotation.y
      const groundAt=d=>elevation(x-d*Math.sin(heading),z+d*Math.cos(heading))
      avatar.group.rotation.x=Math.atan2(groundAt(front)-groundAt(rear),rear-front)
    }
    avatar.group.position.set(x,y+motion.air,z)
    shadow.material.opacity=1-.75*Math.min(1,motion.air)
    shadow.position.set(x,y+.014,z)
    shadow.rotation.x=-Math.PI/2+Math.atan2(elevation(x,z-.5)-elevation(x,z+.5),1)
    shadow.rotation.z=Math.atan2(elevation(x+.5,z)-elevation(x-.5,z),1)
    const sin=Math.sin(yaw),cos=Math.cos(yaw)
    const target=y+1.68+motion.air*.36,rise=Math.tan(pitch)
    let arm=distance*Math.cos(pitch)
    for(let k=.32;k<arm+.18;k+=.24){
      const a=x-k*sin,b=z+k*cos
      if(city.blocked(a,b,.20,true)||market.occludes(a,target+k*rise,b)||traffic.blocked(a,b,.16)){
        arm=Math.max(.24,k-.27)
        break
      }
    }
    const height=Math.max(elevation(x-arm*sin,z+arm*cos)+.45,target+arm*rise)
    avatar.group.visible=arm>.8
    camera.position.set(x-arm*sin,height,z+arm*cos)
    camera.lookAt(x,target,z)
    const a=Math.round(x),b=Math.round(z)
    sun.target.position.set(a,y,b)
    sun.position.copy(sun.target.position).addScaledVector(sunDir,72)
    wind(time)
    shore.animate(time,dt,player)
    market.update(time,dt,player)
    traffic.update(dt,player)
    pedestriansOnStreets(district.userData.paths,time,dt,player,open)
    sky.update(renderer,camera,time)
    hud()
    render(scene)
  }
  frame(0)
  $('#loading').remove()
  renderer.setAnimationLoop(frame)
}
main().catch(error=>{
  console.error(error)
  $('#loading').textContent='Unable to load Pokhara. Open Pokhara.html in a browser with WebGL 2 enabled. '+error.message
})
