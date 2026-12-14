// Share the same curb gaps and crossing positions between paint and walkers.
export function junctions(segments,blocked){
  const nodes=new Map(),crossings=[],cuts=[]
  function arm(s,sign){
    const offset=sign===1?0:s.length
    const x=s.x+offset*s.dx,z=s.z+offset*s.dz
    const key=Math.round(x*10)+','+Math.round(z*10)
    if(!nodes.has(key))nodes.set(key,{x,z,arms:[]})
    nodes.get(key).arms.push({s,dx:s.dx*sign,dz:s.dz*sign})
  }
  for(const s of segments){
    arm(s,1)
    arm(s,-1)
  }
  for(const {x,z,arms} of nodes.values()){
    if(arms.length<3)continue
    const radius=Math.max(...arms.map(a=>a.s.width))/2+1
    for(const {s,dx,dz} of arms){
      const {width,length}=s
      const cut=Math.min(radius,length)
      cuts.push({x,z,dx,dz,cut})
      if(width<8||length<radius+8)continue
      const a=x+(radius+3)*dx,b=z+(radius+3)*dz
      if(crossings.some(p=>Math.hypot(a-p.x,b-p.z)<19))continue
      if(segments.some(t=>{
        if(t===s)return false
        const u=Math.max(0,Math.min(t.length,(a-t.x)*t.dx+(b-t.z)*t.dz))
        return Math.hypot(a-t.x-u*t.dx,b-t.z-u*t.dz)<t.width/2+1.6
      }))continue
      const end=width/2+1.2
      if(blocked(a-end*dz,b+end*dx,.45)||blocked(a+end*dz,b-end*dx,.45))continue
      crossings.push({x:a,z:b,dx:-dz,dz:dx,width})
    }
  }
  return {cuts,crossings}
}

export function paintCrossings(ctx,{cuts,crossings}){
  ctx.save()
  ctx.strokeStyle='#0f0'
  ctx.lineWidth=.68
  for(const {x,z,dx,dz,cut} of cuts){
    ctx.beginPath()
    ctx.moveTo(x,z)
    ctx.lineTo(x+dx*cut,z+dz*cut)
    ctx.stroke()
  }
  for(const {x,z,dx,dz,width} of crossings){
    ctx.save()
    ctx.translate(x,z)
    ctx.rotate(Math.atan2(dz,dx))
    ctx.fillStyle='#0f0'
    ctx.fillRect(-.5,-2,1,4)
    ctx.fillStyle='#ff0'
    const half=Math.floor(width*.5)-1
    for(let i=-half;i<=half;i++)ctx.fillRect(i-.28,-1.52,.56,3.04)
    ctx.restore()
  }
  ctx.restore()
}
