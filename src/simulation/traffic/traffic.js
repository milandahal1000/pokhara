import {roadWidths} from '../../world/roads/street.js'
import {createVehicle} from './vehicles.js'

// Connect streets at their actual shared nodes. Enter and leave in the distance.
function routes(roads,center) {
  const nodes=new Map(), entries=[], paths=[]
  function node(x,z){
    const key=x+','+z
    if(!nodes.has(key))nodes.set(key,{x,z,edges:[],distance:Math.hypot(x-center.x,z-center.z)})
    return nodes.get(key)
  }
  function edge(a,b){
    const length=Math.hypot(b.x-a.x,b.z-a.z)
    if(!length)return
    const segment={a,b,length,dx:(b.x-a.x)/length,dz:(b.z-a.z)/length}
    a.edges.push(segment)
    if(a.distance>=145 && b.distance<145)entries.push(segment)
  }
  for(const [type,,p] of roads){
    if(!(roadWidths[type]>=8))continue
    for(let i=2;i<p.length;i+=2){
      const a=node(p[i-2],p[i-1]),b=node(p[i],p[i+1])
      edge(a,b)
      edge(b,a)
    }
  }
  for(let segment of entries) {
    const points=[], seen=new Set()
    let closest=Infinity,index=0
    while(segment&&!seen.has(segment)){
      seen.add(segment)
      const {a,b,dx,dz,length}=segment
      const along=(center.x-a.x)*dx+(center.z-a.z)*dz
      for(let t=Math.max(0,along-150); t<Math.min(length,along+150); t+=1){
        const x=a.x+t*dx+1.8*dz,z=a.z+t*dz-1.8*dx
        const distance=Math.hypot(x-center.x,z-center.z)
        if(distance>148)continue
        if(distance<closest){closest=distance;index=points.length}
        points.push({x,z})
      }
      if(b.distance>=145)break
      let score=-Infinity
      segment=null
      for(const next of b.edges){
        const dot=next.dx*dx+next.dz*dz
        if(dot<-.15)continue
        const turn=dot+Math.min(1,(next.b.distance-next.a.distance)/20)*.65
        if(turn>score){score=turn;segment=next}
      }
    }
    if(closest>70||index<72||points.length-index<72)continue
    // Smooth lane offsets through corners and roundabouts.
    const lane=[]
    for(let i=2;i<points.length-2;i++){
      let x=0,z=0
      for(let j=i-2;j<=i+2;j++){x+=points[j].x;z+=points[j].z}
      lane.push({x:x/5,z:z/5})
    }
    for(let i=0;i<lane.length;i++){
      const a=lane[Math.max(i-1,0)],b=lane[Math.min(i+1,lane.length-1)]
      const length=Math.hypot(b.x-a.x,b.z-a.z)||1
      lane[i].dx=(b.x-a.x)/length
      lane[i].dz=(b.z-a.z)/length
    }
    paths.push({lane,index:index-2,closest})
  }
  return paths.sort((a,b)=>a.closest-b.closest)
}

function overlaps(car,x,z,margin,normal) {
  const a=x-car.x,b=z-car.z
  const u=a*car.dx+b*car.dz,v=a*car.dz-b*car.dx
  const end=car.length+margin-Math.abs(u),side=car.width+margin-Math.abs(v)
  if(end<=0||side<=0)return false
  if(normal){
    const sign=(end<side?u:v)<0?-1:1
    normal.x=sign*(end<side?car.dx:car.dz)
    normal.z=sign*(end<side?car.dz:-car.dx)
  }
  return true
}

// Test both vehicles' axes so corners cannot clip when their lanes cross.
function intersects(a,b,gap){
  const x=a.x-b.x,z=a.z-b.z
  if(Math.abs(x)>8||Math.abs(z)>8)return false
  const c=Math.abs(a.dx*b.dx+a.dz*b.dz),s=Math.abs(a.dx*b.dz-a.dz*b.dx)
  return Math.abs(x*a.dx+z*a.dz)<a.length+b.length*c+b.width*s+gap &&
    Math.abs(x*a.dz-z*a.dx)<a.width+b.length*s+b.width*c+gap &&
    Math.abs(x*b.dx+z*b.dz)<b.length+a.length*c+a.width*s+gap &&
    Math.abs(x*b.dz-z*b.dx)<b.width+a.length*s+a.width*c+gap
}

function onStripe(p,{x,z,dx,dz,length},margin){
  const u=p.x-x,v=p.z-z,t=u*dx+v*dz
  return t>=-1&&t<=length+1&&Math.abs(u*dz-v*dx)<margin+1
}

