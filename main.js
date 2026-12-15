import {message,controls} from './src/interface/controls.js'
import * as T from './vendor/three.module.min.js'
import {pedestrians} from './src/simulation/pedestrians/walkers.js'
import {createAvatar} from './src/simulation/character/avatar.js'
import {indexCity,start,waterLevel} from './src/world/city.js'
import {addHorizon} from './src/world/terrain/landscape.js'
import {districts} from './src/world/district.js'
import {weather} from './src/rendering/weather/weather.js'
import {loadTextures} from './src/rendering/materials/textures.js'
import {viewport} from './src/rendering/graphics/profiles.js'
import {settingsMenu,readSettings} from './src/interface/settings/settings.js'
import {lakeside} from './src/world/landmarks/lakeside.js'
import {lighting} from './src/rendering/lighting/light.js'
import {setLeaves,wind} from './src/world/vegetation/foliage.js'
import {createMotion} from './src/simulation/transport/rides.js'
import {markets} from './src/world/buildings/markets.js'
import {createTraffic} from './src/simulation/traffic/traffic.js'
import {setupMap} from './src/interface/map/map.js'
import {getHeight} from './src/world/terrain/terrain.js'
import {boating} from './src/simulation/transport/boating.js'
import {templeSites} from './src/world/landmarks/temples.js'
import {waterfalls} from './src/world/landmarks/waterfalls.js'
import {cinema} from './src/interface/cinema.js'
import {createSound} from './src/simulation/audio/sound.js'
import {wardrobe} from './src/interface/customization/wardrobe.js'
import {conversation} from './src/interface/conversation.js'

