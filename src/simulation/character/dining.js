import * as T from '../../../vendor/three.module.min.js'
import {batch} from '../../shared/batch.js'

// The avatar rig and its hand-held props use centimetres.
export function dining({head,limbs}){
  const chest=head.parent,{arm,forearm}=limbs[1]
  const momo=new T.Group(),cup=new T.Group()
  momo.name='momo'
  cup.name='cup'
  chest.add(momo,cup)
  momo.visible=cup.visible=false
  const dough=batch(momo),oval=new T.SphereGeometry(1,12,8)
  dough.add(oval,0xffe1ab,0,0,0,4.2,3.2,4.2)
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4
    dough.add(oval,0xffefc7,1.6*Math.sin(a),1.6,1.6*Math.cos(a),1,1.2,2.5,a,.58)
  }
  dough.finish()
  const glass=batch(cup)
  glass.round(0xffead1,0,0,0,4.7,12.6,4.7)
  glass.round(0xfff5dc,0,6.2,0,5,.6,5)
  glass.finish()
  const drink=new T.Mesh(new T.CylinderGeometry(1,1,1,16),new T.MeshLambertMaterial())
  const sleeve=drink.clone()
  sleeve.scale.set(4.8,4.6,4.8)
  drink.scale.set(4.5,.35,4.5)
  drink.position.y=6.45
  cup.add(drink,sleeve)

  return (item,t)=>{
    const eat=item==='momo'
    const ease=(a,b)=>T.MathUtils.smoothstep(t,a,b)
    const reach=ease(0,.19)-ease(.81,1)
    const lift=ease(.19,.47)-ease(eat?.56:.68,.83)
    const sip=eat?0:ease(.47,.61)-ease(.63,.75)
    const chew=eat?Math.sin(52*t)*(ease(.52,.6)-ease(.81,.95)):0
    const pose=(from,to)=>T.MathUtils.lerp(from,to,reach)
    chest.rotation.x-=.11*(reach-lift)
    head.rotation.x=pose(head.rotation.x,-.36+(eat?.1:.23)*lift+.27*sip+.033*chew)
    head.rotation.y=pose(head.rotation.y,-.24*(reach-lift))
    arm.rotation.x=pose(arm.rotation.x,.46+.7*lift+.23*sip)
    arm.rotation.z=pose(arm.rotation.z,.22-.05*lift)
    forearm.rotation.x=pose(forearm.rotation.x,1.36+1.034*lift-.14*sip)
    forearm.rotation.z=pose(forearm.rotation.z,-.2-.22*lift-.018*sip)

    momo.visible=eat&&t>.13&&t<.56
    cup.visible=!eat&&t>.13&&t<.89
    const prop=eat?momo:cup
    if(!prop.visible)return
    // Follow the palm while keeping the cup upright until it touches the lips.
    prop.position.set(eat?-5:-6,eat?-39:-36,0)
      .applyQuaternion(forearm.quaternion).add(forearm.position)
      .applyQuaternion(arm.quaternion).add(arm.position)
    prop.rotation.x=eat?0:.25*lift+.43*sip
    prop.scale.setScalar(ease(.13,.18)-(eat?ease(.49,.56):ease(.84,.89)))
    if(eat)prop.position.z+=4*ease(.49,.56)
    else drink.material.color.set(item==='juice'?0xff901e:0x874021)
  }
}
