import assert from 'node:assert/strict'
import {Group} from '../vendor/three.module.min.js'
import {profiles,qualityFor,settingsFor} from '../src/rendering/graphics/profiles.js'
import {advance} from '../src/rendering/weather/weather.js'
import {indexCity} from '../src/world/city.js'
import {cityBlocks} from '../src/world/blocks.js'
import {junctions} from '../src/world/roads/junctions.js'

const settings=settingsFor({quality:'constructor',hour:24,weather:'invalid'},false)
assert.deepEqual([settings.quality,settings.hour,settings.weather],['medium',16,'clear'])
assert.equal(settingsFor(null,true).quality,'low')
const manual=settingsFor({quality:'low',crowds:'high',contacts:'invalid'},false)
assert.equal(qualityFor(manual,'contacts'),'low')
manual.quality='medium'
assert.equal(qualityFor(manual,'reflections'),'medium')
assert.equal(qualityFor(manual,'crowds'),'high')
settings.hour=23.5
advance(settings,90)
assert.equal(settings.hour,.5)
const {night,rain,wet,cloud}=settings.environment
assert.equal(night.value,1)
Object.assign(settings,{hour:12,cycle:false,weather:'rain'})
advance(settings,1)
assert.equal(settings.hour,12)
assert.equal(night.value,0)
assert(0<wet.value&&wet.value<rain.value&&rain.value<1,'Roads wet gradually')
settings.weather='cloudy'
advance(settings,2)
assert(wet.value>rain.value&&cloud.value>0,'Rain stops before roads dry')

const arms=[[1,0],[-1,0],[0,1]].map(([dx,dz])=>({x:0,z:0,dx,dz,width:10,length:30}))
const layout=junctions(arms,()=>false)
assert.equal(layout.cuts.length,3)
assert(layout.crossings.length>0)
assert.equal(junctions(arms,()=>true).crossings.length,0,'No crossing into an obstacle')

const buildings=[40,2040].map(x=>[2,[x,40,x+8,40,x+8,50,x,50]])
const city=indexCity({bounds:[0,0,2200,200],buildings,roads:[],water:[],islands:[],parks:[]})
city.temples={sites:[],hosts:new Set()}
for(const quality of ['low','medium','high']){
  const options=settingsFor({quality},false)
  assert.equal(options.profile,profiles[quality])
  const scene=new Group(),blocks=cityBlocks(scene,city,{},()=>0,options)
  blocks.place(50,50)
  const first=scene.children[0]
  let releases=0
  first.children.find(m=>!m.isInstancedMesh).geometry.addEventListener('dispose',()=>releases++)
  blocks.place(106,50)
  blocks.stream()
  assert.equal(scene.children[0],first,'Retain the same building block across a district boundary')
  assert.equal(releases,0)
  blocks.place(2050,50)
  blocks.stream()
  assert.equal(releases,1)
  assert.equal(first.parent,null)
  assert.equal(scene.children.length,1,'Only the destination is in range')
}
