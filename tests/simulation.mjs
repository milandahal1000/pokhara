import assert from 'node:assert/strict'
import {Group,Vector3} from '../vendor/three.module.min.js'
import {createAvatar} from '../src/simulation/character/avatar.js'
import {pedestrians} from '../src/simulation/pedestrians/walkers.js'
import {createTraffic} from '../src/simulation/traffic/traffic.js'

const terrain=(x,z)=>.08*x+.04*z
const avatar=createAvatar()
avatar.update(.1,0,undefined,terrain)
const ankles=avatar.limbs.map(l=>l.foot.getWorldPosition(new Vector3()))
for(const {x,y,z} of ankles)assert(Math.abs(y-terrain(x,z)-.09)<.005,'Each ankle follows the slope')

const roads=[['primary','Test road',[-300,0,0,0,300,0]]]
const settings={quality:'high',environment:{night:{value:1}}}
const scene=new Group(),player={x:0,z:14}
const traffic=createTraffic(scene,{blocked:()=>false},terrain,settings)
traffic.place(roads,player,[])
const fleet=scene.children.filter(o=>o.visible)
for(const type of ['Taxi','Minibus','Motorcycle','Delivery van','Cyclist','E-scooter']){
  assert(fleet.some(o=>o.name===type),type+' joins traffic')
}
traffic.update(.05,player)
assert(fleet.every(o=>o.children.at(-2).visible),'Headlights switch on at night')
settings.environment.night.value=0
traffic.update(.05,player)
assert(fleet.every(o=>!o.children.at(-2).visible),'Headlights switch off by day')

const paths=[]
paths.crossings=[{x:0,z:0,dx:0,dz:1,width:12}]
const walk=pedestrians(scene,terrain,settings)
let crossed=false,passing=false
for(let i=0;i<1200;i++){
  traffic.update(.05,player)
  walk(paths,.05*i,.05,player,()=>true,traffic)
  const person=scene.children.find(o=>o.name==='Walker')
  if(person.userData.crossing){
    const {x,z}=person.position
    assert(!traffic.blocked(x,z,.2),'Drivers yield while the crossing is occupied')
    if(z>5)crossed=true
  }
  if(i>700&&fleet.some(o=>Math.abs(o.position.x)<45&&o.userData.speed>2))passing=true
}
assert(crossed,'Walker reaches the opposite side')
assert(passing,'Opposing drivers keep circulating after reaching the ends of the street')

player.x+=56
const nearby=fleet.filter(o=>Math.abs(o.position.x-player.x)<65)
const old=nearby.map(o=>o.position.clone())
assert(nearby.length>0)
traffic.place(roads,player,[])
traffic.update(.05,player)
nearby.forEach((o,i)=>assert(o.visible&&o.position.distanceTo(old[i])<1,'Local traffic survives a district refresh'))
settings.quality='low'
traffic.place(roads,player,[])
assert(scene.children.filter(o=>o.visible&&o.userData.speed!==undefined).length<=6,'Low quality limits traffic')

const street=new Group(),queue=createTraffic(street,{blocked:()=>false},terrain,settings)
queue.place(roads,player,[])
const scooter=street.children.find(o=>o.name==='E-scooter'),van=street.children.find(o=>o.name==='Delivery van')
const wheel={x:scooter.position.x+10,z:scooter.position.z+.57}
const rider={x:wheel.x,z:wheel.z+.76}
for(let i=0;i<40;i++){
  const before=scooter.userData.speed
  queue.update(.1,rider,[wheel])
  assert(before-scooter.userData.speed<=.551,'Approaching traffic brakes gradually')
  assert(!queue.blocked(wheel.x,wheel.z),'Traffic stops short of the projecting front wheel')
  assert(scooter.position.x-van.position.x>3.12,'Following van stays clear of the scooter')
}
assert.equal(scooter.userData.speed,0)
assert.equal(van.userData.speed,0)
const normal={}
assert(queue.blocked(van.position.x,van.position.z+1,.35,normal)&&normal.z>.99,'Side contact points out of the van')
const walker=new Group()
walker.name='Walker'
walker.position.set(wheel.x+6,0,scooter.position.z)
street.add(walker)
for(let i=0;i<50;i++)queue.update(.1,player)
assert(scooter.position.x>wheel.x&&scooter.position.x<walker.position.x&&scooter.userData.speed===0,'Drivers yield outside marked crossings')
walker.visible=false
for(let i=0;i<30;i++)queue.update(.1,player)
assert(scooter.position.x>walker.position.x,'Hidden walkers release the lane')
