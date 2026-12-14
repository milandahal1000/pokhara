import * as T from '../../../vendor/three.module.min.js'

const white=0xfaf7ec, gold=0xe4a53f, bronze=0x916022, wood=0x582e22
const sphere=new T.SphereGeometry(1,32,16)
const cylinder=new T.CylinderGeometry(1,1,1,64)
const eaves=new T.CylinderGeometry(.32*Math.SQRT1_2,Math.SQRT1_2,1,4).rotateY(Math.PI/4)
const cone=new T.ConeGeometry(1,1,20)

export function landmark({box,add,round},name,x,y,z,p){
  function side(angle){
    const s=Math.sin(angle),c=Math.cos(angle)
    return (color,u,h,v,w,b,d,pitch=0,roll=0)=>box(color,x+u*c+v*s,y+h,z-u*s+v*c,w,b,d,angle,pitch,roll)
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
  const roofs=[[1.31,2.66],[.81,5.28]],dark=0x321b14,carving=0x974229
  box(0xb4a690,x,y+.3,z,w+.06,.09,d+.06,yaw)
  for(let i=0;i<4;i++){
    const angle=yaw+i*Math.PI/2,b=side(angle)
    const a=i%2?d:w,c=i%2?w:d,wall=c*.32,upper=i%2?.805:.79
    // Recessed paired doors, embossed panels and a carved timber lintel.
    b(wood,0,2.45,c*.5-.22,a-.24,.26,.22)
    b(dark,0,1.33,wall,1.55,1.99,.095)
    b(carving,0,2.25,wall+.084,1.78,.17,.17)
    b(gold,0,2.18,wall+.15,1.65,.042,.08)
    b(bronze,0,.397,wall+.11,1.51,.094,.22)
    for(const s of [-1,1]){
      b(wood,s*.3,1.3,wall+.043,.58,1.77,.052)
      b(gold,s*.66,1.34,wall+.057,.076,2,.12)
      b(carving,s*.75,1.34,wall+.057,.094,2,.17)
      for(const h of [.73,1.31,1.89]){
        b(dark,s*.305,h,wall+.072,.455,.456,.032)
        b(carving,s*.305,h,wall+.091,.375,.375,.024)
        b(bronze,s*.305,h,wall+.11,.172,.172,.025,0,Math.PI/4)
        b(gold,s*.305,h,wall+.126,.078,.078,.022,0,Math.PI/4)
      }
      b(gold,s*.092,1.26,wall+.13,.065,.094,.092)
      const u=s*(a*.16+.404),width=a*.32-.83
      b(dark,u,1.32,wall+.015,width,.99,.052)
      for(let j=-2;j<=2;j++)b(carving,u+width*j*.17,1.32,wall+.051,.029,.98,.055)
      for(const h of [.81,1.84])b(bronze,u,h,wall+.049,width+.025,.062,.085)
      // Adjacent faces share the corner columns and painted capitals.
      const post=s*(a*.5-.22),front=c*.5-.22
      if(s>0){
        b(wood,post,1.49,front,.22,2.4,.22)
        b(0xaaa08e,post,.49,front,.32,.31,.32)
        b(gold,post,.69,front,.26,.069,.26)
        b(0xa43421,post,2.39,front,.4,.31,.4)
        b(gold,post,2.21,front,.32,.072,.32)
      }
      b(carving,post-s*.21,2.13,front,.115,.67,.138,0,s*.77)
      b(wood,s*.53,4.71,upper+.39,.092,1.12,.093,.83)
    }
    b(dark,0,4.57,upper+.011,1.23,.7,.06)
    for(let k=-4;k<=4;k++)b(carving,k*.125,4.57,upper+.053,.043,.65,.045)
    for(const h of [4.23,4.91])b(bronze,0,h,upper+.058,1.39,.072,.097)
    for(const [size,h] of roofs){
      const depth=c*size*.5,half=a*size*.5
      b(0x9e3221,0,h-.18,depth,a*size,.27,.14)
      b(wood,0,h,depth,a*size,.13,.17)
      b(bronze,0,h-.307,depth,a*size,.04,.17)
      for(let k=-9;k<=9;k++)b(gold,k*half/10,h-.18,depth+.078,.048,.18,.04)
      // Brass ghanta bells beneath the fascia, with a lip and clapper.
      for(const t of [-.78,0,.78]){
        const u=t*half,v=depth-.018
        const px=x+u*Math.cos(angle)+v*Math.sin(angle),pz=z-u*Math.sin(angle)+v*Math.cos(angle)
        b(bronze,u,h-.405,v,.025,.19,.025)
        add(bell,gold,px,y+h-.54,pz,.089,.145,.089)
        round(bronze,px,y+h-.614,pz,.098,.036,.098)
        round(gold,px,y+h-.654,pz,.032,.06,.032)
      }
      // Standing seams terminate at the sloping hip of each roof face.
      const rise=1.26,run=.68*depth,pitch=Math.atan2(rise,run)
      const ribs=Math.floor(half/.23)
      for(let k=1-ribs;k<ribs;k++){
        const u=half*k/ribs,end=Math.min(.978,(1-Math.abs(u)/half)/.68)
        const mid=(end+.04)*.5
        b(0x806040,u,h+rise*mid+.017,depth-run*mid,.039,.041,Math.hypot(run,rise)*(end-.04),pitch)
      }
      for(let k=1;k<6;k++){
        const t=k/6
        b(0x936e46,0,h+rise*t+.008,depth-run*t,a*size*(1-.68*t),.018,.029,pitch)
      }
      const hip=angle+Math.atan2(half,depth),diagonal=Math.hypot(half,depth),span=diagonal*.68
      box(0xd8a658,x+Math.sin(hip)*diagonal*.66,y+h+.662,z+Math.cos(hip)*diagonal*.66,
          .108,.095,Math.hypot(rise,span),hip,Math.atan2(rise,span))
    }
  }
  for(const [size,h] of roofs){
    box(wood,x,y+h-.035,z,w*size,.13,d*size,yaw)
    add(eaves,0xb39267,x,y+h+.63,z,w*size,1.26,d*size,yaw)
    box(gold,x,y+h+1.27,z,w*size*.34,.09,d*size*.34,yaw)
  }
  add(cone,gold,x,y+7.27,z,.55,1.48,.55)
  for(let i=0;i<4;i++)round(gold,x,y+6.7+i*.32,z,.56-i*.11,.085,.56-i*.11)
  add(sphere,gold,x,y+8,z,.16,.22,.16)
  return true
}

// Radius and height vary independently so even a tiny roadside mandir has
// a human-scale doorway. Reuse the district's instanced, weathered material.
const octagon=new T.CylinderGeometry(1,1,1,8).rotateY(Math.PI/8)
const domeProfile=[[1,0],[.97,.32],[.88,.57],[.7,.78],[.39,.93],[.18,1]]
const dome=new T.LatheGeometry(domeProfile.map(([x,y])=>new T.Vector2(x,y)),24)
const bulb=new T.SphereGeometry(1,12,8)
const skirt=new T.CylinderGeometry(.72*Math.SQRT1_2,Math.SQRT1_2,1,4).rotateY(Math.PI/4)
const bell=new T.CylinderGeometry(.4,1,1,10)

export function shrine(parts,site,elevation){
  const {kind,name,x,z,r,p,scale,seed,yaw}=site
  let y=elevation(x,z)
  if(p&&landmark(parts,name,x,y,z,p))return
  const unit=r/3.25
  const red=0x9b281f, ink=0x281d1a, stone=0xb4a28b
  function stack(geometry,color,h,width,height){
    parts.add(geometry,color,x,y+h*scale,z,width*unit,height*scale,width*unit,yaw)
  }
  function slab(color,h,w,b){
    parts.box(color,x,y+h*scale,z,w*unit,b*scale,w*unit,yaw)
  }
  function side(i){
    const angle=yaw+i*Math.PI/2,s=Math.sin(angle),c=Math.cos(angle)
    return (color,u,h,v,w,b,d,geo,pitch=0)=>{
      const args=[color,x+(u*c+v*s)*unit,y+h*scale,z+(v*c-u*s)*unit,w*unit,b*scale,d*unit,angle,pitch]
      if(geo)parts.add(geo,...args)
      else parts.box(...args)
    }
  }
  function finial(h){
    stack(cone,bronze,h+.49,.4,.98)
    for(let i=0;i<4;i++)stack(cylinder,gold,h+.08+i*.23,.43-.08*i,.085)
    stack(bulb,gold,h+1.04,.15,.19)
  }
  const bindhya=kind==='bindhya'
  const base=bindhya?0xbab3a9:0x8c8174
  // Keep the plinth level and extend the retaining wall into hillsides.
  let bottom=y-scale*.7
  for(let i=0;i<4;i++){
    const angle=yaw+(i+.5)*Math.PI/2
    const ground=elevation(x+r*Math.SQRT2*Math.sin(angle),z+r*Math.SQRT2*Math.cos(angle))
    y=Math.max(y,ground-.22*scale)
    bottom=Math.min(bottom,ground-.25)
  }
  const depth=(y-bottom)/scale
  slab(base,(.18-depth)*.5,6.46,depth+.18)
  slab(stone,.25,6,.17)
  slab(base,.42,5.54,.18)
  if(kind==='stupa'){
    for(let i=0;i<4;i++){
      stack(cylinder,white,.67+i*.3,2.72-.14*i,.33)
      stack(cylinder,i===3?gold:stone,.8+i*.3,2.75-.14*i,.075)
    }
    stack(dome,white,1.71,2.25,2.03)
    slab(gold,3.72,1.83,.16)
    slab(white,4.23,1.54,1)
    slab(red,4.77,1.78,.14)
    for(let i=0;i<4;i++){
      const b=side(i)
      for(const s of [-1,1]){
        b(ink,s*.33,4.42,.78,.49,.052,.045)
        b(0x254674,s*.32,4.25,.79,.25,.085,.04,bulb)
        b(ink,s*.32,4.25,.819,.076,.079,.034,bulb)
      }
      b(red,0,4.08,.79,.08,.19,.05)
      // A string of prayer flags runs from the pinnacle to each corner.
      const slope=Math.atan2(5.4*scale,2.86*unit)
      const length=Math.hypot(5.4*scale,2.86*unit)
      b(wood,0,4.17,1.43,.025,length/scale,.025,null,slope-Math.PI/2)
      const flags=[0x1e529a,white,0xbd3323,0x338657,0xecc041]
      for(let k=0;k<15;k++){
        const t=(k+.5)/15
        b(flags[k%5],0,6.7-5.4*t,2.86*t,.031,.33,.16,null,slope*.52)
      }
      b(bronze,0,.83,2.86,.045,1.35,.045)
    }
    stack(cone,bronze,5.99,.77,2.68)
    for(let i=0;i<13;i++)stack(cylinder,gold,4.86+i*.164,.77-i*.05,.082)
    stack(cylinder,gold,7.05,.46,.12)
    stack(bulb,gold,7.38,.21,.32)
    stack(cone,gold,7.74,.11,.37)
    return
  }
  const pagoda=kind==='pagoda',trim=bindhya?0xe7e3d9:gold
  if(bindhya){
    stack(octagon,white,2.05,2.18,3.1)
    stack(octagon,stone,.69,2.24,.33)
    stack(octagon,red,3.45,2.23,.15)
    stack(octagon,white,3.64,2.36,.26)
    stack(dome,white,3.77,2.04,3.37)
    // The trim follows the same lathe profile and the raised plinth below it.
    for(let i=0;i<8;i++){
      const a=yaw+i*Math.PI/4
      for(let j=1;j<domeProfile.length;j++){
        const [r0,h0]=domeProfile[j-1],[r1,h1]=domeProfile[j]
        const radius=(r0+r1)*1.02*unit+.02,height=(3.77+(h0+h1)*1.685)*scale
        const dr=(r1-r0)*2.04*unit,dh=(h1-h0)*3.37*scale
        parts.box(0xdab671,x+radius*Math.sin(a),y+height,z+radius*Math.cos(a),.089,Math.hypot(dr,dh)+.04,.112,a,Math.atan2(dr,dh))
      }
    }
    stack(cylinder,gold,7.11,.51,.24)
    finial(7.23)
  } else {
    slab(pagoda?[0x853e29,0x6b3126,0xa75032][(seed>>2)%3]:0xffe4ba,1.86,3.54,2.7)
    slab(wood,.64,3.77,.26)
  }
  for(let i=0;i<4;i++){
    const b=side(i),v=bindhya?2.03:1.8
    b(wood,0,1.77,v,1.61,2.52,.13)
    b(ink,0,1.72,v+.07,1.12,2.32,.12)
    b(gold,0,2.91,v+.13,1.69,.16,.17)
    b(red,0,3.08,v+.08,1.88,.16,.24)
    if(bindhya){
      b(bronze,0,3.32,2.21,2.8,.11,.95,null,.27)
      b(gold,0,3.19,2.69,2.84,.08,.12)
      b(gold,0,2.67,v+.19,.19,.19,.055,bulb)
    }
    for(const s of [-1,1]){
      b(trim,s*.66,1.7,v+.14,.16,2.37,.16)
      b(gold,s*.41,1.61,v+.16,.065,.085,.045,bulb)
      const post=s*(bindhya?1.09:2.31)
      b(pagoda?wood:white,post,1.86,2.31,.18,2.72,.18)
      b(red,post,2.97,2.31,.38,.27,.38)
      b(gold,post,2.79,2.31,.29,.1,.29)
      b(stone,post,.74,2.31,.32,.43,.32)
      if(pagoda){
        b(wood,s*1.28,2.53,2.35,.13,1.56,.14,null,Math.atan2(unit,scale))
        b(red,s*1.28,2.99,2.86,.23,.17,.28)
      }
      if(bindhya){
        // Paired guardians on stone pedestals at the entrances.
        const u=s*1.14
        b(base,u,.75,2.72,.48,.65,.54)
        b(bronze,u,1.38,2.7,.199,.37,.26,bulb)
        b(gold,u,1.72,2.84,.23,.23,.22,bulb)
        b(bronze,u,1.69,3,.12,.1,.12,bulb)
        for(const a of [-1,1])b(gold,u+a*.112,1.24,2.87,.065,.45,.08)
      }
    }
    b(wood,0,3.15,2.34,bindhya?2.63:5.22,.22,.32)
    b(bronze,.91,2.87,2.4,.04,.45,.04)
    b(gold,.91,2.56,2.4,.13,.23,.13,bell)
    b(bronze,.91,2.42,2.4,.044,.061,.044,bulb)
  }
  if(bindhya)return
  if(!pagoda){
    slab(wood,3.21,5.45,.18)
    stack(eaves,0x983d29,3.59,5.6,.63)
    for(let i=0;i<7;i++){
      const w=2.84-i*.17-i*i*.021
      slab(0xfff1d6,3.97+i*.48,w,.53)
      slab(i%2?stone:red,4.2+i*.48,w+.12,.079)
    }
    finial(7.38)
    return
  }
  const tile=[0x4f5554,0x833927,0x9d5838,0x604234][seed%4]
  slab(wood,4.96,1.89,1.51)
  for(const [h,w] of [[3.26,6.77],[5.65,4.12]]){
    slab(wood,h,w,.18)
    slab(red,h-.15,w-.21,.17)
    stack(skirt,tile,h+.205,w,.31)
    stack(eaves,tile,h+.8,w*.72,.90)
    slab(gold,h+1.22,w*.25,.12)
    for(let i=0;i<4;i++){
      const b=side(i)
      for(let k=-5;k<=5;k++)b(gold,k*w/12,h-.13,w*.5-.08,.057,.16,.061)
      // Raised hip ribs follow the steep upper pitch and the flared skirt.
      for(const [a,c,rise,mid] of [[.115,.36,.9,.8],[.36,.5,.31,.205]]){
        const span=w*(c-a)*Math.SQRT2*unit
        const pitch=Math.atan2(rise*scale,span)
        const length=Math.hypot(rise*scale,span)
        const angle=yaw+(i+.5)*Math.PI/2
        const offset=w*(a+c)*Math.SQRT1_2*unit
        parts.box(0xb17b48,x+Math.sin(angle)*offset,y+(h+mid+.045)*scale,
          z+Math.cos(angle)*offset,.12*unit,.105*scale,length,angle,pitch)
      }
      b(gold,w*.49,h+.14,w*.49,.079,.32,.079)
      b(gold,w*.49,h+.36,w*.49,.089,.095,.089,bulb)
    }
  }
  finial(6.92)
}
