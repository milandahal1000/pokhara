export const waterLevel = -.43
export const start = {x:-256.25, z:-855, yaw:Math.atan2(30,112.9)}
export const names = ['Lakeside', 'Hallan Chowk', 'Prithvi Chowk', 'Bagar', 'Basundhara Park']

// The same spatial index serves local geometry, collision tests and travel.
export function indexCity(data) {
  const cells = new Map()
  const key = (i,j) => i*1000+j
  for (const type of ['roads','buildings','water','islands','parks']) {
    for (const item of data[type]) {
      const points = type === 'roads' ? item[2] : type === 'buildings' ? item[1] : item
      let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity
      for (let i=0;i<points.length;i+=2) {
        left=Math.min(left,points[i])
        right=Math.max(right,points[i])
        top=Math.min(top,points[i+1])
        bottom=Math.max(bottom,points[i+1])
      }
      const feature={type,item,left,right,top,bottom}
      const pad=type==='roads'?6:2
      for(let i=Math.floor((left-pad)/100);i<=(right+pad)/100;i++) for(let j=Math.floor((top-pad)/100);j<=(bottom+pad)/100;j++){
        if (!cells.has(key(i,j))) cells.set(key(i,j),[])
        cells.get(key(i,j)).push(feature)
      }
    }
  }
  function nearby(x,z,r) {
    const features=new Set()
    for(let i=Math.floor((x-r)/100);i<=(x+r)/100;i++)
      for(let j=Math.floor((z-r)/100);j<=(z+r)/100;j++){
        for(const f of cells.get(key(i,j))||[]) {
          if(f.left<=x+r && f.right>=x-r && f.top<=z+r && f.bottom>=z-r) features.add(f)
        }
      }
    const result={roads:[],buildings:[],water:[],islands:[],parks:[]}
    for(const f of features) result[f.type].push(f.item)
    return result
  }
  const [west,north,east,south]=data.bounds
  // Only edges crossing this north-south band can affect the point-in-city test.
  const boundary=data.boundary, bands=new Map()
  if(boundary)for(let i=0,j=boundary.length-2;i<boundary.length;j=i,i+=2){
    const a=boundary[i+1],b=boundary[j+1]
    for(let row=Math.floor(Math.min(a,b)/100);row<=Math.max(a,b)/100;row++){
      if(!bands.has(row))bands.set(row,[])
      bands.get(row).push([boundary[i],a,boundary[j],b])
    }
  }
  function inCity(x,z) {
    if(x<west||x>east||z<north||z>south)return false
    if(!boundary)return true
    let hit=false
    for(const [a,b,c,d] of bands.get(Math.floor(z/100))||[]){
      if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)hit=!hit
    }
    return hit
  }
  function blocked(x,z,r=.23, camera=false,normal) {
    if (!inCity(x,z)) {
      if(normal&&boundary)edgeNormal(x,z,boundary,normal)
      return true
    }
    const local=cells.get(key(Math.floor(x/100),Math.floor(z/100))) || []
    for(const f of local) {
      if(f.type==='roads' && f.item[0]==='river' && !camera && onPath(x,z,f.item[2],6) &&
        !local.some(s=>s.type==='roads'&&s.item[0]!=='river'&&onPath(x,z,s.item[2],2))){
        if(normal)edgeNormal(x,z,f.item[2],normal,false)
        return true
      }
      if(f.left>x+r||f.right<x-r||f.top>z+r||f.bottom<z-r) continue
      if(f.type==='buildings' && inside(x,z,f.item[1],r)){
        if(normal)edgeNormal(x,z,f.item[1],normal)
        return true
      }
      if (!camera && f.type==='water' && inside(x,z,f.item,0) &&
          !data.islands.some(p=>inside(x,z,p,0)) && !local.some(s=>s.type==='roads'&&s.item[0]!=='river'&&onPath(x,z,s.item[2],1.8))){
        if(normal)edgeNormal(x,z,f.item,normal)
        return true
      }
    }
    return false
  }
  function nearest(x,z,r,valid) {
    let best=null
    for(const [type,,p] of nearby(x,z,r).roads){
      if(type==='river') continue
      for(let i=2;i<p.length;i+=2){
        const dx=p[i]-p[i-2],dz=p[i+1]-p[i-1]
        const t=Math.max(0,Math.min(1,((x-p[i-2])*dx+(z-p[i-1])*dz)/(dx*dx+dz*dz||1)))
        const a=p[i-2]+dx*t,b=p[i-1]+dz*t,d=Math.hypot(x-a,z-b)
        if(d<r && !blocked(a,b) && (!valid||valid(a,b))){
          r=d
          best={x:a,z:b,yaw:Math.atan2(dx,-dz)}
        }
      }
    }
    return best
  }
  function buildingAt(x,z) {
    return nearby(x,z,0).buildings.find(([,p])=>inside(x,z,p))
  }
  function arrival(x,z,valid) {
    const spot=nearest(x,z,65,valid)
    if(spot)return spot
    // Islands and remote viewpoints may have no mapped roads.
    for(let radius=0;radius<=50;radius+=2){
      const count=Math.max(1,Math.ceil(radius*2))
      for(let i=0;i<count;i++){
        const yaw=i*2*Math.PI/count
        const a=x-radius*Math.sin(yaw),b=z+radius*Math.cos(yaw)
        if(!blocked(a,b,.45)&&(!valid||valid(a,b)))return {x:a,z:b,yaw}
      }
    }
    return nearest(x,z,2000,valid)
  }
  // Some addresses are mapped as points inside an otherwise unlabelled outline.
  function buildingInfo(building) {
    const [,polygon,meta={}]=building
    const points=data.places.filter(([,x,z,type])=>
      type!=='street' && type!=='locality' && inside(x,z,polygon))
    const addresses=points.filter(p=>p[3]==='address')
    const tenants=points.filter(p=>p[3]!=='address')
    const address=meta.address || (addresses.length===1?addresses[0][0]:'')
    const label=meta.name || address || (tenants.length===1?tenants[0][0]:'Building')
    return {label,address,tenants}
  }
  return {data,nearby,blocked,nearest,inCity,buildingAt,buildingInfo,arrival}
}

