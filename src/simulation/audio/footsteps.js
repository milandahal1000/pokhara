import {inside,onPath,start} from '../../world/city.js'
import {onDock} from '../../world/landmarks/dock.js'
import {pathWidth,roadWidths} from '../../world/roads/street.js'

const c=Math.cos(start.yaw),s=Math.sin(start.yaw)

export function footSurface(city,x,z){
  if(onDock(x,z))return 'wood'
  const a=x-start.x,b=z-start.z
  if(Math.abs(c*a+s*b-1)<=5.25&&Math.abs(c*b-s*a+4)<=56.5)return 'tile'

  const {roads,parks,buildings}=city.nearby(x,z,19)
  let sidewalk=false
  // Overlapping paths are painted in order, so prefer the last one.
  for(let i=roads.length-1;i>=0;i--){
    const [type,name,line]=roads[i]
    if(type==='river')continue
    const width=pathWidth(type,name)
    if(onPath(x,z,line,width/2)){
      if(type==='track')return 'soil'
      return roadWidths[type]||type==='runway'?'concrete':'tile'
    }
    if(type!=='track'&&roadWidths[type]&&onPath(x,z,line,width/2+(width>=6?2.35:1.35)))sidewalk=true
  }
  if(sidewalk)return 'tile'
  if(parks.some(p=>inside(x,z,p)))return 'grass'
  return buildings.some(([,p])=>inside(x,z,p,4.5))?'tile':'grass'
}

// Layer a heel strike and a softer toe contact under the recorded boot sounds.
export function stepSamples(ctx){
  const samples={}
  for(const material of ['wood','tile','soil']){
    const buffer=ctx.createBuffer(1,Math.floor(ctx.sampleRate*.26),ctx.sampleRate)
    const data=buffer.getChannelData(0)
    for(const [delay,gain] of [[0,1],[.077,.44]]){
      const start=Math.floor(ctx.sampleRate*delay)
      let grit=0
      for(let i=start;i<data.length;i++){
        const t=(i-start)/ctx.sampleRate,p=2*Math.PI*t,noise=Math.random()-.5
        grit=.83*grit+.17*noise
        let impact
        if(material==='wood'){
          impact=(.24*Math.sin(143*p)+.13*Math.sin(322*p)+.065*Math.sin(513*p))*Math.exp(-31*t)
        }else if(material==='tile'){
          impact=(.34*noise+.14*Math.sin(1280*p)+.08*Math.sin(2440*p))*Math.exp(-83*t)
        }else{
          impact=.16*Math.sin(83*p)*Math.exp(-48*t)+grit*.79*Math.exp(-24*t)
        }
        data[i]+=impact*gain*Math.min(1,t*1500)
      }
    }
    samples[material]=buffer
  }
  return samples
}

export function footstep(voice,surface,foot,landing,speed){
  const volume=landing ? .96 : .7+speed*.02
  const rate=(landing ? .83 : 1)+Math.random()*.11
  const pan=foot*.13
  const boot=foot>0?'stone':'stone2'
  if(surface==='grass'||surface==='concrete'){
    voice(surface==='grass'?'grass':boot,false,volume,pan,rate)
  }else{
    voice(surface,false,volume,pan,rate)
    if(surface==='soil')voice('grass',false,volume*.48,pan,rate*.82)
    else if(surface==='wood')voice(boot,false,volume*.43,pan,rate*.86)
    else voice(boot,false,volume*.78,pan,rate*1.21)
  }
}
