import {MathUtils} from '../../../vendor/three.module.min.js'
import {createAvatar} from '../character/avatar.js'

const {sin,cos,atan2,PI,hypot}=Math
const jackets=['#ab3930','#339a9c','#f7ead1','#293852','#914872','#558058','#5d76a8','#d97b53','#543952','#918062']

// Join the zebra stripes to short walks along the two kerbs.
function crossing({x,z,dx,dz,width},clear){
  const length=width+2.4
  x-=dx*length/2
  z-=dz*length/2
  function approach(t){
    for(const side of [-1,1]){
      let n=0
      while(n<8&&clear(x+dx*t-dz*n*side,z+dz*t+dx*n*side))n+=.5
      if(n>=3)return (n-.5)*side
    }
    return 0
  }
  const enter=approach(0),exit=approach(length)
  if(enter&&exit)return {x,z,dx,dz,length,enter,exit}
}

function shopStop({x,z,dx,dz,length},shops){
  for(const {mx,mz} of shops){
    const u=mx-x,v=mz-z,t=u*dx+v*dz,side=v*dx-u*dz
    if(t>2&&t<length-2&&Math.abs(side)<7)return {at:t,side:Math.sign(side)}
  }
}

// Preserve each person's progress on streets that survive a district refresh.
function assign(model,path,i,shops){
  const {x,z,dx,dz,length,offset,enter,exit}=path
  model.path=path
  model.stop=!enter&&shops&&i%2 ? shopStop(path,shops) : null
  model.pause=model.look=model.shift=0
  model.walkSpeed=0
  model.min=enter ? -Math.abs(enter) : 0
  model.max=exit ? length+Math.abs(exit) : length
  const d=(offset??length*(.48+i*1.31))%(2*length)
  model.at=enter?model.min:Math.min(d,2*length-d)
  model.direction=enter||d<length?1:-1
  model.group.rotation.y=atan2(-dx,-dz)+(model.direction<0?PI:0)
}

function advance(model,dt,speed,traffic,i){
  const path=model.path,{direction,at,min,max,stop}=model
  if(model.pause>0){
    model.pause-=dt
    model.walkSpeed=MathUtils.damp(model.walkSpeed,0,8,dt)
    return
  }
  model.walkSpeed=MathUtils.damp(model.walkSpeed,speed,4.8,dt)
  const t=at+direction*model.walkSpeed*dt
  model.look=0
  if(stop&&(stop.at-at)*direction>0&&(stop.at-t)*direction<=0){
    model.at=stop.at
    model.pause=2.2+i%3
    model.look=-direction*stop.side*.82
  }else if(path.enter && ((at<=0&&t>0)||(at>=path.length&&t<path.length)) && !traffic.safeCrossing(path)){
    model.look=direction*.8
    model.pause=.55
  }else if(t>=max||t<=min){
    model.at=MathUtils.clamp(t,min,max)
    model.direction=-direction
    model.pause=.8+(i%4)*.52
    model.look=i%2?.7:-.48
  }else model.at=t
}

