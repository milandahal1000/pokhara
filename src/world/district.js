import * as T from '../../vendor/three.module.min.js'
import {start,inside,onPath} from './city.js'
import {onDock,onPaving} from './landmarks/dock.js'
import {lakeBank} from './landmarks/lakeside.js'
import {addLandmarkDetails} from './landmarks/details.js'
import {addStreets,pathWidth} from './roads/street.js'
import {createFoliage} from './vegetation/foliage.js'
import {makeGround} from './terrain/landscape.js'
import {valley} from './terrain/valley.js'
import {cityBlocks,release} from './blocks.js'
import {streetLights} from '../rendering/lighting/lamps.js'

function touches(x,z,a,b,r,normal){
  const dx=x-a,dz=z-b,d=dx*dx+dz*dz
  if(d>=(r+.30)**2)return false
  if(normal){
    const length=Math.sqrt(d)||1
    normal.x=dx/length
    normal.z=dz/length
  }
  return true
}

// Long props need a continuous face for sliding. Test the nearest point on the footprint.
export function hitsProp(x,z,[a,b,r,halfLength,dx,dz],normal){
  if(!halfLength)return touches(x,z,a,b,r,normal)
  const u=x-a,v=z-b
  if(Math.max(Math.abs(u),Math.abs(v))>halfLength+r+.30)return false
  const along=T.MathUtils.clamp(u*dx+v*dz,-halfLength,halfLength)
  const across=T.MathUtils.clamp(v*dx-u*dz,-r,r)
  return touches(x,z,a+dx*along-dz*across,b+dz*along+dx*across,0,normal)
}

// Test last frame's world positions so the rotated Lakeside group shares street coordinates.
function walkerAt(group,x,z,normal){
  for(const person of group.children){
    if(!person.visible||person.name!=='Walker')continue
    const m=person.matrixWorld.elements
    if(touches(x,z,m[12],m[14],.30,normal))return true
  }
  return false
}

