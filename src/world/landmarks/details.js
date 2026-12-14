import * as T from '../../../vendor/three.module.min.js'
import {batch} from '../../shared/batch.js'
import {flags} from './flags.js'
import {paragliders} from './lakeside.js'

const {sin,cos,PI}=Math
const leaf=new T.SphereGeometry(1,7,5)
const stone=0xc9beb0,white=0xf9f3df,gold=0xdfa845,dark=0x473732,iron=0x344550
const signs=new Map()

function sign(group,text,x,y,z,w,h,yaw=0){
  if(typeof document==='undefined')return
  if(!signs.has(text)){
    const canvas=document.createElement('canvas')
    canvas.width=768;canvas.height=144
    const pen=canvas.getContext('2d')
    pen.fillStyle='#174e68';pen.fillRect(0,0,768,144)
    pen.strokeStyle='#ecd99e';pen.lineWidth=5;pen.strokeRect(9,9,750,126)
    pen.font='bold 72px sans-serif';pen.textAlign='center';pen.fillStyle='#fff6d9'
    pen.fillText(text,384,97,700)
    const map=new T.CanvasTexture(canvas)
    map.colorSpace=T.SRGBColorSpace
    signs.set(text,new T.MeshLambertMaterial({map,emissive:0x15100b}))
  }
  const plate=new T.Mesh(new T.PlaneGeometry(w,h),signs.get(text))
  plate.position.set(x,y,z);plate.rotation.y=yaw
  group.add(plate)
}

// Pots and flower offerings share a single batch at each site.
function flowers({round,add},x,y,z,color){
  round(0x903c27,x,y+.19,z,.22,.39,.22)
  round(0xb9623e,x,y+.38,z,.26,.08,.26)
  for(let j=0;j<7;j++){
    const a=j*2.4,u=x+.18*sin(a),v=z+.18*cos(a),h=y+.53+.09*cos(4*j)
    add(leaf,j%2?0x487334:0x324f23,u,h,v,.17,.23,.16,a,.57)
    add(leaf,color,u,h+.17,v,.097,.083,.097)
  }
}

function lookout({group,box,round,ground,block},district,settings){
  // Follow the mapped steps up to a gate with an open central sightline.
  const y=ground(0,-4)
  for(const s of [-1,1]){
    const x=s*2.18,base=ground(x,-4)
    block(x,-4,.23)
    box(white,x,(base+y+3.8)/2,-4,.33,y+4.2-base,.36)
    for(const h of [2.75,3.73])box(stone,x,y+h,-4,.43,.12,.46)
    box(white,s*.94,y+3.72,-4,2.35,.52,.24,0,0,-s*.26)
    box(iron,s*.94,y+4.01,-4,2.42,.09,.33,0,0,-s*.26)
  }
  box(white,0,y+3.35,-4,4.58,.92,.28)
  sign(group,'SARANGKOT VIEW POINT',0,y+3.36,-3.85,4.17,.77)
  for(const s of [-1,1]){
    const edge=s*6,top=ground(edge,-9)+3.47
    round(iron,edge,top-1.93,-9,.048,3.91,.048)
    flags(group,s*2.18,-4,y+3.83,edge,-9,top)
  }
  // Keep the viewing lane level with the smoothed ground used by walkers.
  for(const s of [-1,1]){
    const u=3.56*s,v=-7.36,h=ground(u,v)
    block(u,v,.27)
    round(iron,u,h+.12,v,.27,.24,.27)
    round(0x67717a,u,h+.77,v,.078,1.4,.078)
    box(dark,u,h+1.45,v,.44,.15,.18)
    for(const d of [-.115,.115]){
      round(iron,u+d,h+1.54,v,.11,.43,.11,0,1.34)
      round(0xb0c6ce,u+d,h+1.6,v-.216,.094,.02,.094,0,1.34)
      round(dark,u+d,h+1.48,v+.24,.063,.1,.063,0,1.34)
    }
    const a=s*4.45,b=-2.34,base=ground(a,b)
    for(let j=-1;j<=1;j++){
      block(a,b+j*.83,.41)
      box(0x8e4728,a+j*.16,base+.53,b,.15,.065,2.32)
    }
    for(const dz of [-.86,.86]){
      const y=ground(a,b+dz)
      box(iron,a,(base+y)/2+.19,b+dz,.47,base+.61-y,.13)
    }
    for(let j=0;j<3;j++)box(0x974b29,a+s*.23,base+.68+j*.13,b,.08,.111,2.32)
  }
  district.userData.animateLandmarks=paragliders(group,[
    [-58,-136,56,27,.13,.8,23],[22,-111,56,34,-.141,1.1,18]
  ],settings)
  const slope=Math.atan2(ground(6,-9)-ground(-6,-9),12)
  for(let i=-6;i<=6;i++){
    const h=ground(i,-9)
    round(iron,i,h+.49,-9,.042,1.23,.042)
    block(i,-9,.48)
    if(i<6)for(const r of [.41,.8,1.1])box(0x6a8790,i+.5,ground(i+.5,-9)+r,-9,1.06,.056,.065,0,0,slope)
  }
}

function plaza(p){
  const {box,round,ground,block,group}=p
  for(const [x,z,yaw,line] of [[-6,-9,.48,'Hallan Chowk'],[7,13,3.61,'Lakeside Marg']]){
    const y=ground(x,z)
    block(x,z,.19)
    round(iron,x,y+1.55,z,.065,3.26,.065)
    box(iron,x,y+2.94,z,2.44,.51,.094,yaw)
    sign(group,line,x+.051*sin(yaw),y+2.94,z+.051*cos(yaw),2.4,.47,yaw)
  }
}

