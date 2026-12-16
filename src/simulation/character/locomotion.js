import {MathUtils} from '../../../vendor/three.module.min.js'

const {clamp,damp}=MathUtils
const {atan2,sin,cos,hypot}=Math

export function locomotion(player,group,motion,body){
  return function walk(dt,forward,side,sprint,slow){
    if(!dt)return 0
    const amount=clamp((hypot(forward,side)-.08)/.92,0,1)
    const pace=amount*(slow?1.55:sprint?7.1:3.3)
    const direction=player.yaw+atan2(side,forward)
    const x=sin(direction),z=-cos(direction)
    const air=motion.air>0||motion.vertical!==0
    let {vx,vz}=motion
    let dx=0,dz=0
    // Keep pivots and braking consistent even on long render frames.
    const steps=Math.ceil(dt*60),h=dt/steps
    for(let i=0;i<steps;i++){
      const speed=hypot(vx,vz)
      // Push harder across the old stride on cuts, keeping straight-line acceleration unchanged.
      const steering=amount*Math.min(18,5*hypot(vx-speed*x,vz-speed*z))
      const ax=x*pace-vx,az=z*pace-vz
      const braking=ax*vx+az*vz<0
      const rate=motion.jumping&&!amount?0:air?2.6:(braking?22:13)+steering
      const change=Math.min(1,rate*h/Math.max(hypot(ax,az),.0001))
      dx+=h*(vx+ax*change*.5)
      dz+=h*(vz+az*change*.5)
      vx+=ax*change
      vz+=az*change
      const drive=(hypot(vx,vz)-speed)/(h*13)
      motion.drive=damp(motion.drive,air?0:clamp(drive,-1,1),12,h)

      // Follow the running arc at speed. Let the body lead the feet as they plant for a pivot.
      const lead=amount&&!air?Math.max(0,5-speed):0
      const facing=air&&speed<=1?direction:atan2(vx+x*lead,-vz-z*lead)
      const delta=facing+group.rotation.y
      const angle=amount||(!air&&(vx||vz))?atan2(sin(delta),cos(delta)):0
      const limit=h*(air?4:18-speed*1.3)
      const turn=clamp(angle,-limit,limit)
      group.rotation.y-=turn
      motion.turn=damp(motion.turn,clamp(turn/(h*6),-1,1),13,h)
    }
    motion.vx=vx
    motion.vz=vz
    return body.move(dx,dz,dt)
  }
}
