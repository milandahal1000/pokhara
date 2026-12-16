import './world.mjs'
import './buildings.mjs'
import './simulation.mjs'
import './collisions.mjs'
import './gait.mjs'
import './dining.mjs'
import './locomotion.mjs'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {indexCity,start,names,inside,waterLevel} from '../src/world/city.js'
import {createTraffic} from '../src/simulation/traffic/traffic.js'
import {boating,boatFare} from '../src/simulation/transport/boating.js'
import {templeSites} from '../src/world/landmarks/temples.js'
import {waterfalls} from '../src/world/landmarks/waterfalls.js'
import {createMotion} from '../src/simulation/transport/rides.js'
import {createWallet} from '../src/simulation/money.js'
import {footSurface} from '../src/simulation/audio/footsteps.js'
import {pedestrians} from '../src/simulation/pedestrians/walkers.js'
import {createAvatar} from '../src/simulation/character/avatar.js'
import {getHeight} from '../src/world/terrain/terrain.js'
import {addStreets} from '../src/world/roads/street.js'
import {lakeBank,lakeTraffic} from '../src/world/landmarks/lakeside.js'
import {dock as pier,dockStop,onDock} from '../src/world/landmarks/dock.js'
import {addBuildings} from '../src/world/buildings/buildings.js'
import {directory,approach} from '../src/interface/map/places.js'
import {Group,Box3,Vector3} from '../vendor/three.module.min.js'

