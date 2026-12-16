import {inside,start} from '../world/city.js'
import {dockStop} from '../world/landmarks/dock.js'
import {approach} from '../interface/map/places.js'

const key='pokhara.money'
const id=place=>place[5]??place[0]

function streetCoins(city,add,around){
  const counts=new Map()
  function drop(name,x,z){
    const n=(counts.get(name)||0)+1
    counts.set(name,n)
    // Keep claims tied to the spot even if its displayed street name changes.
    add([name+' · '+n,x,z,'money',25,'road:'+Math.round(x)+','+Math.round(z)])
  }
  for(const d of [18,28,38,48,58,-10,-20,-30,-40,-50]){
    drop('Lakeside promenade',start.x+d*Math.sin(start.yaw),start.z-d*Math.cos(start.yaw))
  }
  const areas=city.data.places.filter(p=>p[3]==='locality')
  for(const [type,name,path] of city.data.roads){
    if(type==='river'||type==='runway')continue
    const spacing=type==='footway'||type==='pedestrian'?32:type==='track'||type==='path'?100:55
    let next=spacing/2,label=name
    for(let i=2;i<path.length;i+=2){
      const a=path[i-2],b=path[i-1],dx=path[i]-a,dz=path[i+1]-b
      const length=Math.hypot(dx,dz)
      for(;next<length;next+=spacing){
        const x=a+dx*next/length,z=b+dz*next/length
        if(city.blocked(x,z,.75)||around(x,z,16).length)continue
        if(city.nearby(x,z,0).water.some(p=>inside(x,z,p)))continue
        if(!label){
          const dist=p=>(p[1]-x)**2+(p[2]-z)**2
          label=areas.reduce((best,p)=>!best||dist(p)<dist(best)?p:best,null)?.[0]||'Pokhara'
        }
        drop(label,x,z)
      }
      next-=length
    }
  }
}

export function createWallet(city,storage){
  const places=[
    ['Lakeside',start.x+8*Math.sin(start.yaw)+.85,start.z-8*Math.cos(start.yaw),'money',50],
    [...dockStop.slice(0,3),'money',100]
  ]
  for(const point of city.data.pois){
    if(point[0]==='Phewa Lake')continue
    const spot=approach(city,point)
    if(!spot)continue
    const {x,z}=spot
    const amount=Math.hypot(x-start.x,z-start.z)>3000?200:100
    places.push([point[0],x,z,'money',amount])
  }
  const claimed=new Set()
  // Rendering, the minimap and collection only need coins from nearby 100 m blocks.
  const cells=new Map(),cell=n=>Math.floor(n/100)
  function index(place){
    const block=cell(place[1])*1000+cell(place[2])
    if(!cells.has(block))cells.set(block,[])
    cells.get(block).push(place)
  }
  function around(x,z,r){
    const found=[]
    for(let i=cell(x-r);i<=cell(x+r);i++)for(let j=cell(z-r);j<=cell(z+r);j++){
      const block=cells.get(i*1000+j)
      if(!block)continue
      for(const p of block)if(Math.abs(x-p[1])<=r&&Math.abs(z-p[2])<=r&&!claimed.has(id(p)))found.push(p)
    }
    return found
  }
  places.forEach(index)
  streetCoins(city,place=>{places.push(place);index(place)},around)
  // Old saves are just a list of pickup IDs. Never trust a saved cash balance.
  const rewards=new Map(places.map(p=>[id(p),p[4]]))
  let earned=0,spent=0
  function load(){
    const before=claimed.size
    try{
      storage??=localStorage
      const saved=JSON.parse(storage.getItem(key))
      const ids=Array.isArray(saved)?saved:saved?.claimed
      if(!Array.isArray(ids))return
      for(const name of ids)if(rewards.has(name)&&!claimed.has(name)){
        claimed.add(name)
        earned+=rewards.get(name)
      }
      if(Number.isSafeInteger(saved.spent))spent=Math.max(spent,Math.min(earned,saved.spent))
    }catch{}
    if(claimed.size===before)return
    let left=0
    for(const p of places)if(!claimed.has(id(p)))places[left++]=p
    places.length=left
  }
  load()
  function save(){
    const ids=[...claimed]
    try{storage.setItem(key,JSON.stringify(spent?{claimed:ids,spent}:ids))}catch{}
  }
  function spend(price){
    if(!Number.isSafeInteger(price)||price<=0)return false
    load()
    if(price>earned-spent)return false
    spent+=price
    save()
    return true
  }
  function collect(player,speed){
    // Fast travel can land on a coin without any movement through the world.
    if(!(speed>0))return
    const place=nearby(player)
    if(!place)return
    load()
    const at=places.indexOf(place)
    if(at<0)return false
    places.splice(at,1)
    claimed.add(id(place))
    earned+=place[4]
    save()
    return place
  }
  function nearby({x,z,boating}){
    if(!boating)return around(x,z,2.2).find(([,a,b])=>(x-a)**2+(z-b)**2<2.2**2)
  }
  return {places,collect,spend,nearby,around,get balance(){return earned-spent}}
}
