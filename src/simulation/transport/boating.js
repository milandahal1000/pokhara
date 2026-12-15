import * as T from '../../../vendor/three.module.min.js'
import {inside,onPath,start} from '../../world/city.js'
import {dock as pier,onDock} from '../../world/landmarks/dock.js'
import {batch} from '../../shared/batch.js'
import {waterSurfaceAt} from '../../world/water.js'

export function boating(shore,avatar,city,player,motion,settings={}){
  const {group,limbs}=avatar
  const lake=city.data.water[0],bank=lake.concat(lake.slice(0,2))
  const cruises=shore.children.filter(o=>o.name==='boat'&&o.userData.paddle)
  const trafficPosition=new T.Vector3(),dockPoint=new T.Vector3()
  const boats=shore.children.filter(o=>o.name==='boat'&&!o.userData.paddle)
    .map(hull=>({hull,position:hull.position.clone(),berth:hull.getWorldPosition(new T.Vector3())}))
  const rig=new T.Group(),up=new T.Vector3(0,1,0),axis=new T.Vector3(),probe=new T.Vector3()
  rig.rotation.order='YXZ'
  rig.visible=false
  group.add(rig)
  const oar=new T.Group(),wood=batch(oar)
  wood.round(0x9e582b,0,.91,0,.026,2.08,.026)
  wood.box(0xda9d54,0,2.06,0,.065,.58,.185)
  wood.box(0x138287,0,2.29,0,.07,.068,.19)
    wood.finish()
  rig.add(oar)
  let boat
  let heading=player.yaw,yawSpeed=0,vx=0,vz=0,paddleSide=1
  let transition,launching=false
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
    heading=Math.PI/2-start.yaw
    group.rotation.set(0,-player.yaw,0)
    rig.rotation.y=heading-group.rotation.y
    group.position.set(player.x,waterSurfaceAt(player.x,player.z,0),player.z)
    group.updateMatrixWorld(true)
    rig.position.copy(group.worldToLocal(new T.Vector3(berth.x,waterSurfaceAt(berth.x,berth.z,0),berth.z)))
    transition={x:player.x,z:player.z,toX:berth.x,toZ:berth.z,elapsed:0}
    launching=true
    yawSpeed=vx=vz=motion.speed=0
    motion.paddleSide=1
    motion.stroke=0
    return true
  }
  function dock(){
    if(!boat)return
    shore.add(boat.hull)
    boat.hull.position.copy(boat.position)
    rig.visible=false
    rig.position.set(0,0,0)
    transition=null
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
    if(hitsDock(x,z,heading)&&!launching){
      const current=shore.worldToLocal(dockPoint.set(player.x,0,player.z)).x
      const next=shore.worldToLocal(dockPoint.set(x,0,z)).x
      if(next>=current-.001)return false
    }
    if(shore.visible)for(const other of cruises){
      const p=other.getWorldPosition(trafficPosition)
      if(Math.hypot(x-p.x,z-p.z)<6)return false
    }
    const shallow=!launching&&onPath(x,z,bank,3.2)
    return city.inCity(x,z)&&inside(x,z,lake)&&!shallow&&
      !city.data.islands.some(p=>inside(x,z,p,3.2))&&
      !boats.some(b=>b!==boat&&Math.hypot(x-b.berth.x,z-b.berth.z)<2.3)
  }
  function row(dt,input,side,boost,brake,time=0){
    if(transition){
      transition.elapsed=Math.min(.3,transition.elapsed+dt)
      const t=transition.elapsed/.3
      const eased=t*t*(3-2*t)
      player.x=transition.x+(transition.toX-transition.x)*eased
      player.z=transition.z+(transition.toZ-transition.z)*eased
      group.position.set(player.x,waterSurfaceAt(player.x,player.z,time),player.z)
      group.updateMatrixWorld(true)
      rig.position.copy(group.worldToLocal(probe.set(transition.toX,waterSurfaceAt(transition.toX,transition.toZ,time),transition.toZ)))
      if(t>=1){player.x=transition.toX;player.z=transition.toZ;rig.position.set(0,0,0);transition=null}
      return 0
    }
    const forwardX=-Math.sin(heading),forwardZ=-Math.cos(heading)
    const force=brake?0:input*(input<0?1.35:boost?4.3:3)
    const wind=.018+(settings.environment?.rain?.value||0)*.035
    vx+=forwardX*force*dt+Math.cos(time*.23+heading*.31)*wind*dt
    vz+=forwardZ*force*dt+Math.sin(time*.19+heading*.27)*wind*dt
    const longitudinal=vx*forwardX+vz*forwardZ
    yawSpeed+=side*(.62+Math.abs(longitudinal)*.24+Math.abs(force)*.14)*dt
    yawSpeed*=Math.exp(-(1.8+Math.abs(longitudinal)*.12)*dt)
    heading+=yawSpeed*dt
    const velocity=Math.hypot(vx,vz)
    const drag=Math.exp(-(.12+velocity*.075+(brake?4:0))*dt)
    vx*=drag
    vz*=drag
    const x=player.x+vx*dt,z=player.z+vz*dt
    if(clear(x,z)){player.x=x;player.z=z}
    else{vx=vz=0}
    if(launching&&!onPath(player.x,player.z,bank,3.2)&&!hitsDock(player.x,player.z,heading))launching=false
    const currentForwardX=-Math.sin(heading),currentForwardZ=-Math.cos(heading)
    motion.speed=vx*currentForwardX+vz*currentForwardZ
    if(!input&&!side&&Math.hypot(vx,vz)<(brake ? .05 : .015))motion.speed=vx=vz=0
    rig.rotation.y=heading-group.rotation.y
    if((input||side)&&!brake){
      motion.crank+=dt*(input<0?-1:1)*(1.9+Math.abs(motion.speed)*.48)
      const stroke=Math.floor(Math.abs(motion.crank)/(Math.PI*2))
      if(stroke!==motion.stroke){motion.stroke=stroke;paddleSide*=-1;motion.paddleSide=paddleSide}
    }
    return Math.abs(motion.speed)
  }
  function animate(time){
    if(!boat)return
    const center=transition?{x:transition.toX,z:transition.toZ}:player
    const samples=settings.profile?.physics?.water||4
    const probes=samples<=2?[[0,-2.2],[0,2.2]]:[[-.64,-2],[.64,-2],[-.64,2],[.64,2],[-.56,0],[.56,0]].slice(0,samples)
    let surface=0,fore=0,aft=0,port=0,starboard=0
    for(const [x,z] of probes){
      const wx=center.x+x*Math.cos(heading)+z*Math.sin(heading)
      const wz=center.z-x*Math.sin(heading)+z*Math.cos(heading)
      const y=waterSurfaceAt(wx,wz,time)
      surface+=y
      if(z<0)fore+=y
      if(z>0)aft+=y
      if(x<0)port+=y
      if(x>0)starboard+=y
    }
    surface/=probes.length
    fore/=Math.max(1,probes.filter(p=>p[1]<0).length)
    aft/=Math.max(1,probes.filter(p=>p[1]>0).length)
    port/=Math.max(1,probes.filter(p=>p[0]<0).length)
    starboard/=Math.max(1,probes.filter(p=>p[0]>0).length)
    rig.rotation.x=T.MathUtils.damp(rig.rotation.x,Math.atan((fore-aft)/4.2),5,.016)
    rig.rotation.z=T.MathUtils.damp(rig.rotation.z,Math.atan((port-starboard)/1.5)-sideRoll(),5,.016)
    oar.position.set(motion.paddleSide*.56,.86,-.62)
    oar.rotation.set(.32*Math.sin(motion.crank),0,motion.paddleSide*(.58+.19*Math.sin(motion.crank)))
    return surface
  }
  function sideRoll(){return Math.max(-.12,Math.min(.12,yawSpeed*motion.speed*.018))}
  return {nearest,board,dock,row,animate,get heading(){return heading}}
}