const json=name=>JSON.parse(readFileSync(new URL('../data/'+name+'.json',import.meta.url)))
const city=indexCity(json('city'))
const height=getHeight(json('heights'))
city.temples=templeSites(city)
city.falls=waterfalls(city,height)
assert.equal(height(start.x,start.z),0)
const dockEntry={x:start.x+Math.cos(start.yaw)*-9.5-Math.sin(start.yaw)*pier.center,z:start.z+Math.sin(start.yaw)*-9.5+Math.cos(start.yaw)*pier.center}
const dockEnd={x:start.x+Math.cos(start.yaw)*-11.8-Math.sin(start.yaw)*pier.center,z:start.z+Math.sin(start.yaw)*-11.8+Math.cos(start.yaw)*pier.center}
assert.equal(dockStop[0],'Lakeside Boat Dock')
assert(pier.outer<pier.bays&&pier.bays<pier.inner)
assert(onDock(dockEntry.x,dockEntry.z))
assert(onDock(dockEnd.x,dockEnd.z))
assert(!onDock(start.x,start.z))
const save={getItem(){return this.value},setItem(key,value){this.value=value}}
const wallet=createWallet(city,save)
const total=wallet.places.length
assert(total>30000,'Coins are distributed across the street network')
assert.equal(new Set(wallet.places.map(p=>p[5]??p[0])).size,total,'Every pickup has a unique save ID')
assert.equal(wallet.places.filter(p=>p[4]>=50).length,32,'Original landmark rewards are preserved')
assert.equal(wallet.balance,0)
assert(!wallet.nearby(start),'Starting the game does not award money')
for(const [,x,z] of wallet.places)assert(onDock(x,z)||!city.blocked(x,z,.3),'Each coin is on playable land')
const firstSpot={x:start.x+8*Math.sin(start.yaw),z:start.z-8*Math.cos(start.yaw)}
const coin=wallet.nearby(firstSpot)
assert(!wallet.collect(coin),'Selecting a map pin cannot collect a coin')
assert(!wallet.collect(firstSpot,0),'Fast travel onto a coin does not award money')
assert(!wallet.collect(start,3),'Moving outside pickup range does not award money')
assert.equal(save.value,undefined)
assert.equal(wallet.collect(firstSpot,3),coin,'Walk straight ahead to collect the first coin')
assert.equal(wallet.balance,50)
assert(!wallet.collect(firstSpot,3),'Each location pays only once')
assert(!wallet.collect({...dockEntry,boating:true},2),'Rowing past the dock leaves the coin on land')
const nextSpot={x:start.x+18*Math.sin(start.yaw),z:start.z-18*Math.cos(start.yaw)}
const second=wallet.nearby(nextSpot)
assert.equal(second[4],25)
assert.equal(wallet.nearby({...nextSpot,x:nextSpot.x+2}),second,'Collect even when passing beside a coin')
assert(wallet.collect(nextSpot,3)===second&&!wallet.around(nextSpot.x,nextSpot.z,5).length)
const restored=createWallet(city,save)
assert.equal(restored.balance,75)
assert.equal(restored.places.length,total-2)
assert(!restored.nearby(nextSpot),'A collected street coin stays hidden on reload')
for(const d of [28,38,48,58,-10,-20,-30,-40,-50]){
  assert(restored.nearby({x:start.x+d*Math.sin(start.yaw),z:start.z-d*Math.cos(start.yaw)}),'The promenade has a trail in both directions')
}
for(const name of ['Prithvi Chowk','Hallan Chowk','Sarangkot','World Peace Pagoda']){
  const [,x,z]=wallet.places.find(p=>p[0]===name)
  assert(wallet.around(x,z,150).length>=10,name+' has several nearby street pickups')
}
save.value='["Lakeside","Lakeside","invalid",1000]'
const buyer=createWallet(city,save)
assert.equal(buyer.balance,50,'Unrecognized and repeated rewards have no value')
for(const price of [0,-25,NaN,1.5,51])assert(!buyer.spend(price))
assert(buyer.spend(25)&&buyer.balance===25,'Spend from an old save')
assert(!buyer.spend(50)&&buyer.balance===25,'No overdraft')
assert(buyer.collect(nextSpot,3))
const fares=createWallet(city,save)
assert.equal(fares.balance,50,'Later pickups preserve earlier purchases')
assert(!fares.nearby(firstSpot)&&!fares.nearby(nextSpot),'Spending never restores coins')
save.value='invalid'
const empty=createWallet(city,save)
assert.equal(empty.balance,0)
assert.equal(footSurface(city,start.x,start.z),'tile')
assert.equal(footSurface(city,dockEntry.x,dockEntry.z),'wood')
const ground={roads:[['primary','',[-40,0,40,0]],['track','',[-40,14,40,14]]],parks:[],buildings:[]}
const surfaceAt=z=>footSurface({nearby:()=>ground},0,z)
assert.deepEqual([0,7,14,18].map(surfaceAt),['concrete','tile','soil','grass'])
assert.deepEqual(approach({blocked:()=>true},dockStop),{
  x:dockStop[1],z:dockStop[2],yaw:start.yaw-Math.PI/2,pitch:.32,distance:5.35
})
assert.equal(city.blocked(start.x,start.z),false)
assert.equal(city.blocked(-1448,-639),true)
assert.equal(city.blocked(-235,-867),true)
assert.equal(city.blocked(city.data.bounds[2]+1,0),true)
const scene=new Group(),traffic=createTraffic(scene,city,height)
for(const name of names.slice(1)){
  const [,x,z]=city.data.pois.find(p=>p[0]===name)
  const target=city.nearest(x,z,80)
  assert(target && !city.blocked(target.x,target.z),name)
  assert(Number.isFinite(height(target.x,target.z)),name)
  const group=new Group(), obstacles=[]
  group.userData.center=target
  const {roads}=city.nearby(target.x,target.z,235)
  const paths=addStreets(roads,group,[],city.blocked,obstacles,height)
  if(name.endsWith('Chowk')){
    assert(paths.length>0,name+' has sidewalks')
    traffic.place(roads,target,obstacles)
    const fleet=scene.children.filter(obj=>obj.visible)
    assert(fleet.some(obj=>obj.name==='Minibus') && fleet.some(obj=>obj.name==='Taxi'))
    const from=fleet.map(obj=>obj.position.clone())
    for(let i=0;i<150;i++){
      traffic.update(.05,target)
      assert(!traffic.blocked(target.x,target.z))
    }
    assert(fleet.some((obj,i)=>obj.position.distanceTo(from[i])>8),name+' has moving traffic')
  }
  for(const {x,z,dx,dz,length} of paths.slice(0,10)){
    for(let t=0;t<length;t+=.3){
      const a=x+dx*t,b=z+dz*t
      assert(!city.blocked(a,b),name+' sidewalk crosses a building or water')
      assert(!obstacles.some(([u,v,r])=>Math.hypot(u-a,v-b)<r+.26),name+' sidewalk obstacle')
    }
  }
}
const bank=new Group(), reeds=[]
bank.userData.center=start
lakeBank(bank,city.data.water[0],reeds,[],height)
assert(reeds.length && reeds.every(([x,,z])=>!inside(x,z,city.data.water[0])),'Lakeside reeds are on the bank')
for(let i=0;i<=100;i++){
  const x=start.x+.257*i,z=start.z-.966*i
  assert(!city.blocked(x,z),'Lakeside walk at '+i+' m')
  assert(Math.abs(height(x,z))<.1)
}
const {search}=directory(city.data)
assert.equal(search('Phewa boating',start)[0].place,dockStop)
assert.deepEqual(approach(city,dockStop),{
  x:dockStop[1],z:dockStop[2],yaw:start.yaw-Math.PI/2,pitch:.32,distance:5.35
})
for(const [term,result] of [
  ['फेवा ताल','Phewa Lake'],['begnas lake','Begnas Tal'],['Ward १९','Pokhara-19'],
  ['Mahendra Cave','Mahendra Cave'],['17 Siddhartha Highway','17 Siddhartha Highway'],
  ['Tal Barahi Temple','Tal Barahi Temple'],['Pokhara Shanti Stupa','World Peace Pagoda']
]){
  const {place}=search(term,start)[0]
  assert.equal(place[0],result)
}
const address=search('17 Siddhartha Highway',start)[0].place
const outline=city.buildingAt(address[1],address[2])
assert.equal(city.buildingInfo(outline).address,address[0])
assert(!city.inCity(city.data.bounds[0]+20,city.data.bounds[1]+20))
for(const place of city.data.places){
  assert(city.inCity(place[1],place[2]),place[0])
  if(place[3]==='temple')assert(city.temples.find(place),place[0]+' needs a structure')
  const landing=approach(city,place)
  assert(landing&&!city.blocked(landing.x,landing.z),place[0]+' needs a clear arrival point')
}
for(const place of city.data.pois.filter(p=>/Temple|Pagoda/.test(p[0]))){
  const site=city.temples.find(place)
  assert(site&&site.height>5,place[0])
}
assert.equal(city.falls.sites.length,7)
for(const {place} of search('waterfall',start)){
  const landing=approach(city,place)
  assert(landing.site,place[0])
  const district=new Group(),obstacles=[]
  district.userData.center=landing
  city.falls.place(district,obstacles,[])
  const {x,z,name}=landing.site
  assert(district.getObjectByName(name)?.children.length>=4,name+' has a waterfall scene')
  assert(city.falls.terrain(x,z)<height(x,z),name+' has a recessed pool')
  assert(!obstacles.some(([a,b,r])=>Math.hypot(landing.x-a,landing.z-b)<r+.22),name)
}
assert.equal(approach(city,search('Davis Falls',start)[0].place).site.name,"Devi's Falls")
const house=new Group()
house.userData.center={x:0,z:0}
addBuildings([[3,[0,0,9,0,9,6,5,6,5,8,0,8],{height:11,roofShape:'gabled'}]],house,{},()=>0)
assert.equal(new Box3().setFromObject(house).max.y,11,'Roof respects mapped height')

