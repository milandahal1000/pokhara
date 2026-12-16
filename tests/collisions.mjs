import assert from 'node:assert/strict'
import {Group} from '../vendor/three.module.min.js'
import {indexCity} from '../src/world/city.js'
import {hitsProp} from '../src/world/district.js'
import {createMotion} from '../src/simulation/transport/rides.js'
import {landBody} from '../src/simulation/transport/collisions.js'
import {pedestrians} from '../src/simulation/pedestrians/walkers.js'

const city=indexCity({
  bounds:[-20,-20,20,20],roads:[],parks:[],water:[],islands:[],
  buildings:[[1,[0,-8,.08,-8,.08,8,0,8]],[1,[4,0,10,6,10,8,4,2]]]
})
const player={x:5,z:0,yaw:0},group=new Group(),motion=createMotion(group)
const open=(x,z,normal)=>!city.blocked(x,z,.3,false,normal)
const body=landBody(player,group,motion,open)
for(const frames of [1,6]){
  Object.assign(player,{x:5,z:0})
  for(let i=0;i<frames;i++)body.move(0,1/frames,.1/frames)
  assert(open(player.x,player.z)&&player.x>5.2&&player.z>.78,'Slide along a diagonal facade')
}
for(const mode of ['walk','bike','scooter']){
  motion.setMode(mode)
  Object.assign(player,{x:-1.2,z:0,yaw:Math.PI/2})
  group.rotation.y=-player.yaw
  motion.speed=13
  body.move(1.3,0,.1)
  assert(body.fits(player.x,player.z,player.yaw))
  const front=motion.vehicle?body.wheelCenters()[0]:player
  assert(front.x<=-.3&&front.x>-.305,'Stop at a thin wall without tunneling')
  assert(motion.impact>0)
  if(motion.vehicle)assert.equal(motion.speed,0)
  const contactX=player.x
  for(let i=0;i<10;i++)body.rebound(1/60)
  assert(player.x<contactX-.20&&!motion.recoil,'A hard, direct impact pushes the player away briefly')
  assert(body.move(-.15,0,.1)>0,'Back away after contact')
}
motion.setMode('bike')
Object.assign(player,{x:-.5,z:0,yaw:Math.PI})
group.rotation.y=0
body.steer()
assert(player.yaw<.4&&body.fits(player.x,player.z,player.yaw),'Front wheel cannot swing through a wall')

Object.assign(player,{x:-1,z:0,yaw:Math.PI/4})
group.rotation.y=-player.yaw
motion.speed=8
body.move(.8/Math.SQRT2,-.8/Math.SQRT2,.1)
assert(Math.abs(motion.speed-4)<.01&&Math.abs(motion.skid+4)<.01,'A scrape preserves tangential momentum')
motion.setMode('walk')
assert.equal(motion.skid,0)

const scene=new Group(),walk=pedestrians(scene,()=>0)
const routes=[{x:0,z:4,dx:0,dz:-1,length:10,offset:0,speed:1}]
const rider={x:0,z:0},wheel={x:0,z:.76}
for(let i=0;i<140;i++){
  walk(routes,i*.05,.05,rider,()=>true,null,[wheel])
  const p=scene.children[0].position
  assert(Math.hypot(p.x,p.z-wheel.z)>=.6&&Math.hypot(p.x,p.z)>=.6,'Walkers avoid the rider and both wheels')
}
assert(scene.children[0].position.z< -2,'Walker passes after making room')

const rail=[0,0,.23,8,.6,.8],contact={}
for(const t of [-7.5,0,7.5]){
  assert(hitsProp(.6*t-.4,.8*t+.3,rail,contact))
  assert(Math.abs(contact.x+.8)<1e-8&&Math.abs(contact.z-.6)<1e-8,'Railing normal stays constant between posts')
}
const planter=[0,0,1.08,2.36,0,1]
assert(hitsProp(1.24,2.53,planter),'A planter corner has solid clearance')
assert(!hitsProp(1.32,2.6,planter),'A walker can round the same corner')
