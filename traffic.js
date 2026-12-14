import * as T from './vendor/three.module.min.js'
import {roadWidths,body,cabin,roof} from './street.js'
import {batch} from './buildings.js'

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
    if(!(roadWidths[type]>=10))continue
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

const glass=0x273e49,black=0x1a2228,cream=0xfff8de,silver=0xbdc8c8,gold=0xffb314
const signPlane=new T.PlaneGeometry()
const signs=new Map()
function sign(group,bus){
  if(typeof document==='undefined')return
  if(!signs.has(bus)){
    const c=document.createElement('canvas')
    c.width=512;c.height=96
    const ctx=c.getContext('2d')
    ctx.fillStyle=bus?'#182f40':'#ffbb1a'
    ctx.fillRect(0,0,512,96)
    ctx.font='bold 66px sans-serif'
    ctx.textAlign='center';ctx.textBaseline='middle'
    ctx.fillStyle=bus?'#fff6dd':'#151a20'
    ctx.fillText(bus?'पोखरा   POKHARA':'T A X I',256,51,486)
    const map=new T.CanvasTexture(c)
    map.colorSpace=T.SRGBColorSpace
    signs.set(bus,new T.MeshBasicMaterial({map}))
  }
  for(const side of [-1,1]){
    const panel=new T.Mesh(signPlane,signs.get(bus))
    panel.position.set(bus?side*2.812:-.36+side*.108,bus?2.22:1.68,0)
    panel.rotation.y=side*Math.PI/2
    panel.scale.set(bus?1.4:.59,bus?.24:.155,1)
    group.add(panel)
  }
}

function vehicle(bus,color) {
  const group=new T.Group()
  group.name=bus?'Minibus':'Taxi'
  const {add,box,round,finish}=batch(group)
  const len=bus?2.8:2,w=bus?1:.84,r=bus?.37:.314
  if(bus){
    box(cream,0,.83,0,5.58,1.08,1.98)
    box(glass,0,1.74,0,5.49,.92,1.90)
    box(cream,0,2.28,0,5.6,.33,2)
    box(color,0,.52,0,5.62,.27,2.02)
    box(color,0,2.436,0,5.54,.076,1.98)
    box(black,2.81,.83,0,.04,.43,.94)
    for(let i=0;i<4;i++)box(silver,2.837,.72+i*.083,0,.03,.021,.86)
    for(const s of [-1,1]){
      for(let i=0;i<7;i++)box(cream,-2.69+.896*i,1.72,s*.951,.094,.86,.084)
      box(cream,2.728,1.71,s*.51,.08,.89,.043)
      box(color,0,1.27,s*.992,5.5,.068,.03)
      box(color,0,1.17,s*.992,5.5,.038,.03)
      box(black,2.38,1.60,s*1.15,.12,.25,.15)
      box(silver,2.38,1.82,s*1.064,.045,.055,.30)
      box(black,-.54,2.64,s*.82,3.9,.05,.06)
      for(let i=0;i<5;i++)box(black,-2.4+.95*i,2.53,s*.82,.048,.22,.048)
      for(const y of [1.44,1.87])box(black,-.2,y,s*.963,4.92,.026,.03)
    }
    for(let i=0;i<7;i++)box(black,-2.42+.62*i,2.51,0,.056,.05,1.65)
    box(black,1.83,.84,-1.005,.84,.98,.025)
    box(color,1.83,.88,-1.025,.78,.86,.023)
  }else{
    add(body,cream,0,0,0,1,1,1)
    add(cabin,glass,0,0,0,1,1,1)
    add(roof,black,0,0,0,1,1,1)
    box(gold,-.36,1.68,0,.21,.161,.6)
    box(black,2,.53,0,.07,.26,.89)
    for(const s of [-1,1]){
      box(black,-.37,1.24,s*.742,.12,.50,.06,0,-s*.27)
      box(black,-1.57,1.25,s*.71,.21,.57,.073,0,-s*.19,-.64)
      box(black,.70,1.22,s*.72,.078,.91,.065,0,-s*.27,.99)
      box(black,.85,1.07,s*.88,.154,.1,.2)
      box(color,-.09,.825,s*.843,3.34,.103,.018)
      for(let i=0;i<14;i++)box(black,-1.55+i*.21,.827,s*.855,.097,.075,.014)
    }
  }
  for(const s of [-1,1]){
    box(black,s*len,.37,0,.09,.113,1.78*w)
    box(bus?black:gold,s*(len+.05),.52,0,.04,.13,.4)
    box(0xffefba,len,bus?.89:.66,s*w*.666,.08,.16,.36)
    box(0xe12623,-len,bus?.93:.82,s*w*.721,.064,.21,.29)
    for(const a of [-1,1]){
      const x=a*(bus?1.82:1.30)
      round(black,x,r-.02,s*(w-.09),r,.234,r,0,Math.PI/2)
      round(silver,x,r-.02,s*(w+.04),r*.58,.055,r*.58,0,Math.PI/2)
      round(0x565b62,x,r-.02,s*(w+.072),r*.32,.031,r*.32,0,Math.PI/2)
    }
  }
  finish()
  sign(group,bus)
  group.visible=false
  return group
}