for(const name of ['World Peace Pagoda','Taal Barahi Mandir']){
  const site=new Group()
  site.userData.center=start
  addBuildings([city.data.buildings.find(b=>b[2]?.name===name)],site,{},height)
  const bounds=new Box3().setFromObject(site)
  assert(bounds.max.y-bounds.min.y>(name.startsWith('World')?34:7),name)
}

const shore=new Group()
shore.position.set(start.x,0,start.z)
shore.rotation.y=-start.yaw
const environment={night:{value:0},rain:{value:0}}
const animate=lakeTraffic(shore,null,{environment},[-52,-36,-18,0,9])
const ropes=shore.children.find(obj=>obj.isLineSegments).geometry
const boats=shore.children.filter(obj=>obj.name==='boat')
const gliders=shore.children.filter(obj=>obj.name==='paraglider')
assert(boats.length && gliders.length)
let previous
for(let time=0;time<60;time+=2){
  animate(time)
  shore.updateMatrixWorld()
  for(const boat of boats) {
    const {x,z}=boat.getWorldPosition(new Vector3())
    assert(inside(x,z,city.data.water[0]) && height(x,z)===0,'Boat stays on Phewa Lake')
    const hull=new Box3().setFromObject(boat.children[0])
    assert(hull.min.y<waterLevel && hull.max.y>waterLevel+.45,'Hull floats above the waterline')
  }
  const positions=gliders.map(g=>g.position.clone())
  if(previous)positions.forEach((p,i)=>assert(p.distanceTo(previous[i])>10,'Glider keeps moving'))
  previous=positions
}
const tied=ropes.drawRange.count
assert(tied>0)
for(const state of [environment.rain,environment.night]){
  state.value=1
  animate(61)
  assert(gliders.every(g=>!g.visible))
  state.value=0
}
animate(62)
assert(gliders.every(g=>g.visible))
const crowd=new Group(),walk=pedestrians(crowd,()=>0)
const path=[{x:0,z:6,dx:0,dz:-1,length:14,offset:0,speed:1}]
for(let i=0;i<240;i++){
  walk(path,i/20,.05,{x:0,z:0},x=>x<=0)
  const {x,z}=crowd.children[0].position
  assert(x<=0 && Math.hypot(x,z)>.69,'Walkers step around the player on the open side')
}
assert.equal(crowd.children[0].position.x,0,'Walker returns to their original path')

