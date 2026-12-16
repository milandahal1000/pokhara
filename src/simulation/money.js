import {start} from '../world/city.js'
import {dockStop} from '../world/landmarks/dock.js'
import {approach} from '../interface/map/places.js'

const key='pokhara.money'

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
  // Keep only known location IDs in the save. Derive the balance from their rewards.
  const rewards=new Map(places.map(p=>[p[0],p[4]]))
  const claimed=new Set()
  function load(){
    try{
      storage??=localStorage
      const ids=JSON.parse(storage.getItem(key))
      if(Array.isArray(ids))for(const id of ids)if(rewards.has(id))claimed.add(id)
    }catch{}
    for(let i=places.length-1;i>=0;i--)if(claimed.has(places[i][0]))places.splice(i,1)
  }
  load()
  function collect(place){
    load()
    const index=places.indexOf(place)
    if(index<0)return false
    places.splice(index,1)
    claimed.add(place[0])
    try{storage.setItem(key,JSON.stringify([...claimed]))}catch{}
    return true
  }
  function nearby({x,z,boating}){
    if(!boating)return places.find(([,a,b])=>(x-a)**2+(z-b)**2<1.4**2)
  }
  return {places,collect,nearby,get balance(){
    let amount=0
    for(const name of claimed)amount+=rewards.get(name)
    return amount
  }}
}
