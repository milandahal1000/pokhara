import {Vector3} from '../../../vendor/three.module.min.js'

// The rider and the two wheels follow the same heading, independent of the camera.
export function landBody(player,group,motion,open){
  const wheels=[new Vector3(),new Vector3()]
  const normal={x:0,z:0}

  function wheelCenters(x=player.x,z=player.z,yaw=-group.rotation.y){
    const {front,rear}=motion.vehicle
    const s=Math.sin(yaw),c=Math.cos(yaw)
    wheels[0].set(x-front*s,0,z+front*c)
    wheels[1].set(x-rear*s,0,z+rear*c)
    return wheels
  }
  function fits(x,z,yaw,contact){
    if(!open(x,z,contact))return false
    if(motion.vehicle)for(const p of wheelCenters(x,z,yaw)){
      if(!open(p.x,p.z,contact))return false
    }
    return true
  }
  function steer(){
    const delta=player.yaw+group.rotation.y
    const turn=Math.atan2(Math.sin(delta),Math.cos(delta))
    const count=Math.ceil(Math.abs(turn)/.15)
    for(let i=0;i<count;i++){
      const next=turn/count-group.rotation.y
      if(!fits(player.x,player.z,next)){
        player.yaw=-group.rotation.y
        break
      }
      group.rotation.y=-next
    }
  }
  function rebound(dt){
    const kick=motion.recoil
    if(!kick)return false
    if(!motion.vehicle)motion.stopWalking()
    // Dissipate the normal impulse over 160 ms without turning the rider around.
    const left=Math.max(0,kick.time-dt)
    const distance=kick.speed*(kick.time**2-left**2)/.32
    const x=player.x+kick.x*distance,z=player.z+kick.z*distance
    if(fits(x,z,-group.rotation.y)){
      player.x=x
      player.z=z
      kick.time=left
    }else kick.time=0
    if(!kick.time)motion.recoil=null
    return true
  }
  function move(dx,dz,dt){
    const yaw=-group.rotation.y
    const s=Math.sin(yaw),c=Math.cos(yaw)
    if(motion.vehicle){
      dx+=c*motion.skid*dt
      dz+=s*motion.skid*dt
    }
    const startX=player.x,startZ=player.z
    // Trace to contact, then spend the remaining frame sliding along the surface.
    for(let hit=0;hit<3;hit++){
      const distance=Math.hypot(dx,dz)
      if(distance<.00001)break
      const count=Math.ceil(distance/.14)
      const x=player.x,z=player.z
      normal.x=normal.z=0
      let i=1
      while(i<=count&&fits(x+dx*i/count,z+dz*i/count,yaw,normal))i++
      if(i>count){
        player.x=x+dx
        player.z=z+dz
        break
      }
      let lo=(i-1)/count,hi=i/count
      for(let j=0;j<6;j++){
        const t=(lo+hi)/2
        if(fits(x+dx*t,z+dz*t,yaw,normal))lo=t
        else hi=t
      }
      player.x=x+lo*dx
      player.z=z+lo*dz
      const dot=dx*normal.x+dz*normal.z
      if(!dot){
        motion.speed=motion.skid=0
        if(!motion.vehicle)motion.stopWalking()
        break
      }
      let impact=Math.abs(motion.speed*dot)/distance
      if(motion.vehicle){
        // Project both velocity components so a persistent scrape costs no extra impulse.
        const forward=s*normal.x-c*normal.z,right=c*normal.x+s*normal.z
        const impulse=motion.speed*forward+motion.skid*right
        impact=Math.abs(impulse)
        motion.speed-=impulse*forward
        motion.skid-=impulse*right
        if(Math.abs(motion.speed)<.08)motion.speed=0
      }else{
        const impulse=motion.vx*normal.x+motion.vz*normal.z
        motion.vx-=impulse*normal.x
        motion.vz-=impulse*normal.z
      }
      if(impact>4&&motion.impact<.08&&Math.abs(dot)>.90*distance){
        const sign=-Math.sign(dot)
        motion.recoil={x:normal.x*sign,z:normal.z*sign,speed:Math.min(3,impact*.3),time:.16}
      }
      if(impact>2)motion.impact=Math.max(motion.impact,Math.min(1,impact/8))
      dx=(dx-dot*normal.x)*(1-lo)
      dz=(dz-dot*normal.z)*(1-lo)
    }
    const speed=Math.hypot(player.x-startX,player.z-startZ)/Math.max(dt,.001)
    if(!motion.vehicle)motion.speed=speed
    return speed
  }
  return {fits,steer,move,rebound,wheelCenters}
}