const avatar=createAvatar(),motion=createMotion(avatar.group)
for(const fps of [10,30,60,144])for(const speed of [0,7.1]){
  motion.setMode('walk')
  motion.speed=speed
  assert(motion.jump()&&motion.jumping&&!motion.jump(),'Only one takeoff starts per press')
  let peak=0,queued=false
  for(let frame=1;frame<=fps;frame++){
    motion.step(1/fps,0)
    if(frame/fps<=.12)assert.equal(motion.air,0,'The feet stay planted during preparation')
    peak=Math.max(peak,motion.air)
    if(motion.vertical>0)assert(!motion.jump()&&!motion.queuedJump,'No double jump on ascent')
    if(motion.vertical<0&&motion.air<.3){
      assert(!motion.jump()&&motion.vertical<0,'A late press does not reset downward velocity')
      queued=true
    }
    if(motion.land)break
  }
  assert(Math.abs(peak-(speed ? .57 : .40))<.02,'Standing and running arcs are consistent across frame rates')
  assert(queued&&motion.land===1&&!motion.jumping,'Touch down before jumping again')
  motion.step(.1,0)
  assert.equal(motion.air,0,'Absorb the landing first')
  motion.step(.18,0)
  assert(motion.air>0&&motion.vertical>0,'A late press carries through to takeoff')
}
for(const mode of ['bike','scooter']){
  motion.setMode(mode)
  assert(!motion.jump())
  const wheel=motion.vehicle.frame.children[0]
  for(let i=0;i<30;i++){
    motion.accelerate(.05,1,false,false)
    motion.spin(.05*motion.speed)
    avatar.update(.05,motion.speed,motion)
  }
  assert(wheel.rotation.x<0 && motion.speed>=6)
  avatar.group.updateMatrixWorld()
  for(const {foot} of avatar.limbs)assert(foot.getWorldPosition(new Vector3()).y>.17)
  for(let i=0;i<10;i++)motion.accelerate(.05,1,false,true)
  assert.equal(motion.speed,0,'Braking takes priority')
}
motion.setMode('walk')
assert(motion.jump())
motion.step(.1,0)
motion.step(.04,.08)
assert(motion.air>.013&&motion.air<.015,'Only the airborne part of the step counts against uphill clearance')
motion.step(.1,.5)
assert.equal(motion.air,0,'Land on higher terrain')
const passing=boats.find(b=>b.userData.paddle)
const parked=passing.position.clone()
animate(60,parked)
assert(parked.x===passing.position.x&&parked.z===passing.position.z,'Cruising boat yields to the player')
animate(61)
assert(parked.distanceTo(passing.position)>0,'Cruising boat resumes')
const player={...start},lake=boating(shore,avatar,city,player,motion)
Object.assign(player,dockEntry,{yaw:start.yaw})
const ferry=lake.nearest()
assert(ferry&&!lake.board(empty)&&ferry.hull.parent===shore,'Insufficient funds leave the boat moored')
motion.meal={item:'tea'}
assert(!motion.jump()&&!lake.board(fares)&&fares.balance===50,'Finish eating before jumping or boarding')
motion.meal=null
assert(lake.board(fares))
assert.equal(fares.balance,50-boatFare)
motion.setMode('boat')
assert(!motion.jump()&&!lake.board(wallet)&&wallet.balance===75,'Never charge twice for boarding')
avatar.group.rotation.y=-player.yaw
animate(63)
assert.equal(ropes.drawRange.count,tied*11/12,'The boarded hull is untied')
assert.equal(ferry.hull.position.length(),0,'Traffic animation leaves the occupied hull on the rig')
for(let i=0;i<240;i++)lake.row(1/240,.3,0,false,false)
assert(motion.speed>.5,'Gentle joystick input at high refresh rates starts rowing')
for(let i=0;i<200;i++)lake.row(.1,1,0,true,false)
assert(Math.hypot(player.x-start.x,player.z-start.z)>80,'Can row beyond the first district')
assert(inside(player.x,player.z,city.data.water[0]))
avatar.update(.05,motion.speed,motion)
lake.animate(1)
const yaw=player.yaw
lake.row(.1,0,1,false,false)
assert(player.yaw>yaw)
for(let i=0;i<12;i++)lake.row(.1,0,0,false,true)
assert.equal(motion.speed,0)
for(let i=0;i<700;i++)lake.row(.1,-1,0,false,false)
assert(inside(player.x,player.z,city.data.water[0])&&motion.speed===0,'Reverse stops before land')