function roundabout(p){
  const {round,box,block,group}=p
  block(0,0,4.53)
  round(stone,0,-.02,0,4.5,.76,4.5)
  round(0x46582f,0,.38,0,4.37,.12,4.37)
  for(let i=0;i<36;i++){
    const a=i*PI/18
    box(i%2?white:dark,4.43*sin(a),.18,4.43*cos(a),.8,.59,.22,a)
    if(i%2===0)flowers(p,3.41*sin(a),.4,3.41*cos(a),i%4?0xf7c445:0xad2431)
  }
  // Stylised civic marker on the traffic island.
  for(let i=0;i<3;i++)box(stone,0,.53+i*.22,0,4.2-i*.6,.24,4.2-i*.6)
  box(0x934936,0,2.18,0,2.53,2.27,2.53)
  for(let i=0;i<4;i++){
    const a=i*PI/2
    sign(group,'Prithvi Chowk',1.27*sin(a),2.25,1.27*cos(a),2.27,.51,a)
  }
  for(const h of [1.22,3.16])box(white,0,h,0,2.71,.13,2.71)
  box(stone,0,3.4,0,2.88,.21,2.88)
  for(let j=0;j<8;j++){
    const angle=j*PI/4
    p.add(leaf,gold,.41*sin(angle),3.98,.41*cos(angle),.24,.79,.19,angle,.6)
  }
  p.add(leaf,gold,0,4.35,0,.41,.94,.41)
}

function peace(p){
  const {group,box,round,ground,block}=p
  // The stupa stands on a level plinth above a sloping garden.
  const bottom=ground(0,20)
  for(let i=0;i<13;i++){
    const h=bottom+(3.55-bottom)*(i+1)/13
    box(stone,0,h-.35,20-i*.329,4.4,.7,.35)
  }
  for(const s of [-1,1]){
    for(let x=-2;x<=2;x+=2)block(x,18+s*1.08,1.32)
    for(let j=0;j<13;j++)box(white,s*2.34,bottom+(3.55-bottom)*(j+1)/13-.02,20-j*.329,.32,2.25,.35)
    for(let j=0;j<8;j++){
      const x=s*4.4,z=20+j*2,y=ground(x,z)
      block(x,z,.51)
      round(stone,x,y+.09,z,.55,.45,.55)
      flowers(p,x,y+.3,z,j%2?0xba242d:0xfa9952)
    }
    for(const t of [-1,1]){
      const x=s*9.04,z=t*9.04
      round(gold,x,6.74,z,.047,2.27,.047)
      flags(group,0,0,32.75,x,z,7.82)
    }
  }
}

function courtyard(p){
  const {box,round,ground,block}=p
  for(const s of [-1,1]){
    const x=s*5.82
    const h=ground(x,10.1)
    block(x,10.1,.45)
    round(stone,x,h+.28,10.1,.48,.9,.48)
    round(gold,x,h+2.12,10.1,.23,2.79,.23)
    for(const y of [1,3.19,3.42])box(gold,x,h+y,10.1,.68,.19,.68)
    box(gold,x,h+3.28,10.1,1.84,.22,.41)
    for(const t of [-1,1]){
      round(0x835125,x+.79*t,h+2.91,10.1,.028,.55,.028)
      round(gold,x+.79*t,h+2.58,10.1,.15,.21,.15)
      round(gold,x+.79*t,h+2.47,10.1,.21,.06,.21)
      flowers(p,x+t*.92,h,10.1,0xf28721)
      block(x+t*.92,10.1,.23)
    }
  }
}

function island(p){
  for(const s of [-1,1]){
    for(let j=0;j<5;j++){
      const x=s*(4.1+j*.28),z=-3+j*1.52
      p.block(x,z,.29)
      flowers(p,x,0,z,j%2?0xeb7f1f:0xd32131)
    }
    const x=3.23*s
    p.block(x,4.1,.35)
    p.round(stone,x,.32,4.1,.38,.67,.38)
    p.round(gold,x,1.17,4.1,.078,1.12,.078)
    for(let j=0;j<3;j++)p.round(gold,x,1.05+j*.29,4.1,.32-j*.08,.057,.32-j*.08)
    p.add(leaf,gold,x,1.77,4.1,.102,.19,.102)
  }
}

const features=[
  ['Sarangkot',-1098.2,-3972.6,-.386,lookout],
  ['Hallan Chowk',-221,-446,0,plaza],
  ['Prithvi Chowk',2507.9,45.8,0,roundabout],
  ['World Peace Pagoda',-1498.82,995.36,PI*.75,peace],
  ['Bindhyabasini Temple',2375.625,-3090.575,PI*.5,courtyard],
  ['Tal Barahi Temple',-654.85,277.2,0,island]
]

export function addLandmarkDetails(district,city,elevation,obstacles,settings){
  const center=district.userData.center
  for(const [name,x,z,angle,place] of features){
    if(Math.hypot(x-center.x,z-center.z)>180)continue
    const group=new T.Group(),y=elevation(x,z)
    group.position.set(x,y,z)
    group.rotation.y=angle
    group.name=name
    const world=(u,v)=>[x+u*cos(angle)+v*sin(angle),z-u*sin(angle)+v*cos(angle)]
    const parts=batch(group)
    place({...parts,group,
      ground:(u,v)=>elevation(...world(u,v))-y,
      block:(u,v,r)=>obstacles.push([...world(u,v),r])
    },district,settings)
    parts.finish()
    district.add(group)
  }
}
