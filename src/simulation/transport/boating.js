import * as T from '../../../vendor/three.module.min.js'
import {start} from '../../world/city.js'
import {dock as pier,onDock} from '../../world/landmarks/dock.js'
import {batch} from '../../shared/batch.js'

export const boatFare=50

// Round the ends of a 6 m hull with a capsule along its keel.
const radius=.84
function hull(x,z,angle){
  const dx=2.16*Math.sin(angle),dz=2.16*Math.cos(angle)
  return [x-dx,z-dz,x+dx,z+dz,radius]
}

function contact([x,z,u,v],edges){
  let hit
  function end(px,pz,a,b,c,d,gap,sign){
    const dx=c-a,dz=d-b
    const t=T.MathUtils.clamp(((px-a)*dx+(pz-b)*dz)/(dx*dx+dz*dz||1),0,1)
    const nx=px-a-t*dx,nz=pz-b-t*dz
    const distance=Math.hypot(nx,nz)
    if(distance<gap&&(!hit||hit.depth<gap-distance)){
      hit={x:sign*nx/(distance||1),z:sign*nz/(distance||1),depth:gap-distance}
    }
  }
  // Short substeps keep the keels apart, so the nearest points include an endpoint.
  for(const [a,b,c,d,r] of edges){
    const gap=r+radius
    end(x,z,a,b,c,d,gap,1)
    end(u,v,a,b,c,d,gap,1)
    end(a,b,x,z,u,v,gap,-1)
    end(c,d,x,z,u,v,gap,-1)
  }
  return hit
}

