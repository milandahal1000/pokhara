import * as T from './vendor/three.module.min.js'

const white=0xfaf7ec, gold=0xe4a53f, bronze=0x916022, wood=0x582e22
const sphere=new T.SphereGeometry(1,32,16)
const cylinder=new T.CylinderGeometry(1,1,1,64)
const eaves=new T.CylinderGeometry(.32*Math.SQRT1_2,Math.SQRT1_2,1,4).rotateY(Math.PI/4)
const cone=new T.ConeGeometry(1,1,20)

export function landmark({box,add,round},name,x,y,z,p){
  function side(angle){
    const s=Math.sin(angle),c=Math.cos(angle)
    return (color,u,h,v,w,b,d)=>box(color,x+u*c+v*s,y+h,z-u*s+v*c,w,b,d,angle)
  }
  if(name==='World Peace Pagoda'){
    const r=Math.min(...p.filter((_,i)=>i%2===0).map((a,i)=>Math.hypot(a-x,p[i*2+1]-z)))
    function ring(color,radius,h,height){
      add(cylinder,color,x,y+h,z,radius,height,radius)
    }
    // Extend the base downslope under the level terraces.
    ring(white,r,-1.5,10)
    ring(white,r*.82,4.6,2.2)
    ring(white,7.9,9.85,8.3)
    for(const [radius,h] of [[r,3.5],[r*.82,5.7],[7.95,12.3],[8.05,14]]){
      ring(0xc6bdaf,radius+.06,h-.17,.14)
      ring(white,radius+.14,h,.22)
    }
    add(sphere,white,x,y+13,z,8.04,7.9,8.04)
    box(white,x,y+21.7,z,5.4,3,5.4,Math.PI/4)
    box(gold,x,y+23.3,z,5.9,.26,5.9,Math.PI/4)
    for(let i=0;i<4;i++){
      const angle=(i+.5)*Math.PI/2,b=side(angle)
      b(bronze,0,8.5,7.85,3.96,5.6,.4)
      b(0x382728,0,8.5,8.08,3.3,5.3,.12)
      for(const s of [-1,1])b(gold,1.78*s,8.48,8.12,.19,5.62,.22)
      const sx=x+8.2*Math.sin(angle),sz=z+8.2*Math.cos(angle)
      for(const [h,w,height] of [[11.13,2.03,1.28],[6.84,1.46,.47],[8,1,1.28],[9.55,.5,.65],[10.24,.23,.21]]){
        add(sphere,gold,sx,y+h,sz,w,height,.51,angle)
      }
      for(let k=0;k<11;k++){
        const h=3.65+k*.2,depth=r-.28-k*.26
        b(0xd9d1c4,0,h,depth,4.4,.26,.3)
        for(const s of [-1,1])b(white,s*2.28,h+.44,depth,.27,1.12,.29)
      }
      for(let k=0;k<15;k++){
        const rail=side(angle+.2+k*.083)
        rail(white,0,6.16,r*.805,.16,.96,.16)
        rail(white,0,6.69,r*.805,1.14,.16,.2)
      }
    }
    add(cone,bronze,x,y+28.47,z,2.15,10.2,2.15)
    for(let i=0;i<10;i++)ring(gold,2.28-i*.20,23.7+i,.31)
    add(sphere,gold,x,y+33.7,z,.48,.49,.48)
    round(bronze,x,y+34.4,z,.09,1.2,.09)
    return true
  }
  if(name!=='Taal Barahi Mandir')return false
  const w=Math.hypot(p[4]-p[2],p[5]-p[3]),d=Math.hypot(p[2]-p[0],p[3]-p[1])
  const yaw=Math.atan2(p[3]-p[5],p[4]-p[2])
  box(0x918574,x,y+.13,z,w,.4,d,yaw)
  box(wood,x,y+1.46,z,w*.64,2.3,d*.64,yaw)
  box(wood,x,y+4.58,z,1.61,1.7,1.58,yaw)
  for(let i=0;i<4;i++){
    const b=side(yaw+i*Math.PI/2)
    const a=i%2?d:w,c=i%2?w:d
    b(0x271c17,0,1.33,c*.32,1.26,1.99,.08)
    for(const s of [-1,1]){
      b(gold,s*.66,1.34,c*.32,.08,2,.12)
      b(wood,s*(a*.5-.22),1.49,c*.5-.22,.22,2.4,.22)
      b(0xa43421,s*(a*.5-.22),2.39,c*.5-.22,.4,.31,.4)
    }
    for(const [size,h] of [[1.31,2.66],[.81,5.28]]){
      const depth=c*size*.5
      b(0x9e3221,0,h-.18,depth,a*size,.27,.14)
      b(wood,0,h,depth,a*size,.13,.17)
      for(let k=-9;k<=9;k++)b(gold,k*a*size/20,h-.18,depth+.078,.048,.18,.04)
    }
  }
  for(const [size,h] of [[1.31,2.66],[.81,5.28]]){
    box(wood,x,y+h-.035,z,w*size,.13,d*size,yaw)
    add(eaves,0xb39267,x,y+h+.63,z,w*size,1.26,d*size,yaw)
    box(gold,x,y+h+1.27,z,w*size*.34,.09,d*size*.34,yaw)
  }
  add(cone,gold,x,y+7.27,z,.55,1.48,.55)
  for(let i=0;i<4;i++)round(gold,x,y+6.7+i*.32,z,.56-i*.11,.085,.56-i*.11)
  add(sphere,gold,x,y+8,z,.16,.22,.16)
  return true
}
