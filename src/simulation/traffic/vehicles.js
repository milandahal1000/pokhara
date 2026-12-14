import * as T from '../../../vendor/three.module.min.js'
import {body,cabin,roof} from '../../world/roads/street.js'
import {batch} from '../../shared/batch.js'
import {vehicle as cycle} from '../transport/rides.js'
import {createAvatar} from '../character/avatar.js'

const glass=0x273e49,black=0x1a2228,cream=0xfff8de,silver=0xbdc8c8,gold=0xffb314
const signPlane=new T.PlaneGeometry()
const signs=new Map()
function sign(group,bus){
  if(typeof document==='undefined')return
  if(!signs.has(bus)){
    const c=document.createElement('canvas')
    c.width=512;c.height=96
    const ctx=c.getContext('2d')
    ctx.fillStyle=bus?'#182f40':'#ffbb1a'
    ctx.fillRect(0,0,512,96)
    ctx.font='bold 66px sans-serif'
    ctx.textAlign='center';ctx.textBaseline='middle'
    ctx.fillStyle=bus?'#fff6dd':'#151a20'
    ctx.fillText(bus?'पोखरा   POKHARA':'T A X I',256,51,486)
    const map=new T.CanvasTexture(c)
    map.colorSpace=T.SRGBColorSpace
    signs.set(bus,new T.MeshBasicMaterial({map}))
  }
  for(const side of [-1,1]){
    const panel=new T.Mesh(signPlane,signs.get(bus))
    panel.position.set(bus?side*2.812:-.36+side*.108,bus?2.22:1.68,0)
    panel.rotation.y=side*Math.PI/2
    panel.scale.set(bus?1.4:.59,bus?.24:.155,1)
    group.add(panel)
  }
}

function bodywork(group,bus,van,color){
  const {add,box,round,finish}=batch(group)
  const len=bus?2.8:van?2.3:2,w=bus?1:van?.92:.84,r=bus?.37:.314
  if(van){
    box(cream,0,.69,0,4.59,.8,1.82)
    box(cream,-.72,1.57,0,3.12,1.31,1.82)
    box(glass,1.5,1.43,0,1.44,.86,1.79)
    box(cream,1.46,1.88,0,1.48,.11,1.82)
    box(black,2.297,.70,0,.06,.35,.7)
    box(silver,-2.31,1.32,0,.03,1.71,.054)
    for(const s of [-1,1]){
      box(cream,2.18,1.44,s*.875,.09,.82,.071)
      box(black,1.88,1.18,s*.96,.24,.1,.17)
      box(color,-.78,1.41,s*.917,2.91,.51,.023)
      box(color,-.78,1.064,s*.917,2.91,.059,.023)
      for(let i=0;i<3;i++)box(cream,-.52+i*.37,1.41,s*.93,.16,.38,.033,0,0,-.47)
      box(silver,-2.31,1.07,s*.25,.055,.058,.27)
    }
  }else if(bus){
    box(cream,0,.83,0,5.58,1.08,1.98)
    box(glass,0,1.74,0,5.49,.92,1.90)
    box(cream,0,2.28,0,5.6,.33,2)
    box(color,0,.52,0,5.62,.27,2.02)
    box(color,0,2.436,0,5.54,.076,1.98)
    box(black,2.81,.83,0,.04,.43,.94)
    for(let i=0;i<4;i++)box(silver,2.837,.72+i*.083,0,.03,.021,.86)
    for(const s of [-1,1]){
      for(let i=0;i<7;i++)box(cream,-2.69+.896*i,1.72,s*.951,.094,.86,.084)
      box(cream,2.728,1.71,s*.51,.08,.89,.043)
      box(color,0,1.27,s*.992,5.5,.068,.03)
      box(color,0,1.17,s*.992,5.5,.038,.03)
      box(black,2.38,1.60,s*1.15,.12,.25,.15)
      box(silver,2.38,1.82,s*1.064,.045,.055,.30)
      box(black,-.54,2.64,s*.82,3.9,.05,.06)
      for(let i=0;i<5;i++)box(black,-2.4+.95*i,2.53,s*.82,.048,.22,.048)
      for(const y of [1.44,1.87])box(black,-.2,y,s*.963,4.92,.026,.03)
    }
    for(let i=0;i<7;i++)box(black,-2.42+.62*i,2.51,0,.056,.05,1.65)
    box(black,1.83,.84,-1.005,.84,.98,.025)
    box(color,1.83,.88,-1.025,.78,.86,.023)
  }else{
    add(body,cream,0,0,0,1,1,1)
    add(cabin,glass,0,0,0,1,1,1)
    add(roof,black,0,0,0,1,1,1)
    box(gold,-.36,1.68,0,.21,.161,.6)
    box(black,2,.53,0,.07,.26,.89)
    for(const s of [-1,1]){
      box(black,-.37,1.24,s*.742,.12,.50,.06,0,-s*.27)
      box(black,-1.57,1.25,s*.71,.21,.57,.073,0,-s*.19,-.64)
      box(black,.70,1.22,s*.72,.078,.91,.065,0,-s*.27,.99)
      box(black,.85,1.07,s*.88,.154,.1,.2)
      box(color,-.09,.825,s*.843,3.34,.103,.018)
      for(let i=0;i<14;i++)box(black,-1.55+i*.21,.827,s*.855,.097,.075,.014)
    }
  }
  for(const s of [-1,1]){
    box(black,s*len,.37,0,.09,.113,1.78*w)
    box(bus?black:gold,s*(len+.05),.52,0,.04,.13,.4)
    box(0xffefba,len,bus?.89:.66,s*w*.666,.08,.16,.36)
    box(0xe12623,-len,bus?.93:.82,s*w*.721,.064,.21,.29)
    for(const a of [-1,1]){
      const x=a*(bus?1.82:van?1.5:1.30)
      round(black,x,r-.02,s*(w-.09),r,.234,r,0,Math.PI/2)
      round(silver,x,r-.02,s*(w+.04),r*.58,.055,r*.58,0,Math.PI/2)
      round(0x565b62,x,r-.02,s*(w+.072),r*.32,.031,r*.32,0,Math.PI/2)
    }
  }
  finish()
  if(!van)sign(group,bus)
  return {length:len+.1,width:w+.05,cruise:bus?6:van?6.8:7.75,lights:[len+.04,bus?.89:.66,w*.666]}
}

