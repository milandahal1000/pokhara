import * as T from '../../vendor/three.module.min.js'
import {start} from '../world/city.js'

// Camera moves are relative to the arrival heading. Each shot starts and
// ends at [bearing offset in radians, distance in metres, height in metres].
function framing(city,place,player){
  const name=place[0],yaw=player.yaw
  const fall=city.falls.visit(place)?.site
  if(fall){
    const h=fall.height
    return {x:fall.x,z:fall.z,y:fall.y,yaw:fall.yaw,title:fall.name,aim:h*.47,
      from:[fall.twins?-.43:.48,18,h*1.42],to:[0,13,h*.85]}
  }
  if(name==='Phewa Lake'||name==='Lakeside'){
    return {x:start.x-10,z:start.z-18,yaw:start.yaw,aim:3,
      from:[.57,30,10],to:[-.05,23,5.1]}
  }
  if(name==='Prithvi Chowk'){
    return {x:2507.9,z:45.8,yaw,aim:2.3,from:[-.71,29,19],to:[.23,19,7]}
  }
  if(name==='Hallan Chowk'){
    return {x:-221,z:-446,yaw:.427,aim:2,from:[.29,24,10],to:[-.16,9,4]}
  }
  if(name==='Sarangkot'||name==='Begnas Tal'){
    // Pan from behind the player, keeping the distant skyline in frame.
    const summit=name==='Sarangkot'
    return {x:player.x,z:player.z,yaw,aim:summit?9:2,ahead:35,
      from:summit?[-.57,8,7]:[.56,19,10],to:summit?[-.16,5,5]:[-.11,8,4]}
  }

  const temple=city.temples.find(place)
  if(!temple)return
  const {x,z,height:h}=temple
  const shrine={x,z,yaw,aim:h*.47}
  switch(temple.name){
    case 'World Peace Pagoda':
      return {...shrine,from:[.62,68,37],to:[-.07,51,16]}
    case 'Bindhyabasini Temple':
      // Keep the near shrine clear of its neighbours.
      return {...shrine,from:[.7,27,17],to:[.04,25,9]}
    case 'Taal Barahi Mandir':
      return {...shrine,from:[.51,16,5.7],to:[-.04,13,8.2]}
    case 'Bhadrakali Temple':
    case 'Bhimsen Temple':
      return {...shrine,from:[-.47,h*2,h],to:[.08,h*1.5,h*.68]}
  }
}

// Sweep past the landmark, then ease into the player's regular camera.
export function cinema(camera,city,elevation,player){
  const overlay=document.querySelector('#arrival'),hud=document.querySelector('#hud')
  const line=overlay.querySelector('i'),eye=new T.Vector3(),aim=new T.Vector3()
  let shot
  function stop(){
    shot=null
    overlay.hidden=true
    hud.hidden=false
  }
  overlay.onclick=stop
  window.addEventListener('keydown',e=>{
    if(!shot||e.ctrlKey||e.altKey||e.metaKey)return
    stop()
    if(e.code==='Space'||e.code==='Escape'){
      e.preventDefault()
      e.stopImmediatePropagation()
    }
  },true)
  function play(place){
    if(shot)stop()
    if(!place||matchMedia('(prefers-reduced-motion: reduce)').matches)return
    shot=framing(city,place,player)
    if(!shot)return
    shot.y??=elevation(shot.x,shot.z)
    shot.started=performance.now()
    overlay.querySelector('strong').textContent=shot.title||place[0]
    overlay.hidden=false
    hud.hidden=true
  }
  function update(now,target){
    if(!shot)return
    const {x,z,y,yaw,from,to,ahead=0,started}=shot
    const t=Math.max(0,(now-started)/4600)
    if(t>=1)return stop()
    const blend=T.MathUtils.smoothstep(t,.6,1)
    const move=T.MathUtils.smoothstep(t,0,.83)
    const angle=yaw+T.MathUtils.lerp(from[0],to[0],move)
    const r=T.MathUtils.lerp(from[1],to[1],move),height=T.MathUtils.lerp(from[2],to[2],move)
    const sin=Math.sin(angle),cos=Math.cos(angle),a=x-sin*r,b=z+cos*r
    eye.set(a,Math.max(elevation(a,b)+2,y+height),b)
    camera.position.lerp(eye,1-blend)
    aim.set(x+sin*ahead,y+shot.aim,z-cos*ahead).lerp(eye.set(player.x,target,player.z),blend)
    camera.lookAt(aim)
    line.style.transform='scaleX('+t+')'
  }
  return {play,update}
}