const cruise=passing.getWorldPosition(new Vector3())
const angle=passing.rotation.y+shore.rotation.y
Object.assign(player,{x:cruise.x+6.1*Math.sin(angle),z:cruise.z+6.1*Math.cos(angle),yaw:-angle})
avatar.group.rotation.y=angle
motion.speed=5
lake.row(.1,0,0,false,false)
assert(motion.speed<0&&Math.hypot(player.x-cruise.x,player.z-cruise.z)>=6,'A bow-on impact rebounds without crossing the other hull')

Object.assign(player,{x:-584,z:281,yaw:-Math.PI/2})
avatar.group.rotation.y=-player.yaw
for(let i=0;i<50;i++)lake.row(.1,1,0,true,false)
assert(player.x>-597.6&&player.x< -596&&motion.speed===0,'The bow stops clear of Tal Barahi island')

const approachPier=shore.localToWorld(new Vector3(pier.outer-3.15,0,pier.center+.75))
Object.assign(player,{x:approachPier.x,z:approachPier.z,yaw:start.yaw+Math.PI/2-.35})
avatar.group.rotation.y=-player.yaw
motion.speed=5
lake.row(.1,0,0,false,false)
const deflected=shore.worldToLocal(new Vector3(player.x,0,player.z))
assert(deflected.x<pier.outer-3&&deflected.z<pier.center+.65,'A glancing hit slides along the pier')
lake.dock()
Object.assign(player,dockEntry,{yaw:start.yaw})
assert(ferry.hull.parent===shore&&ferry.hull.position.equals(ferry.position))
animate(64)
assert.equal(ropes.drawRange.count,tied,'Docking restores the mooring line')
player.x=-1448;player.z=-639
assert(!lake.board(wallet)&&wallet.balance===75,'No boarding or charge from open water')
console.log('Graphics, weather, block loading, search, travel, temples, waterfalls, buildings, terrain, collisions, wallet, fares, rowing, gliders, crossings, traffic, jumping and riding passed.')
