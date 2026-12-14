import * as T from '../../vendor/three.module.min.js'
import {addBuildings,buildingHeight} from './buildings/buildings.js'

const block=(x,z)=>Math.floor(x/100)+','+Math.floor(z/100)

export function release(group){
  group.removeFromParent()
  group.userData.dispose?.()
  group.traverse(obj=>{
    if(obj.isInstancedMesh)obj.dispose()
    else if(obj.geometry)obj.geometry.dispose()
  })
}

// Keep the real outline and height even when balconies and windows are too small to see.
function distant(group,buildings,elevation,hosts,material){
  const points=[],colors=[],uv=[],tint=new T.Color()
  function vertex(x,y,z,k){
    points.push(x,y,z)
    colors.push(tint.r*k,tint.g*k,tint.b*k)
  }
  for(const {building,x,z} of buildings){
    if(hosts.has(building))continue
    const [,p,meta]=building
    const y=elevation(x,z),h=y+buildingHeight(building,x,z,y)
    tint.set(meta?.color||[0xaf9580,0xb4a395,0x989794,0xc0ac93][Math.abs(Math.floor(x-z))%4])
    const u=Math.round(x)%2 ? .01 : .51,v=Math.round(z)%2 ? .01 : .51
    for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
      const a=p[i],b=p[i+1],c=p[j],d=p[j+1]
      const base=Math.min(y,elevation(a,b),elevation(c,d))-1
      vertex(a,h,b,1.55);vertex(c,h,d,1.55);vertex(a,base,b,.95)
      vertex(a,base,b,.95);vertex(c,h,d,1.55);vertex(c,base,d,.95)
      uv.push(u,v+.48,u+.48,v+.48,u,v,u,v,u+.48,v+.48,u+.48,v)
      vertex(a,h,b,.82);vertex(c,h,d,.82);vertex(x,h,z,.82)
      uv.push(u,v+.48,u,v+.48,u,v+.48)
    }
  }
  if(!points.length)return
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.computeVertexNormals()
  group.add(new T.Mesh(geo,material))
}

export function cityBlocks(scene,city,textures,elevation,settings){
  const active=new Map(),queue=[]
  const skyline=new T.MeshLambertMaterial({map:textures.homes||null,vertexColors:true,side:T.DoubleSide})
  // Keep the distant facades visible against the darker hills behind them.
  skyline.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <fog_vertex>',`
      #include <fog_vertex>
      #ifdef USE_FOG
        vFogDepth*=.64;
      #endif
    `)
  }
  function build({key,x,z,level}){
    const local=city.nearby(x,z,100)
    const buildings=[]
    for(const building of local.buildings){
      const p=building[1]
      let a=0,b=0
      for(let i=0;i<p.length;i+=2){a+=p[i];b+=p[i+1]}
      a*=2/p.length;b*=2/p.length
      if(block(a,b)===key)buildings.push({building,x:a,z:b})
    }
    const {sites,hosts}=city.temples
    const temples={sites:sites.filter(s=>block(s.x,s.z)===key),hosts}
    const group=new T.Group()
    group.userData.center={x,z}
    group.userData.level=level
    group.userData.quality=settings.quality
    group.name='Block '+key
    if(level===0)distant(group,buildings,elevation,hosts,skyline)
    if(level||temples.sites.length){
      addBuildings(level?buildings.map(b=>b.building):[],group,textures,elevation,local.roads,temples,[],
        {detail:level===2,quality:settings.quality,environment:settings.environment})
    }
    if(settings.quality==='high'&&level===2)group.traverse(obj=>obj.layers.enable(1))
    if(active.has(key))release(active.get(key))
    active.set(key,group)
    if(group.children.length)scene.add(group)
  }
  function place(x,z,reset=false){
    const {detail,range}=settings.profile
    const needed=new Set()
    queue.length=0
    // Each footprint belongs to exactly one tile. Only rebuild when its detail tier changes.
    for(let i=Math.floor((x-range)/100);i<=Math.floor((x+range)/100);i++){
      for(let j=Math.floor((z-range)/100);j<=Math.floor((z+range)/100);j++){
        const a=i*100+50,b=j*100+50,key=block(a,b),d=Math.hypot(x-a,z-b)
        if(d>range+50)continue
        needed.add(key)
        const existing=active.get(key)?.userData
        const level=d<detail+28+(existing?.level===2?25:0)?2:d<detail+105?1:0
        if(reset||existing?.level!==level||existing.quality!==settings.quality)queue.push({key,x:a,z:b,level,d})
      }
    }
    for(const [key,group] of active){
      if(!needed.has(key)){release(group);active.delete(key)}
    }
    queue.sort((a,b)=>b.d-a.d)
    while(queue.length&&queue.at(-1).d<145)build(queue.pop())
    const shops=[]
    for(const group of active.values()){
      for(const front of group.userData.storefronts||[]){
        if(Math.hypot(front.mx-x,front.mz-z)<82)shops.push(front)
      }
    }
    return shops
  }
  function stream(){
    if(!queue.length)return
    const begin=performance.now()
    do{build(queue.pop())}while(queue.length&&performance.now()-begin<3)
  }
  return {place,stream}
}
