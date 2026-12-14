import assert from 'node:assert/strict'
import {Box3,Group,ShaderLib,Texture} from '../vendor/three.module.min.js'
import {addBuildings,buildingHeight} from '../src/world/buildings/buildings.js'

const outline=[0,0,10,0,10,8,0,8]
const shop=[4,outline,{type:'shop',name:'Pasal',height:14}]
const roads=[['primary','Phewa',[-10,-8,20,-8]]]
const textures={facades:new Texture(),homes:new Texture()}
const environment={night:{value:0},wet:{value:0}}
function build(quality,detail,building=shop){
  const group=new Group()
  group.userData.center={x:5,z:4}
  addBuildings([building],group,textures,()=>0,roads,null,[],{quality,detail,environment})
  return group
}

// A quality change can remove fittings but must preserve the roof, entrance and room lighting.
let last=0,rooms
for(const quality of ['low','medium','high']){
  const group=build(quality,true)
  assert.equal(group.userData.storefronts[0].nz,-1)
  assert.equal(new Box3().setFromObject(group).max.y,buildingHeight(shop,5,4))
  const fittings=group.children.filter(obj=>obj.isInstancedMesh).reduce((n,obj)=>n+obj.count,0)
  assert(fittings>last)
  last=fittings
  const wall=group.children.find(obj=>obj.material.map===textures.facades)
  const {position,room}=wall.geometry.attributes
  assert.equal(position.count,room.count)
  if(rooms)assert.deepEqual(room.array,rooms)
  rooms=room.array
  const shader={...ShaderLib.lambert,uniforms:{}}
  wall.material.onBeforeCompile(shader)
  assert.equal(shader.uniforms.night,environment.night)
  assert.equal(shader.uniforms.wet,environment.wet)
}
for(const shape of ['flat','gabled']){
  const house=[2,outline,{type:'house',roofShape:shape}]
  const distant=build('low',false,house)
  assert(Math.abs(new Box3().setFromObject(distant).max.y-buildingHeight(house,5,4))<1e-5)
}
