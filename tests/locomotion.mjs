import assert from 'node:assert/strict'
import {Group} from '../vendor/three.module.min.js'
import {createMotion} from '../src/simulation/transport/rides.js'
import {landBody} from '../src/simulation/transport/collisions.js'
import {locomotion} from '../src/simulation/character/locomotion.js'

const player={x:0,z:0,yaw:0},group=new Group(),motion=createMotion(group)
const body=landBody(player,group,motion,()=>true)
const walk=locomotion(player,group,motion,body)
const near=(actual,expected)=>assert(Math.abs(actual-expected)<.02,`${actual} ≈ ${expected}`)
for(const fps of [10,30,60,144]){
  motion.setMode('walk')
  player.x=player.z=group.rotation.y=0
  function move(seconds,forward,side=0,sprint=false,slow=false){
    for(let i=0;i<Math.round(seconds*fps);i++){
      walk(1/fps,forward,side,sprint,slow)
      motion.step(1/fps,0)
    }
  }
  move(.1,1,0,true)
  assert(motion.speed>0&&motion.speed<2&&motion.drive>0,'Accelerate from rest')
  move(.9,1,0,true)
  near(motion.speed,7.1)
  near(player.z,-5.16)
  move(.1,0)
  assert(motion.speed>0&&motion.drive<0,'Brake on release')
  move(.4,0)
  near(player.z,-6.31)
  assert.equal(motion.speed,0)
  move(.5,1,0,false,true)
  near(motion.speed,1.55)
  move(.5,.5)
  near(motion.speed,1.51)
  move(.5,1,1)
  near(motion.speed,3.3)
  near(group.rotation.y,-Math.PI/4)
  move(.1,-1,-1)
  assert(motion.speed<3.3&&Math.abs(motion.turn)>.3,'Brake into a pivot')
  move(.6,-1,-1)
  assert(motion.vz>2&&motion.vx< -2,'Face and travel in the new direction')
  motion.jump()
  const z=player.z
  move(.4,0)
  near(player.z-z,3.3*Math.SQRT1_2*Math.round(.4*fps)/fps)
  move(.3,1,1)
  assert(motion.air>0&&motion.vz>0,'Cannot reverse a jump in midair')
  move(.3,0)
  assert.equal(motion.air,0)
  motion.setMode('bike')
  motion.setMode('walk')
  move(.2,0)
  assert.equal(motion.speed,0,'Switching modes clears movement')

  player.x=player.z=group.rotation.y=0
  move(.1,-1)
  assert(player.z>.04&&Math.abs(group.rotation.y)>1.5,'A short backward tap starts a step and a pivot')
  move(.9,-1,0,true)
  const corner=player.z
  move(.2,0,1,true)
  assert(player.x>.45&&player.z>corner,'Cut into a running turn without losing all momentum')
  const across=Math.cos(group.rotation.y)*motion.vx-Math.sin(group.rotation.y)*motion.vz
  assert(Math.abs(across)<.2,'The body follows the arc without sliding sideways')
  move(.2,0,1,true)
  near(player.z-corner,1.02)
  near(motion.vx,7.1)
  const pivot=player.x
  move(.3,0,-1,true)
  assert(player.x-pivot<.7&&motion.vx< -1&&motion.drive>0,'Brake, plant and push off on a sprint reversal')
}

Object.assign(player,{x:0,z:0,yaw:Math.PI/2})
group.rotation.y=-player.yaw
const wall=landBody(player,group,motion,(x,z,normal)=>{
  if(x<1)return true
  normal.x=-1
  return false
})
const approach=locomotion(player,group,motion,wall)
for(let i=0;i<30;i++)approach(1/30,1,0)
near(player.x,1)
near(player.z,0)
near(motion.vx,0)
approach(1/30,0,0)
assert.equal(motion.speed,0,'Pushing a wall stores no momentum')
