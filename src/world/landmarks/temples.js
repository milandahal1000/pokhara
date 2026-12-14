import {inside,onPath} from '../city.js'
import {pathWidth} from '../roads/street.js'

// Some religious sites are mapped as nodes, others as areas or named
// buildings. A name in a shop, street or bus stop is not a shrine.
function isTemple([name,,,type]){
  if(type==='temple')return true
  if(type==='school')return /gumba$/i.test(name)
  return ['other','building','attraction','worship','park'].includes(type) &&
    /\b(temple|mandir|gumba|monastery|stupa|pagoda)\b|मन्दिर|मंदिर|गुम्बा|स्तुप/i.test(name) &&
    !/chowk|dwar|office|hotel|resort|^Ratna Mandir$/i.test(name)
}

// Several points refer to the grounds, entrance or island around one shrine.
const compounds=new Map([
  ['Tal Barahi Temple','Taal Barahi Mandir'],['Taal Barahi Temple Island','Taal Barahi Mandir'],
  ['Bhadrakali mandir','Bhadrakali Temple'],['Bishnupaduka temple area','Bishnupaduka Mahistan Temple']
])

function footprint(p){
  let x=0,z=0,area=0,longest=0,yaw=0
  for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
    const dx=p[i]-p[j],dz=p[i+1]-p[j+1]
    x+=p[i]; z+=p[i+1]
    area+=p[i]*p[j+1]-p[j]*p[i+1]
    if(dx*dx+dz*dz>longest){
      longest=dx*dx+dz*dz
      yaw=Math.atan2(-dz,dx)
    }
  }
  x*=2/p.length
  z*=2/p.length
  // Fit the sanctuary to the narrow dimension of an oblong building.
  let halfDepth=0
  for(let i=0;i<p.length;i+=2){
    halfDepth=Math.max(halfDepth,Math.abs((p[i]-x)*Math.sin(yaw)+(p[i+1]-z)*Math.cos(yaw)))
  }
  const r=Math.max(.94,Math.min(9,halfDepth,Math.sqrt(Math.abs(area)*.5)*.5))
  return {x,z,r,yaw,p}
}

function style(site){
  const {name,x,z,r}=site
  const seed=Math.abs(Math.round(x*317+z*181))
  const kind=name==='Bindhyabasini Temple'?'bindhya':
    /buddh|budda|baudh|gumba|gompa|gumnba|monastery|stupa|गुम्बा|बुद्ध/i.test(name)?'stupa':
    seed%3===0?'spire':'pagoda'
  const scale=Math.min(1.7,Math.max(.56,r/3.25))
  const height=name==='Taal Barahi Mandir'?8.2:name==='World Peace Pagoda'?35:
    (kind==='bindhya'?8.5:kind==='stupa'?7.9:kind==='spire'?8.65:8.15)*scale
  return {...site,kind,scale,height,seed}
}

export function buildingShrine(building){
  return style({...footprint(building[1]),name:building[2]?.name||''})
}

