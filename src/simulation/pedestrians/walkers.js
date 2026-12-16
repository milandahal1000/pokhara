import {MathUtils} from '../../../vendor/three.module.min.js'
import {qualityFor} from '../../rendering/graphics/profiles.js'
import {createAvatar} from '../character/avatar.js'

const {sin,cos,atan2,PI}=Math
const jackets=['#ab3930','#339a9c','#f7ead1','#293852','#914872','#558058','#5d76a8','#d97b53','#543952','#918062','#d3a041','#366054','#797383']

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
  const {dx,dz,length,offset,enter,exit}=path
  model.group.visible=false
  model.path=path
  model.stop=path.stop||(!enter&&shops&&i%2 ? shopStop(path,shops) : null)
  model.pause=model.look=model.shift=model.avoid=0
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
    return
  }
  const t=at+direction*speed*dt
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
  let previous,tracks,density
  return (paths,time,dt,player,clear,traffic,wheels=[])=>{
    const preset=qualityFor(settings,'crowds')
    if(paths!==previous||density!==preset){
      density=preset
      const limit=density==='low'?8:density==='high'?26:16
      tracks=[]
      if(traffic)for(const stripe of paths.crossings||[]){
        const walk=crossing(stripe,clear)
        if(walk)tracks.push(walk)
        if(tracks.length===(density==='high'?3:1))break
      }
      // Adjacent entries sharing a route walk in pairs, with one leading the pace.
      for(let i=0;i<paths.length&&tracks.length<limit;i++){
        tracks.push(paths[i])
        if(i%5===0&&paths.length>1&&tracks.length<limit)tracks.push(paths[i])
      }
      previous=paths
      const solo=j=>tracks[j]!==tracks[j-1]&&tracks[j]!==tracks[j+1]
      for(let i=0;i<tracks.length;i++){
        let model=people[i]
        if(!model){
          model=createAvatar(true)
          const k=traffic?i:i+7
          model.customize({jacket:jackets[k%jackets.length],style:['bun','short','cropped'][k%3],
            skin:['#b57049','#8c5239','#bd7953','#d19c76'][k%4],hair:k%4?'#261716':'#645b54',
            showBackpack:k%5<2,backpack:['#164758','#773a33','#423546'][k%3],
            trousers:['#243758','#534232','#474339','#403743','#756957'][k%5]})
          model.group.scale.setScalar([.92,.99,.95,1.02,.88,.97,1.04][k%7])
          model.group.name='Walker'
          if(!traffic)model.group.traverse(obj=>obj.layers.enable(1))
          model.pose={look:0,gesture:0}
          parent.add(model.group)
          people.push(model)
        }
        const p=model.path
        if(p===tracks[i]&&model.group.visible)continue
        const same=p&&tracks.findIndex((q,j)=>j>=i&&p.x===q.x&&p.z===q.z&&p.length===q.length&&p.dx===q.dx&&p.dz===q.dz)
        if(same>=i&&model.group.visible&&!p.enter&&!tracks[i].enter&&solo(same)&&solo(i)){
          ;[tracks[i],tracks[same]]=[tracks[same],tracks[i]]
        }else{
          assign(model,tracks[i],i,paths.storefronts)
          if(tracks[i]===tracks[i-1])model.shift=-(tracks[i].side??-1)*.8
        }
      }
      for(let i=0;i<people.length;i++){
        const group=people[i].group
        if(i>=tracks.length)group.visible=false
        group.userData.companion=null
        if(i&&i<tracks.length&&tracks[i]===tracks[i-1]){
          group.userData.companion=people[i-1].group
          people[i-1].group.userData.companion=group
        }
      }
    }
    // Keep each occupied spot reserved until its walker has actually moved.
    const bodies=[player,...wheels]
    for(const {group} of people)if(group.visible)bodies.push(group.position)
    for(let i=0;i<tracks.length;i++){
      const model=people[i],path=tracks[i]
      const {group}=model,position=group.position,previousAt=model.at
      const {x,z,length,enter,exit}=path
      let {dx,dz}=path
      const partner=tracks[i-1]===path?people[i-1]:null
      const speed=path.speed??(enter?1.58:1.23+sin((partner?i-1:i)*2.41)*.23)
      if(partner){
        const gap=partner.at-model.at,step=dt*speed*1.3
        const catchingUp=group.visible&&Math.abs(gap)>step
        model.at=catchingUp?model.at+Math.sign(gap)*step:partner.at
        model.direction=catchingUp?Math.sign(gap):partner.direction
        model.pause=catchingUp?0:partner.pause
        model.look=partner.look
      }else advance(model,dt,speed,traffic,i)
      const {at,direction}=model
      const t=MathUtils.clamp(at,0,length)
      let a=x+dx*t,b=z+dz*t
      if(at!==t){
        const side=at<0?-Math.sign(enter):Math.sign(exit)
        dx=-path.dz*side
        dz=path.dx*side
        a+=dx*(at-t)
        b+=dz*(at-t)
      }
      // Walk beside a companion on the kerb side, leaving the player room to pass.
      const lane=partner?-(path.side??-1)*.8:0
      let target=lane
      for(let j=-1;j<tracks.length;j++){
        if(j===i||j>=0&&!people[j].group.visible)continue
        const other=j<0?player:people[j].group.position
        const u=other.x-a,v=other.z-b
        let along=Math.abs(u*dx+v*dz),left=v*dx-u*dz-lane,right=left
        if(j<0)for(const wheel of wheels){
          const u=wheel.x-a,v=wheel.z-b,across=v*dx-u*dz-lane
          along=Math.min(along,Math.abs(u*dx+v*dz))
          left=Math.min(left,across)
          right=Math.max(right,across)
        }
        const room=j<0?.82:.74
        if(along>3.5||left>=room||right<=-room)continue
        const weight=1-MathUtils.smoothstep(along,1,3.5)
        const passLeft=left+right>2*(model.shift-lane)
        target=lane+(passLeft?left-room:right+room)*weight
        if(!clear(a-dz*target,b+dx*target))target=lane+(passLeft?right+room:left-room)*weight
        break
      }
      function free(x,z){
        return clear(x,z)&&!bodies.some(p=>p!==position&&(p.x-x)**2+(p.z-z)**2<.6**2)
      }
      const old=model.shift
      const reach=dt*2
      let shift=group.visible?old+MathUtils.clamp(MathUtils.damp(old,target,9,dt)-old,-reach,reach):target
      if(Math.abs(shift)<.002)shift=0
      let px=a-dz*shift,pz=b+dx*shift
      let yielding=false
      if(!free(px,pz)){
        const step=(model.avoid||Math.sign(shift-old)||direction)*reach
        const options=[old,old+step,old-step]
        shift=options.find(s=>free(a-dz*s,b+dx*s))
        if(shift===undefined){
          if(!group.visible)continue
          // Make room sideways, but don't advance the path under a stopped walker.
          model.at=previousAt
          yielding=true
          a=position.x+dz*old
          b=position.z-dx*old
          shift=options.find(s=>s!==old&&free(a-dz*s,b+dx*s))??old
        }
        px=a-dz*shift
        pz=b+dx*shift
      }
      if(!group.visible){group.visible=true;bodies.push(position)}
      model.avoid=yielding?Math.sign(shift-old):0
      const crossing=enter&&model.at>0&&model.at<length
      group.userData.crossing=crossing?path:null
      model.shift=shift
      position.set(px,elevation(px,pz),pz)
      const turnAside=MathUtils.clamp((old-model.shift)/Math.max(.01,dt),-.5,.5)
      const angle=atan2(-dx,-dz)+(direction>0?turnAside:PI-turnAside)
      const turn=angle-model.group.rotation.y
      model.group.rotation.y+=atan2(sin(turn),cos(turn))*(1-Math.exp(-12*dt))
      const {companion,speaking}=model.group.userData
      const listening=companion?.userData.speaking
      const chat=companion&&(speaking||listening||sin(time*1.6+i)>.32)
      const look=chat?(partner?-1:1)*(path.side??-1)*direction*.48:model.look
      const gesture=(speaking||chat||model.pause>0)&&!listening&&!crossing?(i%2?1:-1):0
      model.pose.look=MathUtils.damp(model.pose.look,look,5,dt)
      model.pose.gesture=MathUtils.damp(model.pose.gesture,gesture,5,dt)
      model.update(dt,model.pause>0||yielding?0:speed/group.scale.y,model.pose,elevation)
      if(listening)model.head.rotation.x+=.08*sin(time*6+i)
    }
  }
}
