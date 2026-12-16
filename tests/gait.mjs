import assert from 'node:assert/strict'
import {Vector3} from '../vendor/three.module.min.js'
import {createAvatar} from '../src/simulation/character/avatar.js'
import {createMotion} from '../src/simulation/transport/rides.js'

const avatar=createAvatar(), motion={mode:'walk'}
const chest=avatar.head.parent, hips=chest.parent
const tick=speed=>avatar.update(1/60,speed,motion)
const sole=(foot,z)=>foot.localToWorld(new Vector3(0,-9,z))
for (const [speed,min,max] of [[1.55,8,10],[3.3,11,13],[7.1,16,18]]) {
  for(let i=0;i<60;i++)tick(speed)
  let count=0,last=0,planted,heel
  for(let i=0;i<240;i++){
    tick(speed)
    if(planted){
      const slip=sole(planted,8).z-heel.z-speed/60
      assert(Math.abs(slip)<.006,'The planted heel stays fixed as the body moves forward')
      planted=null
    }
    const {footfall}=motion
    if (!footfall) continue
    const {foot}=avatar.limbs.find(l=>l.s===footfall)
    planted=foot
    heel=sole(foot,8)
    assert(Math.abs(Math.min(heel.y,sole(foot,-18).y))<.012,'Steps sound when the heel or toe meets the ground')
    assert.notEqual(footfall,last,'Feet alternate as the avatar moves')
    last=footfall
    count++
  }
  assert(count>=min&&count<=max,'Cadence follows actual travel speed')
}

motion.turn=1
motion.drive=1
tick(7.1)
assert(chest.rotation.z<0&&avatar.head.rotation.y<0,'Lean and glance into a right turn')
const spread=s=>Math.abs(avatar.limbs.find(l=>l.s===s).arm.rotation.z)
assert(spread(-1)>spread(1)+.2,'The outside arm balances a running turn')
const lean=chest.rotation.x
motion.drive=-1
tick(7.1)
assert(chest.rotation.x>lean,'Shift weight back when braking')

Object.assign(motion,{drive:0,turn:0,air:.8,vertical:2})
for(let i=0;i<40;i++){
  if(i===20)motion.vertical=-2
  tick(7.1)
  assert.equal(motion.footfall,0,'No contacts in the air')
}
Object.assign(motion,{air:0,vertical:0,land:1})
tick(0)
assert(Math.abs(motion.footfall)===1,'Landing produces one contact')
const height=hips.position.y
motion.land=.5
tick(0)
assert(hips.position.y<height,'Knees absorb the landing')
motion.land=0
for(let i=0;i<60;i++){
  tick(0)
  assert.equal(motion.footfall,0,'Standing still is silent')
}
motion.turn=1
let steps=0
for(let i=0;i<60;i++){
  tick(0)
  if(motion.footfall)steps++
}
assert(steps>=2,'Pivoting repositions the feet')
for (const mode of ['bike','scooter','boat']){
  Object.assign(motion,{mode,crank:2})
  tick(5)
  assert.equal(motion.footfall,0,'Riding does not trigger steps')
}

const jump=createMotion(avatar.group)
const soles=()=>avatar.limbs.map(({foot})=>Math.min(sole(foot,8).y,sole(foot,-18).y))
for(const speed of [0,7.1]){
  jump.setMode('walk')
  jump.speed=speed
  function frame(){
    jump.step(1/60,0)
    avatar.update(1/60,speed,jump)
  }
  for(let i=0;i<90;i++)frame()
  jump.jump()
  let landings=0
  for(let i=1;i<=64;i++){
    frame()
    if(i===4&&!speed){
      assert(hips.position.y<81&&soles().every(y=>Math.abs(y)<.01),'Bend both knees without lifting the feet')
    }
    if(i===7)assert(Math.min(...soles())<.015,'One foot pushes against the ground until liftoff')
    if(jump.air)assert.equal(jump.footfall,0)
    if(i===25){
      const [a,b]=avatar.limbs.map(({foot})=>sole(foot,8).z)
      assert(speed?Math.abs(a-b)>.45:Math.abs(a-b)<.12,'Split the stride only on a running jump')
    }
    if(jump.land===1&&jump.footfall)landings++
  }
  assert.equal(landings,1,'Each jump produces one landing sound')
}