export function templeSites(city){
  const sites=[],hosts=new Set(),pins=new Map()
  const distance=(a,x,z)=>Math.hypot(a.x-x,a.z-z)
  const key=([name,x,z])=>name+'|'+x+'|'+z
  function add(site){
    const model=style(site)
    sites.push(model)
    return model
  }
  function occupy(building,name){
    const base=footprint(building[1])
    const site=sites.find(s=>s.p && distance(s,base.x,base.z)<1)
    hosts.add(building)
    if(site){
      if(!site.name)site.name=name
      return site
    }
    if(name==='World Peace Pagoda'){
      const {x,z,p}=base
      base.r=Math.min(...p.filter((_,i)=>i%2===0).map((a,i)=>Math.hypot(a-x,p[i*2+1]-z)))
    }
    else if(name!=='Taal Barahi Mandir'){
      // Some outlines touch the mapped street. Leave room for its full
      // rendered width, even when the road is wider than its OSM centreline.
      const roads=city.nearby(base.x,base.z,base.r+20).roads
      const min=Math.max(.94,base.r*.65)
      for(const [type,label,p] of roads){
        const edge=pathWidth(type,label)*.5
        while(base.r>min+.2 && onPath(base.x,base.z,p,base.r+edge))base.r-=.2
      }
    }
    return add({...base,name})
  }
  for(const b of city.data.buildings){
    if(b[2]?.type==='temple')occupy(b,b[2].name||'')
  }
  function detached(name,x,z){
    const {roads}=city.nearby(x,z,60)
    const clear=(a,b,r)=>!city.blocked(a,b,r) &&
      !roads.some(([type,label,p])=>onPath(a,b,p,r+(type==='river'?6:pathWidth(type,label)/2))) &&
      !sites.some(s=>distance(s,a,b)<s.r+r)
    // A pin sometimes lies on a path or inside an unrelated building.
    // Prefer a small wayside shrine over moving far from the pin.
    for(let d=0;d<=36;d++){
      for(const r of [3.4,2.25,1.3,.94]){
        for(let i=0;i<=d*4;i++){
          const angle=i*Math.PI*2/(d*4+1)
          const a=x+d*Math.cos(angle),b=z+d*Math.sin(angle)
          if(clear(a,b,r))return add({name,x:a,z:b,r,yaw:angle})
        }
      }
    }
  }
  const labels=city.data.places.filter(isTemple)
  // Process the main names before aliases and entrances.
  labels.sort((a,b)=>Number(compounds.has(a[0]))-Number(compounds.has(b[0])))
  for(const place of labels){
    const [name,x,z]=place
    const primary=compounds.get(name)||name
    let site=sites.find(s=>s.name===primary && distance(s,x,z)<
      (compounds.has(name)||name==='Bindhyabasini Temple'?80:5))
    if(!site){
      const outlines=city.nearby(x,z,0).buildings.filter(([,p,meta={}])=>
        (!meta.name||meta.name===name||meta.type==='temple'||meta.type==='worship') && inside(x,z,p))
      // Bindhyabasini's central shrine and enclosing platform share a centre.
      const host=outlines.sort((a,b)=>footprint(b[1]).r-footprint(a[1]).r)[0]
      if(host){
        site=occupy(host,name)
        for(const b of outlines){
          const c=footprint(b[1])
          if(distance(site,c.x,c.z)<1)hosts.add(b)
        }
      } else site=sites.find(s=>distance(s,x,z)<2) || detached(name,x,z)
    }
    if(site)pins.set(key(place),site)
  }
  for(const place of city.data.pois){
    const [name,x,z]=place
    const site=sites.find(s=>s.name===(compounds.get(name)||name)&&distance(s,x,z)<80)
    if(site)pins.set(key(place),site)
  }
  function find(place){return pins.get(key(place))}
  function arrival(place){
    const site=find(place)
    if(!site)return
    const {x,z,r,yaw,height}=site
    const range=Math.max(r+4,height*1.18)
    for(const dist of [range,range*.8,r+2,range*1.45]){
      for(let i=0;i<24;i++){
        const angle=yaw+i*7*Math.PI/12
        const dx=Math.sin(angle),dz=-Math.cos(angle),a=x-dx*dist,b=z-dz*dist
        if(city.blocked(a,b,.5)||sites.some(s=>!s.p&&distance(s,a,b)<s.r+.6))continue
        let clear=true
        for(let d=dist-1;d>r+1;d--){
          const u=x-dx*d,v=z-dz*d
          if(site.p && inside(u,v,site.p,.12))break
          if(city.blocked(u,v,.1,true)){clear=false;break}
        }
        if(clear)return {x:a,z:b,yaw:angle,pitch:-.16,distance:4.8}
      }
    }
  }
  return {sites,hosts,find,arrival}
}