function overlaps(car,x,z,margin) {
  const {position:p}=car.model
  const a=x-p.x,b=z-p.z
  return Math.abs(a*car.dx+b*car.dz)<car.length+margin &&
    Math.abs(a*car.dz-b*car.dx)<car.width+margin
}

export function createTraffic(scene,city,elevation){
  const fleet=[]
  function pose(car){
    const {lane,at,model}=car
    const i=Math.floor(at),f=at-i
    const p=lane[i],q=lane[i+1]
    const x=p.x+(q.x-p.x)*f,z=p.z+(q.z-p.z)*f
    const a=lane[i-1],b=lane[i+2]
    const heading=Math.atan2(a.z-b.z,b.x-a.x)
    const dx=car.dx=Math.cos(heading),dz=car.dz=-Math.sin(heading)
    model.position.set(x,elevation(x,z),z)
    const pitch=Math.atan((elevation(x+dx,z+dz)-elevation(x-dx,z-dz))*.5)
    const roll=Math.atan((elevation(x+dz,z-dx)-elevation(x-dz,z+dx))*.5)
    model.rotation.set(roll,heading,pitch,'YXZ')
  }
  function place(roads,player,obstacles){
    const paths=[]
    for(const path of routes(roads,player)){
      if(path.lane.some(p=>Math.abs((player.x-p.x)*p.dx+(player.z-p.z)*p.dz)<3.7 &&
        Math.abs((player.x-p.x)*p.dz-(player.z-p.z)*p.dx)<1.55))continue
      if(path.lane.some(({x,z})=>city.blocked(x,z,1.18) ||
        obstacles.some(([a,b,r])=>(x-a)**2+(z-b)**2<(r+1.12)**2)))continue
      // Divided roads sometimes converge into a shared carriageway.
      if(paths.some(other=>path.lane.some(p=>other.lane.some(q=>
        (p.x-q.x)**2+(p.z-q.z)**2<8.41 && p.dx*q.dx+p.dz*q.dz<-.4))))continue
      paths.push(path)
    }
    for(const car of fleet)car.model.visible=false
    const count=Math.min(10,paths.length*3)
    for(let i=0;i<count;i++){
      if(!fleet[i]){
        const bus=i%3===0
        const model=vehicle(bus,[0x228f8b,0xf1b31a,0x227a85,0xaf352e,0x265b9d][i%5])
        scene.add(model)
        fleet.push({model,length:bus?2.9:2.1,width:bus?1.05:.91,cruise:bus?6:7.75})
      }
      const car=fleet[i],path=paths[i%paths.length]
      car.lane=path.lane
      car.at=path.index+[34,-38,-98][Math.floor(i/paths.length)]+i%4*8
      car.at=Math.max(3,Math.min(path.lane.length-4,car.at))
      car.speed=car.cruise
      pose(car)
      const {x,z}=car.model.position
      car.model.visible=!blocked(x,z,3.5)
    }
  }
  function blocked(x,z,margin=.35){
    return fleet.some(car=>car.model.visible && overlaps(car,x,z,margin))
  }
  function update(dt,player){
    for(const car of fleet){
      if(!car.model.visible)continue
      const {lane,at,model}=car
      let limit=car.cruise
      for(let d=0;d<13;d++){
        const p=lane[Math.min(lane.length-1,Math.floor(at+d))]
        if((Math.abs((player.x-p.x)*p.dx+(player.z-p.z)*p.dz)<car.length+.8 &&
          Math.abs((player.x-p.x)*p.dz-(player.z-p.z)*p.dx)<car.width+.5) ||
          fleet.some(other=>other!==car && other.model.visible && overlaps(other,p.x,p.z,car.width+.24))){
          limit=Math.min(limit,Math.max(0,d-car.length-1.3))
          break
        }
      }
      car.speed=Math.min(limit,car.speed+2.3*dt)
      car.at+=dt*car.speed
      if(car.at>=lane.length-2){
        const entry=lane[2]
        if(Math.hypot(entry.x-player.x,entry.z-player.z)<5 || blocked(entry.x,entry.z,2.15)){car.at=lane.length-3;continue}
        car.at=2
      }
      pose(car)
    }
  }
  return {place,update,blocked}
}
