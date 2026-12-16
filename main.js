import {message,controls} from './src/interface/controls.js'
import * as T from './vendor/three.module.min.js'
import {pedestrians} from './src/simulation/pedestrians/walkers.js'
import {createAvatar} from './src/simulation/character/avatar.js'
import {dining} from './src/simulation/character/dining.js'
import {locomotion} from './src/simulation/character/locomotion.js'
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
import {landBody} from './src/simulation/transport/collisions.js'
import {markets} from './src/world/buildings/markets.js'
import {createTraffic} from './src/simulation/traffic/traffic.js'
import {setupMap} from './src/interface/map/map.js'
import {getHeight} from './src/world/terrain/terrain.js'
import {boating,boatFare} from './src/simulation/transport/boating.js'
import {templeSites} from './src/world/landmarks/temples.js'
import {waterfalls} from './src/world/landmarks/waterfalls.js'
import {cinema} from './src/interface/cinema.js'
import {createSound} from './src/simulation/audio/sound.js'
import {createWallet} from './src/simulation/money.js'
import {createCoins} from './src/world/money.js'
import {wardrobe} from './src/interface/customization/wardrobe.js'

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
  const status=$('#loading span')
  status.textContent='Loading the map and textures…'
  const renderer=new T.WebGLRenderer({canvas:view,antialias:false,powerPreference:'high-performance'})
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  const settings=readSettings()
  const [data,grid,pack]=await Promise.all([
    window.town || fetch('data/city.json').then(r=>r.json()),
    window.heights || fetch('data/heights.json').then(r=>r.json()),loadTextures(settings)
  ])
  // Let the browser paint each stage before building the scene and compiling shaders.
  const paint=label=>{
    status.textContent=label
    return new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
  }
  await paint('Building Lakeside…')
  const {textures}=pack
  delete window.images
  setLeaves(textures.leaves)
  const elevation=getHeight(grid)
  const city=indexCity(data)
  city.temples=templeSites(city)
  city.falls=waterfalls(city,elevation,textures,settings)
  const scene=new T.Scene(),sound=createSound(scene,city,settings)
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
  const boats=boating(shore.group,avatar,city,player,motion)
  const boardButton=$('#board'),foodButton=$('#food')
  const eat=dining(avatar)
  avatar.group.rotation.order='YXZ'
  const market=markets(scene,city,elevation),traffic=createTraffic(scene,city,elevation,settings)
  data.places.push(...market.stops)
  // Limit the reflection pass to the lakefront, player and sky.
  for(const root of [shore.group,avatar.group])root.traverse(obj=>obj.layers.enable(1))
  scene.add(avatar.group,shadow,shore.group)
  const preview=wardrobe(avatar)
  const pedestriansOnStreets=pedestrians(scene,elevation,settings)
  const world=districts({city,scene,player,sky,shore,textures,market,traffic,elevation,settings})
  const {rebuild,open}=world
  const body=landBody(player,avatar.group,motion,world.passable)
  const walk=locomotion(player,avatar.group,motion,body)
  let pullback=0,lead=0,arm=Infinity,focusY
  settingsMenu(settings,()=>{
    screen.change()
    pack.change()
    sun.shadow.map?.dispose()
    sun.shadow.map=null
    sun.shadow.mapSize.setScalar(Math.min(settings.profile.shadow,renderer.capabilities.maxTextureSize))
    rebuild(true)
  })
  function setMode(mode){
    if(motion.meal)eat(motion.meal.item,1)
    motion.setMode(mode)
    pullback=lead=0
    arm=Infinity
    focusY=undefined
    player.boating=mode==='boat'
    if(!player.boating)boats.dock()
    shadow.visible=!player.boating
    const riding=mode!=='walk',ride=$('#ride'),jump=$('#jump')
    ride.hidden=player.boating
    boardButton.querySelector('span').textContent=player.boating?'Return to dock':'Board boat · Rs '+boatFare
    const label={walk:'Ride',bike:'Bicycle',scooter:'E-scooter',boat:'Boat'}[mode]
    const next={walk:'Ride a bicycle',bike:'Ride an electric scooter',scooter:'Walk',boat:'Return to dock'}[mode]
    ride.title=next+' (V)'
    ride.setAttribute('aria-label',next)
    ride.classList.toggle('active',riding)
    ride.querySelector('span').textContent=label
    ride.querySelector('use').setAttribute('href',mode==='scooter'?'#scooter':'#bike')
    jump.querySelector('use').setAttribute('href',riding?'#brake':'#leap')
    jump.setAttribute('aria-label',riding?'Brake':'Jump')
    $('#sprint').setAttribute('aria-label',riding?'Boost':'Sprint')
    $('#moveHint').textContent=player.boating?'Row / steer':riding?'Ride / steer':'Jog'
    $('#walkHint').hidden=riding
    $('#runHint').textContent=riding?'Boost':'Sprint'
    $('#jumpHint').textContent=riding?'Brake':'Jump'
    avatar.group.rotation.set(0,-player.yaw,0)
    shadow.scale.y=riding?2:1
  }
  function shortfall(price){
    message('Collect Rs '+(price-wallet.balance)+' more from gold coins')
  }
  function buyFood(){
    if(motion.meal||motion.jumping)return
    if(motion.mode!=='walk')return message('Go to a food cart on foot')
    const cart=market.nearby(player)
    if(!cart)return message('Walk up to a street food cart')
    const {item,name,price}=cart.offer
    if(!wallet.spend(price))return shortfall(price)
    motion.stopWalking()
    motion.recoil=null
    const {x,z}=cart.group.position
    const heading=Math.atan2(x-player.x,player.z-z)
    const angle=heading-2.12-player.yaw
    motion.meal={item,heading,elapsed:0,pan:Math.atan2(Math.sin(angle),Math.cos(angle))}
    message((item==='momo'?'Eating ':'Drinking ')+name+' · −Rs '+price)
  }
  let landing
  function board(){
    if(player.boating)return travel(landing)
    if(motion.jumping||motion.meal)return
    const previous={...player,pitch:input.pitch,distance:input.distance}
    if(!boats.board(wallet))return boats.nearest()?shortfall(boatFare):message('Walk to the end of the Lakeside Boat Dock')
    landing=previous
    input.pitch=.23
    input.distance=7.3
    keys.clear()
    setMode('boat')
    message('Boat fare · −Rs '+boatFare)
  }
  function cycle(){
    if(player.boating)return board()
    if(motion.jumping||motion.meal)return
    const mode={walk:'bike',bike:'scooter',scooter:'walk'}[motion.mode]
    setMode(mode)
    if(motion.vehicle&&!body.fits(player.x,player.z,player.yaw)){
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
      const free=city.arrival(player.x,player.z,open)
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
  const input=controls(player,motion,cycle,board,buyFood,sound)
  const {keys,stick}=input
  travel(start)
  const wallet=createWallet(city)
  const coins=createCoins(scene,wallet,elevation)
  const hud=setupMap(city,player,travel,grid,wallet,sound)
  const pressed=(a,b)=>Number(keys.has(a)||keys.has(b))
  function move(dt){
    const boost=pressed('ShiftLeft','ShiftRight')||input.sprint
    const f=clamp(pressed('KeyW','ArrowUp')-pressed('KeyS','ArrowDown')-stick.y,-1,1)
    const side=clamp(pressed('KeyD','ArrowRight')-pressed('KeyA','ArrowLeft')+stick.x,-1,1)
    player.yaw+=dt*1.85*(pressed('KeyE')-pressed('KeyQ'))
    if(player.boating)return boats.row(dt,f,side,boost,pressed('Space','Brake'))
    if(body.rebound(dt))return 0
    if(!motion.vehicle)return walk(dt,f,side,boost,keys.has('KeyZ'))
    motion.accelerate(dt,f,boost,pressed('Space','Brake'))
    const {speed}=motion
    player.yaw+=dt*side*1.85
    if(side||speed)body.steer()
    avatar.group.rotation.z=T.MathUtils.damp(avatar.group.rotation.z,-side*speed*.016,7,dt)
    if(!speed&&!motion.skid)return 0
    const heading=-avatar.group.rotation.y,step=dt*speed
    const actual=body.move(Math.sin(heading)*step,-Math.cos(heading)*step,dt)
    if(actual)motion.spin(Math.sign(speed)*actual*dt)
    return actual
  }
  const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)')
  let last=0,time=0,offer
  const frame=now=>{
    const elapsed=(now-last)*.001,dt=Math.min(.10,elapsed)
    last=now
    if($('#character').open){preview(dt);return}
    if($('#map').open)return
    time+=dt
    const paused=$('#settings').open
    screen.sample(elapsed)
    climate(paused?0:dt,time)
    const previous=elevation(player.x,player.z)
    const {meal}=motion
    const speed=paused||meal?0:move(dt)
    const {x,z}=player
    const paths=world.update(time)
    boardButton.hidden=!!meal||(!player.boating&&!boats.nearest())
    const y=player.boating?waterLevel+.018*Math.sin(time*1.47):elevation(x,z)
    motion.step(dt,y-previous)
    const walking=motion.mode==='walk'
    const next=walking&&!meal&&!motion.jumping?market.nearby(player)?.offer:null
    if(offer!==next){
      offer=next
      foodButton.hidden=!offer
      if(offer)foodButton.querySelector('span').textContent='Buy '+offer.name+' · Rs '+offer.price
    }
    let yaw=player.yaw,closeup=0
    if(meal){
      if(!paused)meal.elapsed+=dt
      const turn=meal.heading+avatar.group.rotation.y
      avatar.group.rotation.y-=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-9*dt))
      if(!reduceMotion.matches){
        closeup=T.MathUtils.smoothstep(meal.elapsed,0,.72)*(1-T.MathUtils.smoothstep(meal.elapsed,1.68,2.4))
        yaw+=meal.pan*closeup
      }
    }
    const glance=meal?0:-Math.sin(yaw+avatar.group.rotation.y)*.72*(1-T.MathUtils.smoothstep(speed,.5,3.3))
    motion.look=walking?T.MathUtils.damp(motion.look,glance,7,dt):0
    avatar.update(dt,speed,motion,elevation,player)
    if(meal){
      eat(meal.item,Math.min(1,meal.elapsed/2.4))
      if(meal.elapsed>=2.4)motion.meal=null
    }
    if(motion.vehicle){
      const {front,rear}=motion.vehicle
      const heading=-avatar.group.rotation.y
      const groundAt=d=>elevation(x-d*Math.sin(heading),z+d*Math.cos(heading))
      avatar.group.rotation.x=Math.atan2(groundAt(front)-groundAt(rear),rear-front)
    }
    avatar.group.position.set(x,y+motion.air,z)
    if(player.boating)boats.animate(time)
    shadow.material.opacity=1-.75*Math.min(1,motion.air)
    shadow.position.set(x,y+.014,z)
    shadow.rotation.x=-Math.PI/2+Math.atan2(elevation(x,z-.5)-elevation(x,z+.5),1)
    shadow.rotation.z=Math.atan2(elevation(x+.5,z)-elevation(x-.5,z),1)
    const pitch=T.MathUtils.lerp(input.pitch,.08,closeup)
    const distance=T.MathUtils.lerp(input.distance,1.85,closeup)
    const sin=Math.sin(yaw),cos=Math.cos(yaw)
    const heightAtPlayer=y+(player.boating?1.07:1.68-.29*closeup)+motion.air*.36
    focusY=walking?T.MathUtils.damp(focusY??heightAtPlayer,heightAtPlayer,11,dt):heightAtPlayer
    const target=focusY,rise=Math.tan(pitch)
    const extra=walking ? .75*T.MathUtils.smoothstep(speed,1.6,7.1) : 0
    pullback=T.MathUtils.damp(pullback,extra,5,dt)
    let clear=(distance+pullback)*Math.cos(pitch)
    for(let k=.32;k<clear+.18;k+=.24){
      const a=x-k*sin,b=z+k*cos
      if(world.occludes(a,target+k*rise,b)){
        clear=Math.max(.24,k-.27)
        break
      }
    }
    // Pull in immediately at obstructions, ease back out and leave room in front of a turn.
    arm=(walking||player.boating)&&arm<clear?T.MathUtils.damp(arm,clear,8,dt):clear
    const lateral=motion.vx*cos+motion.vz*sin
    lead=walking?T.MathUtils.damp(lead,lateral*.085,6,dt):0
    const offset=lead*Math.min(1,arm/4)
    const height=Math.max(elevation(x-arm*sin,z+arm*cos)+.45,target+arm*rise)
    avatar.group.visible=arm>.8
    camera.position.set(x-arm*sin,height,z+arm*cos)
    camera.lookAt(x+cos*offset,target,z+sin*offset)
    arrival.update(now,target)
    const a=Math.round(x),b=Math.round(z)
    sun.target.position.set(a,y,b)
    sun.position.copy(sun.target.position).addScaledVector(sunDir,72)
    wind(time)
    const wheels=motion.vehicle?body.wheelCenters():undefined
    shore.animate(time,dt,player,wheels)
    market.update(time,dt,player)
    traffic.update(dt,player,wheels)
    pedestriansOnStreets(paths,time,dt,player,open,traffic,wheels)
    let nearestFall=Infinity
    for(const site of city.falls.sites)nearestFall=Math.min(nearestFall,Math.hypot(site.x-x,site.z-z))
    sound.update(dt,player,motion,speed,nearestFall)
    sky.update(renderer,camera,time,player.boating?avatar.group:null,motion.speed)
    hud(wallet.collect(player,speed))
    coins(time,player)
    render(scene)
  }
  await paint('Rendering the first view…')
  frame(0)
  $('#loading').remove()
  renderer.setAnimationLoop(frame)
}
main().catch(error=>{
  console.error(error)
  const backup=$('#loading a')
  if(!backup)return
  backup.hidden=false
  const reason=error.message||'A game file failed to load.'
  $('#loading span').textContent='Unable to load Pokhara. '+reason+
    (/WebGL/i.test(reason)?' Enable hardware acceleration in a browser with WebGL 2.':'')
})