// Only a moving body that actually touches a wall needs the contact direction.
function edgeNormal(x,z,p,normal,closed=true){
  let nearest=Infinity
  for(let i=closed?0:2,j=closed?p.length-2:0;i<p.length;j=i,i+=2){
    const dx=p[i]-p[j],dz=p[i+1]-p[j+1]
    const u=x-p[j],v=z-p[j+1],length=dx*dx+dz*dz
    if(!length)continue
    const t=Math.max(0,Math.min(1,(u*dx+v*dz)/length))
    const a=u-t*dx,b=v-t*dz,d=a*a+b*b
    if(d>=nearest)continue
    nearest=d
    const scale=1/Math.sqrt(d||length)
    normal.x=(d?a:-dz)*scale
    normal.z=(d?b:dx)*scale
  }
}

function nearLine(x,z,a,b,c,d,r) {
  const dx=c-a,dz=d-b
  const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1)))
  return (x-a-dx*t)**2+(z-b-dz*t)**2 < r*r
}
export function onPath(x,z,p,r) {
  for(let i=2;i<p.length;i+=2) if(nearLine(x,z,p[i-2],p[i-1],p[i],p[i+1],r)) return true
  return false
}
export function inside(x,z,p,r=0) {
  let hit=false
  for(let i=0,j=p.length-2;i<p.length;j=i,i+=2) {
    if(r && nearLine(x,z,p[i],p[i+1],p[j],p[j+1],r)) return true
    if((p[i+1]>z)!==(p[j+1]>z) && x<(p[j]-p[i])*(z-p[i+1])/(p[j+1]-p[i+1])+p[i]) hit=!hit
  }
  return hit
}