const helmet=new T.SphereGeometry(1,12,8)
function rider(group,mode,color){
  const motor=mode==='motorcycle',scooter=mode==='scooter'
  const model=createAvatar(true)
  model.customize({jacket:color,hair:'#201610',style:'cropped',showBackpack:!motor})
  model.group.rotation.y=-Math.PI/2
  group.add(model.group)
  const wheels=cycle(model.group,!scooter,motor)
  wheels.frame.visible=true
  const cap=batch(model.head)
  cap.add(helmet,motor?black:gold,0,16,0,11,motor?13:8,13)
  if(motor)cap.add(helmet,glass,0,11,-8,10,5,6)
  cap.finish()
  const pose={mode,crank:0}
  function spin(distance,dt){
    if(mode==='bike')pose.crank=(pose.crank+1.24*distance)%(Math.PI*2)
    wheels.spin(distance,pose.crank)
    model.update(dt,0,pose)
  }
  spin(0,0)
  if(scooter)return {spin,length:.72,width:.36,cruise:5.4,lights:[.5,1.125,0]}
  return {spin,length:1.12,width:.39,cruise:motor?8.4:4.4,lights:[motor?.81:.65,motor?.91:1.02,0]}
}

const lens=new T.BoxGeometry()
const headlights=new T.MeshBasicMaterial({color:0xfff3d8})
const stop=new T.MeshBasicMaterial({color:0xff210b})
const models=['Minibus','Taxi','Motorcycle','Delivery van','Cyclist','E-scooter','Minibus','Motorcycle','Taxi','Delivery van']
const colors=[0x228f8b,0xf1b31a,0x227a85,0xaf352e,0x265b9d]
export function createVehicle(i){
  const model=new T.Group()
  const name=model.name=models[i%models.length],color=colors[i%colors.length]
  const mode={'Motorcycle':'motorcycle','Cyclist':'bike','E-scooter':'scooter'}[name]
  const spec=mode?rider(model,mode,color):bodywork(model,name==='Minibus',name==='Delivery van',color)
  const [x,y,z]=spec.lights
  const head=new T.Group(),tail=new T.Group()
  for(const s of z?[-1,1]:[0]){
    const light=new T.Mesh(lens,headlights),brake=new T.Mesh(lens,stop)
    light.position.set(x,y,s*z)
    if(mode==='scooter')brake.position.set(-.49,.162,0)
    else brake.position.set(mode?-.67:-x,mode?.78:y+.13,s*z*1.08)
    light.scale.set(.04,mode?.07:.12,mode?.10:.31)
    brake.scale.set(.04,mode?.055:.15,mode?.11:.24)
    head.add(light)
    tail.add(brake)
  }
  model.add(head,tail)
  model.visible=head.visible=tail.visible=false
  return {...spec,model,head,tail}
}