export function createTraffic(scene,city,elevation,settings={}){
  const fleet=[]
  const crossing=[],people=[]
  function walkers(){
    crossing.length=people.length=0
    for(const obj of scene.children)if(obj.visible&&obj.name==='Walker'){
      people.push(obj.position)
      if(obj.userData.crossing)crossing.push(obj.userData.crossing)
    }
  }
  function occupiedLane(car,body,gap){
    return people.some(p=>overlaps(body,p.x,p.z,.35+gap)) ||
      fleet.some(other=>other!==car&&other.model.visible&&intersects(body,other,gap))
  }
  function pose(car){
    const {lane,at,model}=car
    const i=Math.floor(at),f=at-i
    const p=lane[i],q=lane[i+1]
    const x=car.x=p.x+(q.x-p.x)*f,z=car.z=p.z+(q.z-p.z)*f
    const a=lane[i-1],b=lane[i+2]
    const heading=Math.atan2(a.z-b.z,b.x-a.x)
    const dx=car.dx=Math.cos(heading),dz=car.dz=-Math.sin(heading)
    model.position.set(x,elevation(x,z),z)
    const pitch=Math.atan((elevation(x+dx,z+dz)-elevation(x-dx,z-dz))*.5)
    const roll=Math.atan((elevation(x+dz,z-dx)-elevation(x-dz,z+dx))*.5)
    model.rotation.set(roll,heading,pitch,'YXZ')
    model.userData.speed=car.speed
  }
  function place(roads,player,obstacles){
    walkers()
    const paths=[]
    const occupied=({x,z})=>obstacles.some(([a,b,r])=>(x-a)**2+(z-b)**2<(r+1.12)**2)
    for(const path of routes(roads,player)){
      if(path.lane.some(p=>city.blocked(p.x,p.z,1.18)||occupied(p)))continue
      // Divided roads sometimes converge into a shared carriageway.
      if(paths.some(other=>path.lane.some(p=>other.lane.some(q=>
        (p.x-q.x)**2+(p.z-q.z)**2<8.41 && p.dx*q.dx+p.dz*q.dz<-.4))))continue
      paths.push(path)
      if(paths.length>=5)break
    }
    const offsets=[22,-27,64,-71,108]
    const limit=settings.quality==='low'?6:settings.quality==='high'?15:10
    const count=Math.min(limit,paths.length*offsets.length)
    // Project moving vehicles onto the shared portion of their new lane.
    for(const [i,car] of fleet.entries()){
      if(!car.model.visible)continue
      const {x,z}=car.model.position
      car.model.visible=false
      const distance=Math.hypot(x-player.x,z-player.z)
      car.retiring=false
      if(i>=limit||distance>137||overlaps(car,player.x,player.z,.6))continue
      let nearest=1.2
      for(const {lane} of paths){
        for(let at=2;at<lane.length-3;at++){
          const p=lane[at],dx=x-p.x,dz=z-p.z
          if(Math.abs(dx)>1.2||Math.abs(dz)>1.2||p.dx*car.dx+p.dz*car.dz<.94)continue
          const d=Math.hypot(dx,dz)
          if(d>=nearest)continue
          nearest=d
          car.lane=lane
          car.at=at+Math.max(-.9,Math.min(.9,dx*p.dx+dz*p.dz))
          car.model.visible=true
        }
      }
      // A new set of through streets may exclude the current turn. Keep
      // nearby drivers on their original route until they leave the area.
      if(!car.model.visible&&distance<105&&!car.lane.slice(Math.floor(car.at)).some(occupied)){
        car.retiring=true
        car.model.visible=true
      }
    }
    for(let i=0;i<count;i++){
      if(!fleet[i]){
        const car=createVehicle(i)
        scene.add(car.model)
        fleet.push(car)
      }
      const car=fleet[i]
      if(car.model.visible)continue
      const path=paths[i%paths.length]
      car.lane=path.lane
      car.retiring=false
      car.speed=car.cruise
      for(let j=0;j<offsets.length;j++){
        const shift=offsets[(Math.floor(i/paths.length)+j)%offsets.length]
        const at=path.index+shift+i%3*4
        if(at<2||at>=car.lane.length-3)continue
        car.at=at
        pose(car)
        const {x,z}=car.model.position
        if(!blocked(x,z,4)&&Math.hypot(x-player.x,z-player.z)>12&&!people.some(p=>overlaps(car,p.x,p.z,.55))){
          car.model.visible=true
          break
        }
      }
    }
  }
  function blocked(x,z,margin=.35,normal){
    return fleet.some(car=>car.model.visible && overlaps(car,x,z,margin,normal))
  }
  function safeCrossing(stripe){
    for(const car of fleet){
      if(!car.model.visible)continue
      const stop=Math.min(car.lane.length,car.at+car.length+2+car.speed*1.6)
      for(let i=Math.floor(car.at);i<stop;i++){
        if(onStripe(car.lane[i],stripe,car.width))return false
      }
    }
    return true
  }
  function update(dt,player,wheels=[]){
    walkers()
    people.push(player,...wheels)
    const brake=5.5
    for(const car of fleet){
      if(!car.model.visible)continue
      const {lane,at,model,length,width}=car
      const probe={length,width}
      let limit=car.cruise
      for(let i=Math.floor(at)+1;i<Math.min(at+14,lane.length);i++){
        const p=lane[i]
        if(i-at<9&&p.dx*car.dx+p.dz*car.dz<.87)limit=Math.max(3.6,car.speed-brake*dt)
        if(crossing.some(stripe=>onStripe(p,stripe,length)) ||
          occupiedLane(car,Object.assign(probe,p),.15)){
          // Reserve one lane sample and use the average safe speed over this tick.
          const room=Math.max(0,i-at-1.35)
          limit=Math.min(limit,Math.max(0,Math.sqrt(2*brake*room)-brake*dt*.5))
          break
        }
      }
      car.head.visible=(settings.environment?.night?.value||0)>.18
      car.tail.visible=car.head.visible||limit<car.speed||!limit
      car.speed=Math.min(limit,car.speed+2.3*dt)
      const step=dt*car.speed
      car.at+=step
      if(car.at>=lane.length-2){
        if(car.retiring){
          model.visible=false
          continue
        }
        car.at=2
      }
      pose(car)
      // Enforce contact at the actual pose, including turns and lane re-entry.
      const entered=car.at<at
      if((entered&&Math.hypot(car.x-player.x,car.z-player.z)<7)||occupiedLane(car,car,entered?1:0)){
        car.at=at
        car.speed=0
        car.tail.visible=true
        pose(car)
      }else car.spin?.(step,dt)
    }
  }
  return {place,update,blocked,safeCrossing}
}
