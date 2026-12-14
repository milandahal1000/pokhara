import * as T from '../../../vendor/three.module.min.js'
import {inside,onPath,start} from '../../world/city.js'
import {dock as pier,onDock} from '../../world/landmarks/dock.js'
import {batch} from '../../shared/batch.js'

export function boating(shore,avatar,city,player,motion){
  const {group,limbs}=avatar
  const lake=city.data.water[0],bank=lake.concat(lake.slice(0,2))
  const cruises=shore.children.filter(o=>o.name==='boat'&&o.userData.paddle)
  const trafficPosition=new T.Vector3(),dockPoint=new T.Vector3()
  const boats=shore.children.filter(o=>o.name==='boat'&&!o.userData.paddle)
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
  let boat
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
  function board(){
    if(boat||motion.air)return false
    boat=nearest()
    if(!boat)return false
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
  }
  function hitsDock(x,z,rotation){
    if(!shore.visible)return false
    const p=shore.worldToLocal(dockPoint.set(x,0,z))
    if(p.x>-9.25&&p.x<0&&p.z>-54&&p.z<16)return true
    // Project the 6 m hull onto both pier axes so boats can leave parallel to the deck.
    const angle=rotation+start.yaw
    const a=Math.abs(Math.sin(angle)),b=Math.abs(Math.cos(angle))
    return p.x>pier.outer-3*a-.85*b&&Math.abs(p.z-pier.center)<pier.halfWidth+3*b+.85*a
  }
  function clear(x,z){
    if(hitsDock(x,z,group.rotation.y))return false
    if(shore.visible)for(const other of cruises){
      const p=other.getWorldPosition(trafficPosition)
      if(Math.hypot(x-p.x,z-p.z)<6)return false
    }
    return city.inCity(x,z)&&inside(x,z,lake)&&!onPath(x,z,bank,3.2)&&
      !city.data.islands.some(p=>inside(x,z,p,3.2))&&
      !boats.some(b=>b!==boat&&Math.hypot(x-b.berth.x,z-b.berth.z)<2.3)
  }
  function row(dt,input,side,boost,brake){
    player.yaw+=side*dt*1.17
    const target=brake?0:input*(input<0?2:boost?5.8:3.3)
    motion.speed=T.MathUtils.damp(motion.speed,target,brake?7:input?1.25:.78,dt)
    if(!target&&Math.abs(motion.speed)<.025)motion.speed=0
    if(side||input){
      const angle=player.yaw+group.rotation.y
      const turn=group.rotation.y-T.MathUtils.clamp(Math.atan2(Math.sin(angle),Math.cos(angle)),-dt*1.6,dt*1.6)
      if(!hitsDock(player.x,player.z,turn))group.rotation.y=turn
      else player.yaw=-group.rotation.y
    }
    const step=motion.speed*dt
    const x=player.x-step*Math.sin(group.rotation.y),z=player.z-step*Math.cos(group.rotation.y)
    if(step&&clear(x,z)){player.x=x;player.z=z}
    else motion.speed=0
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
