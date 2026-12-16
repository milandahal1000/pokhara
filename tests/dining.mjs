import assert from 'node:assert/strict'
import {Vector3} from '../vendor/three.module.min.js'
import {createAvatar} from '../src/simulation/character/avatar.js'
import {dining} from '../src/simulation/character/dining.js'

const avatar=createAvatar(),consume=dining(avatar)
const momo=avatar.group.getObjectByName('momo'),cup=avatar.group.getObjectByName('cup')
avatar.group.rotation.y=1.8
for(const item of ['momo','juice','tea']){
  for(let frame=0;frame<=100;frame++){
    avatar.update(.024,0,{mode:'walk',look:.65})
    consume(item,frame/100)
    if(frame>=47&&frame<=(item==='momo'?55:68)){
      assert.equal(momo.visible,item==='momo')
      assert.equal(cup.visible,item!=='momo')
      const lips=avatar.head.localToWorld(new Vector3(0,6.2,-10.13))
      const bite=momo.visible?momo.localToWorld(new Vector3(0,0,4.2)):cup.localToWorld(new Vector3(0,6.5,4.9))
      assert(lips.distanceTo(bite)<.01,'The dumpling or cup rim stays within a centimetre of the lips')
    }
  }
  assert(!momo.visible&&!cup.visible,'Hands are empty after the meal')
}