export function boating(shore,avatar,city,player,motion){
  const {group,limbs}=avatar
  const edges=[],nearby=[]
  for(const p of [city.data.water[0],...city.data.islands]){
    for(let i=0,j=p.length-2;i<p.length;j=i,i+=2)edges.push([p[j],p[j+1],p[i],p[i+1],.45])
  }
  const {center,outer,halfWidth}=pier
  const deck=[[-4.43,-60.5],[-4.43,-51],[-6.16,-51],[-6.16,center-halfWidth],
    [outer,center-halfWidth],[outer,center+halfWidth],[-6.16,center+halfWidth],
    [-6.16,13],[-4.43,13],[-4.43,52.5]].map(([x,z])=>shore.localToWorld(new T.Vector3(x,0,z)))
  for(let i=1;i<deck.length;i++)edges.push([deck[i-1].x,deck[i-1].z,deck[i].x,deck[i].z,.15])
  const fleet=shore.children.filter(o=>o.name==='boat')
  const trafficPosition=new T.Vector3(),dockPoint=new T.Vector3()
  const boats=fleet.filter(o=>!o.userData.paddle)
    .map(hull=>({hull,position:hull.position.clone(),berth:hull.getWorldPosition(new T.Vector3())}))
  const rig=new T.Group(),up=new T.Vector3(0,1,0),axis=new T.Vector3()
  rig.visible=false
  group.add(rig)
  const oars=limbs.map(({s,forearm})=>{
    const oar=new T.Group(),wood=batch(oar)
    wood.round(0x9e582b,0,.91,0,.026,2.08,.026)
    wood.box(0xda9d54,0,2.06,0,.065,.58,.185)
    wood.box(0x138287,0,2.29,0,.07,.068,.19)
    wood.finish()
    rig.add(oar)
    return {oar,s,forearm}
  })
  let boat,drift=0
  function nearest(){
    if(!shore.visible)return
    const onPier=onDock(player.x,player.z)
    if(onPier&&shore.worldToLocal(dockPoint.set(player.x,0,player.z)).x>pier.bays)return
    let closest,range=onPier?6:14
    for(const b of boats){
      const d=Math.hypot(player.x-b.berth.x,player.z-b.berth.z)
      if(d<range){range=d;closest=b}
    }
    return closest
  }
  function board(wallet){
    if(boat||motion.jumping||motion.meal)return false
    const available=nearest()
    if(!available||!wallet.spend(boatFare))return false
    boat=available
    const {hull,berth}=boat
    rig.add(hull)
    hull.position.set(0,0,0)
    hull.rotation.set(0,0,0)
    rig.visible=true
    Object.assign(player,{x:berth.x,z:berth.z,yaw:start.yaw-Math.PI/2})
    return true
  }
  function dock(){
    if(!boat)return
    shore.add(boat.hull)
    boat.hull.position.copy(boat.position)
    rig.visible=false
    boat=null
    drift=0
  }
  function obstacles(reach){
    const {x,z}=player
    nearby.length=0
    for(const edge of edges){
      const [a,b,c,d]=edge
      if(Math.min(a,c)>x+reach||Math.max(a,c)<x-reach||
          Math.min(b,d)>z+reach||Math.max(b,d)<z-reach)continue
      nearby.push(edge)
    }
    if(shore.visible)for(const other of fleet){
      if(other.parent!==shore)continue
      const p=other.getWorldPosition(trafficPosition)
      if(Math.hypot(x-p.x,z-p.z)<reach+3)nearby.push(hull(p.x,p.z,other.rotation.y+shore.rotation.y))
    }
  }
  function row(dt,input,side,boost,brake){
    player.yaw+=side*dt*1.17
    const target=brake?0:input*(input<0?2:boost?5.8:3.3)
    motion.speed=T.MathUtils.damp(motion.speed,target,brake?7:input?1.25:.78,dt)
    if(!target&&Math.abs(motion.speed)<.025)motion.speed=0
    drift*=Math.exp(-(brake?7:3)*dt)
    if(Math.abs(drift)<.02)drift=0
    const angle=player.yaw+group.rotation.y
    const turn=side||input?T.MathUtils.clamp(Math.atan2(Math.sin(angle),Math.cos(angle)),-dt*1.6,dt*1.6):0
    const travel=dt*Math.hypot(motion.speed,drift)
    const steps=Math.max(1,Math.ceil((travel+3*Math.abs(turn))/.3))
    obstacles(4+travel)
    for(let i=0;i<steps;i++){
      const next=group.rotation.y-turn/steps
      const s=Math.sin(next),c=Math.cos(next)
      let vx=-s*motion.speed+c*drift,vz=-c*motion.speed-s*drift
      let x=player.x+vx*dt/steps,z=player.z+vz*dt/steps
      let hit=contact(hull(x,z,next),nearby)
      for(let j=0;hit&&j<3;j++){
        x+=hit.x*(hit.depth+.0001)
        z+=hit.z*(hit.depth+.0001)
        // Keep the tangential glide, with a small rebound only on harder impacts.
        const impact=Math.max(0,-vx*hit.x-vz*hit.z)
        if(impact>1)motion.impact=Math.max(motion.impact,impact/6)
        const impulse=impact*(impact>1?1.14:1)
        vx+=hit.x*impulse
        vz+=hit.z*impulse
        motion.speed=-s*vx-c*vz
        drift=c*vx-s*vz
        if(Math.hypot(vx,vz)<.15)motion.speed=drift=0
        hit=contact(hull(x,z,next),nearby)
      }
      if(hit||!city.inCity(x,z)){
        if(turn)player.yaw=-group.rotation.y
        motion.speed=drift=0
        break
      }
      group.rotation.y=next
      player.x=x
      player.z=z
    }
    group.rotation.z=T.MathUtils.damp(group.rotation.z,-side*motion.speed*.009+.014*Math.sin(motion.crank),4,dt)
    if((input||side)&&!brake)motion.crank+=dt*(input<0?-1:1)*(3+Math.abs(motion.speed)*.41)
    return Math.abs(motion.speed)
  }
  function animate(time){
    group.rotation.x=.009*Math.sin(time*1.3)+.006*Math.cos(motion.crank)
    for(const {oar,s,forearm} of oars){
      const grip=forearm.localToWorld(oar.position.set(0,-33,0))
      group.worldToLocal(grip)
      axis.set(s*.8,.55,-.39).sub(grip).normalize()
      oar.quaternion.setFromUnitVectors(up,axis)
    }
  }
  return {nearest,board,dock,row,animate}
}