export function pedestrians(parent,elevation,settings={}){
  const people=[]
  let previous,tracks,quality
  const update=(paths,time,dt,player,clear,traffic)=>{
    if(paths!==previous||quality!==settings.quality){
      quality=settings.quality
      const limit=quality==='low'?6:quality==='high'?18:11
      const crossings=[]
      if(traffic)for(const stripe of paths.crossings||[]){
        const walk=crossing(stripe,clear)
        if(walk)crossings.push(walk)
        if(crossings.length===(quality==='high'?3:1))break
      }
      tracks=[...crossings,...paths.slice(0,limit)]
      if(traffic&&paths.length&&tracks.length>=3)tracks.splice(crossings.length+1,0,tracks[crossings.length])
      tracks.length=Math.min(limit,tracks.length)
      previous=paths
      for(let i=0;i<tracks.length;i++){
        let model=people[i]
        if(!model){
          model=createAvatar(true)
          model.customize({presentation:i%2?'feminine':'masculine',jacket:jackets[i%jackets.length],style:['bun','short','cropped'][i%3],
            skin:['#b57049','#8c5239','#bd7953','#d19c76'][i%4],hair:i%4?'#261716':'#50423d',
            showBackpack:i%3===1,trousers:['#243758','#534232','#474339'][i%3]})
          model.group.scale.setScalar([.92,.99,.95,1.02,.88][i%5])
          model.group.name='Walker'
          model.pose={look:0,gesture:0}
          parent.add(model.group)
          people.push(model)
        }
        const p=model.path
        const same=p&&tracks.findIndex((q,j)=>j>=i&&p.x===q.x&&p.z===q.z&&p.length===q.length&&p.dx===q.dx&&p.dz===q.dz)
        if(same>=i&&model.group.visible&&!p.enter&&!tracks[i].enter&&tracks[same-1]!==tracks[same]&&tracks[i]!==tracks[i-1]){
          ;[tracks[i],tracks[same]]=[tracks[same],tracks[i]]
        }else assign(model,tracks[i],i,paths.storefronts)
        model.group.visible=true
      }
      for(let i=tracks.length;i<people.length;i++)people[i].group.visible=false
    }
    for(let i=0;i<tracks.length;i++){
      const model=people[i],path=tracks[i]
      const {x,z,length,enter,exit}=path
      let {dx,dz}=path
      const partner=tracks[i-1]===path?people[i-1]:null
      const speed=path.speed??(enter?1.58:1.23+(i%5-2)*.095)
      if(partner){
        model.at=partner.at
        model.direction=partner.direction
        model.pause=partner.pause
        model.look=partner.look
        model.walkSpeed=partner.walkSpeed
      }else advance(model,dt,speed,traffic,i)
      const {at,direction}=model
      const crossing=enter&&at>0&&at<length
      model.group.userData.crossing=crossing?path:null
      const t=MathUtils.clamp(at,0,length)
      let a=x+dx*t,b=z+dz*t
      if(at!==t){
        const side=at<0?-Math.sign(enter):Math.sign(exit)
        dx=-path.dz*side
        dz=path.dx*side
        a+=dx*(at-t)
        b+=dz*(at-t)
      }
      // Give way to the player first and then to walkers already in this lane.
      let target=0
      for(let j=-1;j<i;j++){
        const other=j<0?player:people[j].group.position
        const u=other.x-a,v=other.z-b
        const along=Math.abs(u*dx+v*dz),across=v*dx-u*dz
        const room=j<0?.82:.74
        if(along>3.5||Math.abs(across)>=room)continue
        const weight=1-MathUtils.smoothstep(along,1,3.5)
        target=(across>0?across-room:across+room)*weight
        if(!clear(a-dz*target,b+dx*target))target=-Math.sign(target)*room*weight
        break
      }
      const old=model.shift
      const shift=MathUtils.damp(old,target,9,dt)
      model.shift=Math.abs(shift)>.002&&clear(a-dz*shift,b+dx*shift)?shift:0
      const px=a-dz*model.shift,pz=b+dx*model.shift
      model.group.position.set(px,elevation(px,pz),pz)
      const turnAside=MathUtils.clamp((old-model.shift)/Math.max(.01,dt),-.5,.5)
      const angle=atan2(-dx,-dz)+(direction>0?turnAside:PI-turnAside)
      const turn=angle-model.group.rotation.y
      model.group.rotation.y+=atan2(sin(turn),cos(turn))*(1-Math.exp(-12*dt))
      const chat=(partner||tracks[i+1]===path)&&sin(time*1.6+i)>.32
      const look=chat?(partner?1:-1)*direction*.48:model.look
      const gesture=(chat||model.pause>0)&&!crossing?(i%2?1:-1):0
      model.pose.look=MathUtils.damp(model.pose.look,look,5,dt)
      model.pose.gesture=MathUtils.damp(model.pose.gesture,gesture,5,dt)
      model.update(dt,model.walkSpeed,model.pose,elevation)
    }
  }
  update.blocked=(x,z,r=.55)=>people.some(person=>person.group.visible&&hypot(person.group.position.x-x,person.group.position.z-z)<r)
  return update
}