const $=q=>document.querySelector(q)
const clamp=T.MathUtils.clamp
const player={...start}
const view=$('#view')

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
  const settings=readSettings()
  const [data,grid,pack]=await Promise.all([
    window.town || fetch('data/city.json').then(r=>r.json()),
    window.heights || fetch('data/heights.json').then(r=>r.json()),loadTextures(settings)
  ])
  const {textures}=pack
  delete window.images
  setLeaves(textures.leaves)
  const elevation=getHeight(grid)
  const city=indexCity(data)
  city.temples=templeSites(city)
  city.falls=waterfalls(city,elevation,textures,settings)
  const scene=new T.Scene(),sound=createSound(scene,city,settings,conversation)
  scene.fog=new T.FogExp2(0x89a8bd,.0055)
  const camera=new T.PerspectiveCamera(55,1,.06,4000)
  const arrival=cinema(camera,city,elevation,player)
  const screen=viewport(renderer,camera,settings)
  const sun=new T.DirectionalLight(0xffe0ad,4.05)
  const sunDir=new T.Vector3(-.81,.56,-.33).normalize()
  sun.castShadow=true
  sun.shadow.radius=1.5
  sun.shadow.mapSize.setScalar(Math.min(settings.profile.shadow,renderer.capabilities.maxTextureSize))
  Object.assign(sun.shadow.camera,{left:-27,right:27,bottom:-27,top:27,near:1,far:140})
  sun.shadow.normalBias=.026
  sun.shadow.bias=-.00016
  scene.add(sun,sun.target)
  const climate=weather(scene,sun,sunDir,settings)
  const render=lighting(renderer,camera,sun,settings)
  const sky=addHorizon(scene,textures,sunDir,settings)
  const shore=lakeside(textures,settings)
  const avatar=createAvatar(),shadow=contact()
  const motion=createMotion(avatar.group)
  const boats=boating(shore.group,avatar,city,player,motion,settings)
  const boardButton=$('#board')
  avatar.group.rotation.order='YXZ'
  const market=markets(scene,city,elevation),traffic=createTraffic(scene,city,elevation,settings)
  data.places.push(...market.stops)
  // Limit the reflection pass to the lakefront, player and sky.
  for(const root of [shore.group,avatar.group])root.traverse(obj=>obj.layers.enable(1))
  scene.add(avatar.group,shadow,shore.group)
  const preview=wardrobe(avatar)
  const pedestriansOnStreets=pedestrians(scene,elevation,settings)
  const world=districts({city,scene,player,sky,shore,textures,market,traffic,elevation,settings})
  const {rebuild,open,nearProp}=world
  settingsMenu(settings,()=>{
    screen.change()
    pack.change()
    sun.shadow.map?.dispose()
    sun.shadow.map=null
    sun.shadow.mapSize.setScalar(Math.min(settings.profile.shadow,renderer.capabilities.maxTextureSize))
    rebuild(true)
  })
  function fits(x,z,yaw,vehicle){
    const check=offset=>open(x-offset*Math.sin(yaw),z+offset*Math.cos(yaw))
    return check(vehicle.front)&&check(vehicle.rear)
  }
  function setMode(mode){
    motion.setMode(mode)
    player.boating=mode==='boat'
    if(!player.boating)boats.dock()
    shadow.visible=!player.boating
    const riding=mode!=='walk',ride=$('#ride'),jump=$('#jump')
    ride.hidden=player.boating
    boardButton.querySelector('span').textContent=player.boating?'Return to dock':'Board boat'
    const label={walk:'Ride',bike:'Bicycle',scooter:'E-scooter',boat:'Boat'}[mode]
    const next={walk:'Ride a bicycle',bike:'Ride an electric scooter',scooter:'Walk',boat:'Return to dock'}[mode]
    ride.title=next+' (V)'
    ride.setAttribute('aria-label',next)
    ride.classList.toggle('active',riding)
    ride.querySelector('span').textContent=label
    ride.querySelector('use').setAttribute('href',mode==='scooter'?'#scooter':'#bike')
    jump.querySelector('use').setAttribute('href',riding?'#brake':'#leap')
    jump.setAttribute('aria-label',riding?'Brake':'Jump')
    $('#sprint').setAttribute('aria-label',riding?'Boost':'Run')
    $('#moveHint').textContent=player.boating?'Row / steer':riding?'Ride / steer':'Move'
    $('#runHint').textContent=riding?'Boost':'Run'
    $('#jumpHint').textContent=riding?'Brake':'Jump'
    avatar.group.rotation.set(0,-player.yaw,0)
    shadow.scale.y=riding?2:1
  }
  let landing
  function board(){
    if(player.boating)return travel(landing)
    const previous={...player,pitch:input.pitch,distance:input.distance}
    if(!boats.board())return message('Walk to the end of the Lakeside Boat Dock')
    landing=previous
    input.pitch=.23
    input.distance=7.3
    keys.clear()
    setMode('boat')
  }
  function cycle(){
    if(player.boating)return board()
    if(motion.air)return
    const mode={walk:'bike',bike:'scooter',scooter:'walk'}[motion.mode]
    setMode(mode)
    if(motion.vehicle&&!fits(player.x,player.z,player.yaw,motion.vehicle)){
      setMode('walk')
      return message('Move to an open spot to ride')
    }
    message({walk:'On foot',bike:'Bicycle',scooter:'Electric scooter'}[mode])
  }
  function travel(place,destination){
    const previous={...player}
    player.x=place.x
    player.z=place.z
    player.yaw=place.yaw
    input.pitch=place.pitch??.112
    input.distance=place.distance??4.78
    rebuild()
    if(world.blocked(player.x,player.z)){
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
    arrival.play(destination)
    $('#notice').hidden=true
    keys.clear()
    return true
  }
  const input=controls(player,motion,cycle,board,sound)
  const {keys,stick}=input
  travel(start)
  const hud=setupMap(city,player,travel,grid)
  const pressed=(a,b)=>Number(keys.has(a)||keys.has(b))
  function move(dt,now){
    const boost=pressed('ShiftLeft','ShiftRight')||input.sprint
    let f=clamp(pressed('KeyW','ArrowUp')-pressed('KeyS','ArrowDown')-stick.y,-1,1)
    let side=clamp(pressed('KeyD','ArrowRight')-pressed('KeyA','ArrowLeft')+stick.x,-1,1)
    const {vehicle}=motion
    const {x,z}=player
    player.yaw+=dt*1.85*(pressed('KeyE')-pressed('KeyQ'))
    if(player.boating)return boats.row(dt,f,side,boost,pressed('Space','Brake'),now)
    const wet=settings.environment.wet.value
    if(vehicle){
      const grade=elevation(x-Math.sin(player.yaw),z-Math.cos(player.yaw))-elevation(x+Math.sin(player.yaw),z+Math.cos(player.yaw))
      motion.accelerate(dt,f,boost,pressed('Space','Brake'),grade,wet)
      player.yaw+=dt*side*1.85*(1-.3*wet)*(.24+Math.min(1,Math.abs(motion.speed)/3))
      const steering=side||motion.speed
      if(steering&&fits(x,z,player.yaw,vehicle))avatar.group.rotation.y=-player.yaw
      avatar.group.rotation.z=T.MathUtils.damp(avatar.group.rotation.z,-side*motion.speed*.016,7,dt)
    }else if(f||side){
      const dx=Math.sin(player.yaw)*f+Math.cos(player.yaw)*side
      const dz=-Math.cos(player.yaw)*f+Math.sin(player.yaw)*side
      motion.walkYaw=Math.atan2(-dx,-dz)
    }
    if(!vehicle){
      const heading=motion.walkYaw??player.yaw
      const grade=elevation(x-Math.sin(heading),z-Math.cos(heading))-elevation(x+Math.sin(heading),z+Math.cos(heading))
      motion.accelerate(dt,Math.min(1,Math.hypot(f,side)),boost,false,grade,wet)
    }
    const speed=motion.speed
    if(!speed)return 0
    const heading=vehicle?-avatar.group.rotation.y:(motion.walkYaw??player.yaw)
    const dx=-Math.sin(heading)*speed*dt,dz=-Math.cos(heading)*speed*dt
    const steps=Math.ceil(Math.hypot(dx,dz)/.2)
    for(let i=0;i<steps;i++){
      const a=player.x+dx/steps, b=player.z+dz/steps
      if((vehicle&&(!open(a,b)||!fits(a,b,heading,vehicle)))||traffic.blocked(a,b,.2)||pedestriansOnStreets.blocked(a,b,.48)){
        motion.speed*=.18
        break
      }
      if(open(a,b)){player.x=a;player.z=b}
      else if(open(a,player.z))player.x=a
      else if(open(player.x,b))player.z=b
    }
    if (player.x===x && player.z===z)return 0
    if(vehicle)motion.spin(Math.sign(speed)*Math.hypot(player.x-x,player.z-z))
    else{
      const turn=heading-avatar.group.rotation.y
      avatar.group.rotation.y+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-16*dt))
    }
    return Math.hypot(player.x-x,player.z-z)/Math.max(dt,.001)
  }
  let last=0,time=0,physics=0,agentTime=0,speed=0
  const fixed=1/60
  const frame=now=>{
    const elapsed=(now-last)*.001,dt=Math.min(.10,elapsed)
    last=now
    if($('#character').open){preview(dt);return}
    if($('#map').open)return
    time+=dt
    const paused=$('#settings').open
    screen.sample(elapsed)
    climate(paused?0:dt,time)
    const paths=world.update(time)
    boardButton.hidden=!player.boating&&!boats.nearest()
    let y
    if(paused){physics=agentTime=0;speed=0}
    else{
      physics=Math.min(.1,physics+dt)
      let steps=0
      while(physics>=fixed&&steps++<6){
        const previous=elevation(player.x,player.z)
        speed=move(fixed,time)
        y=player.boating?boats.animate(time):elevation(player.x,player.z)
        motion.step(fixed,y-previous)
        agentTime+=fixed
        if(agentTime>=1/(settings.profile.physics?.agents||60)){
          traffic.update(agentTime,player)
          pedestriansOnStreets(paths,time,agentTime,player,open,traffic)
          agentTime=0
        }
        physics-=fixed
      }
    }
    if(player.boating)y=boats.animate(time)
    const {x,z,yaw}=player
    y??=player.boating?waterLevel:elevation(x,z)
    avatar.update(dt,speed,motion,elevation,player)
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
    const {pitch,distance}=input
    const sin=Math.sin(yaw),cos=Math.cos(yaw)
    const target=y+(player.boating?1.07:1.68)+motion.air*.36,rise=Math.tan(pitch)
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
    arrival.update(now,target)
    const a=Math.round(x),b=Math.round(z)
    sun.target.position.set(a,y,b)
    sun.position.copy(sun.target.position).addScaledVector(sunDir,72)
    wind(time)
    shore.animate(time,dt,player)
    market.update(time,dt,player)
    let nearestFall=Infinity
    for(const site of city.falls.sites)nearestFall=Math.min(nearestFall,Math.hypot(site.x-x,site.z-z))
    sound.update(dt,player,motion,speed,nearestFall)
    sky.update(renderer,camera,time,player.boating?avatar.group:null,motion.speed)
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