export function districts({city,scene,player,sky,shore,textures,market,traffic,elevation,settings}){
  const {data}=city
  const lights=streetLights(settings)
  const ground=makeGround(scene,textures,city.falls.terrain,settings)
  const hills=valley(scene,city,elevation,sky.uniforms)
  const blocks=cityBlocks(scene,city,textures,elevation,settings)
  const lakeEdges=[data.water[0],data.islands[0],data.water.find(p=>inside(13227.4,3586.5,p))].filter(Boolean)
  let district,obstacles=[],trunks=[]
  function nearProp(x,z,normal){
    return obstacles.some(prop=>hitsProp(x,z,prop,normal))
  }
  function rebuild(reset=false){
    const {x,z}=player
    if(district)release(district)
    district=new T.Group()
    district.userData.center={x,z}
    const local=city.nearby(x,z,235)
    const a=Math.round(x/8)*8,b=Math.round(z/8)*8
    const falls=city.falls.sites.filter(s=>Math.hypot(x-s.x,z-s.z)<180)
    hills(a,b)
    sky.place(a,b,city.falls.terrain,local)
    shore.group.visible=Math.hypot(x-start.x,z-start.z)<300
    obstacles=shore.group.visible?[...shore.obstacles]:[]
    for(const {x:a,z:b,p,r} of city.temples.sites)if(!p&&Math.hypot(x-a,z-b)<245)obstacles.push([a,b,r])
    addLandmarkDetails(district,city,elevation,obstacles,settings)
    const trees=[]
    district.userData.paths=addStreets(local.roads,district,trees,city.blocked,obstacles,elevation)
    const bushes=[],grass=[]
    city.falls.place(district,obstacles,trees,bushes,grass)
    ground(local,a,b,falls.find(s=>s.gorge),district.userData.junctions)
    lights(district,elevation)
    district.userData.storefronts=blocks.place(x,z,reset)
    district.userData.paths.storefronts=district.userData.storefronts
    for(let i=Math.floor((x-132)/18);i<(x+132)/18;i++){
      for(let j=Math.floor((z-132)/18);j<(z+132)/18;j++){
        const seed=i*123+j*13
        const a=i*18+6*Math.sin(seed),b=j*18+6*Math.cos(seed*37)
        const park=local.parks.some(p=>inside(a,b,p))
        if (!park && Math.sin(seed*2)<.69)continue
        if(Math.hypot(a-start.x,b-start.z)<62||city.blocked(a,b,1.7)||nearProp(a,b))continue
        if(local.roads.some(([type,name,p])=>onPath(a,b,p,pathWidth(type,name)*.5+2.4)))continue
        // Keep random foliage out of each waterfall's viewing area.
        if(falls.some(s=>Math.hypot(a-s.x,b-s.z)<27))continue
        const y=elevation(a,b)
        trees.push([a,y,b,6.7+Math.sin(seed*7)*2.2])
        obstacles.push([a,b,.29])
        if (park) {
          bushes.push([a+1,y,b,.84])
          for(let k=0;k<settings.profile.grass/8;k++)grass.push([a+1.2*Math.cos(k),y,b+1.2*Math.sin(k),.36])
        }
      }
    }
    for(const bank of lakeEdges){
      if(local.water.includes(bank)||local.islands.includes(bank))lakeBank(district,bank,grass,bushes,elevation)
    }
    for(const [a,b,h] of [
      [-663,282,11],[-663,272,9],[-658,284,8],[-649,270,10],[-645,264,8],[-644,290,7],[-635,295,7],
      [-642,279,8],[-620,275,11],[-616,296,10],
      [-1494,964,9],[-1503,966,7],[-1464,985,8],[-1458,977,10],[-1485,958,9],[-1451,981,6]
    ]){
      if(Math.hypot(x-a,z-b)>130||city.blocked(a,b,1)||nearProp(a,b))continue
      const y=elevation(a,b)
      trees.push([a,y,b,h])
      obstacles.push([a,b,.45])
      for(let i=0;i<6;i++){
        const u=a+.74*Math.sin(i),v=b+.74*Math.cos(i)
        bushes.push([u,elevation(u,v),v,.63+Math.sin(a+i)*.2])
      }
    }
    district.add(createFoliage(trees,bushes,grass,elevation,settings.quality))
    // Include the longest camera arm beyond the 55 m district refresh distance.
    trunks=trees.concat(shore.trunks).filter(([a,,b])=>(x-a)**2+(z-b)**2<72**2)
    market.place(district,local,obstacles)
    traffic.place(local.roads,player,obstacles)
    scene.add(district)
  }
  function blocked(x,z,normal){
    if(nearProp(x,z,normal))return true
    if(onDock(x,z))return false
    if(!city.blocked(x,z,.30,onPaving(x,z),normal))return false
    if(normal)onDock(x,z,normal)
    return true
  }
  const open=(x,z,normal)=>!blocked(x,z,normal)&&!traffic.blocked(x,z,.35,normal)
  const passable=(x,z,normal)=>open(x,z,normal)&&!walkerAt(scene,x,z,normal)&&
    !(shore.group.visible&&walkerAt(shore.group,x,z,normal))
  function occludes(x,y,z){
    const {sign}=shore
    if(shore.group.visible&&Math.abs(y-sign.y)<.85&&(x-sign.x)**2+(z-sign.z)**2<1.55**2)return true
    return city.blocked(x,z,.20,true)||market.occludes(x,y,z)||traffic.blocked(x,z,.16)||
      trunks.some(([a,base,b,h])=>y>=base&&y<base+h*.85&&(a-x)**2+(b-z)**2<(.2+h*.035)**2)
  }
  function update(time){
    const center=district.userData.center
    if(Math.hypot(player.x-center.x,player.z-center.z)>55)rebuild()
    blocks.stream()
    district.userData.animateLandmarks?.(time)
    return district.userData.paths
  }
  return {rebuild,update,open,passable,blocked,occludes}
}
