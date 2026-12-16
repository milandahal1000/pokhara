import {dockStop} from '../../world/landmarks/dock.js'
import {start} from '../../world/city.js'

function normalize(text) {
  return text.normalize('NFKC').toLowerCase()
    .replace(/[०-९]/g,digit=>digit.charCodeAt(0)-2406)
    .replace(/['’]/g,'').replace(/[^\p{L}\p{M}\p{N}]+/gu,' ').trim()
    .replace(/\bfewa\b/g,'phewa').replace(/\bchok\b/g,'chowk')
}

export function directory(data) {
  const landmarks=[['Lakeside',start.x,start.z,'locality'],dockStop,...data.pois.map(p=>[...p,'landmark'])]
  const mapped=new Set(data.places.map(p=>normalize(p[0])))
  const places=[...landmarks.filter(p=>!mapped.has(normalize(p[0]))),...data.places]
  const entries=places.map(place=>{
    const [name,,,type,aliases='']=place
    const category=type==='water'&&/falls|jharna/i.test(name)?' water waterfall':type
    return {place,label:normalize(name),aliases:aliases.split('|').map(normalize),words:normalize(name+' '+aliases+' '+category)}
  })
  function search(query,origin){
    const q=normalize(query)
    if(!q)return []
    const parts=q.split(' '),found=[]
    for(const {place,label,aliases,words} of entries){
      if(!parts.every(word=>words.includes(word)))continue
      const [,x,z]=place
      const rank=(label===q||aliases.includes(q))?0:label.startsWith(q)?1:label.includes(q)?2:3
      found.push({place,rank,distance:Math.hypot(origin.x-x,origin.z-z)})
    }
    found.sort((a,b)=>a.rank-b.rank||a.distance-b.distance)
    return found
  }
  return {places,landmarks,search}
}

export function coordinates(x,z){
  return (28.21-z/111000).toFixed(6)+'° N, '+(83.96+x/98200).toFixed(6)+'° E'
}

// Site centres can lie underwater or inside a wall. These approaches face the landmark.
const viewpoints={
  'Sarangkot':[-1098.2,-3972.6,.386,.06],
  'Phewa Lake':[start.x,start.z,-1.14,.055],
  'Begnas Tal':[12989.76,3412.86,2.20,.05],
  'Tal Barahi Temple':[-647.83,284.27,-.785,-.16],
  'Taal Barahi Mandir':[-647.83,284.27,-.785,-.16],
  'World Peace Pagoda':[-1465.17,963.57,-2.356,-.18,8]
}
export function approach(city,place,quick=false) {
  const [name,a,b]=place
  if(name===dockStop[0])return {x:a,z:b,yaw:start.yaw-Math.PI/2,pitch:.32,distance:5.35}
  if(place[3]==='food cart'){
    // Approach from the walking lane, facing across the promenade to the cart.
    const c=Math.cos(start.yaw),s=Math.sin(start.yaw)
    return {x:a-2.45*c-1.45*s,z:b-2.45*s+1.45*c,yaw:start.yaw+.78,pitch:.16,distance:3.75}
  }
  if(a===start.x && b===start.z)return {...start}
  const view=Object.hasOwn(viewpoints,name)&&viewpoints[name]
  if(view && Math.hypot(a-view[0],b-view[1])<1500 && !city.blocked(view[0],view[1])){
    const [x,z,yaw,pitch,distance]=view
    return {x,z,yaw,pitch,distance}
  }
  const visit=city.falls?.visit(place)||city.temples?.arrival(place)
  if(visit)return visit
  const target=city.arrival(a,b)
  if(!target)return null
  if(name==='Prithvi Chowk')target.yaw=Math.atan2(2507.9-target.x,target.z-45.8)
  else if(!quick && Math.hypot(a-target.x,b-target.z)>1.5)target.yaw=Math.atan2(a-target.x,target.z-b)
  return target
}
