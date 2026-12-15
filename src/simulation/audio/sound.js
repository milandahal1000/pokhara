import {inside} from '../../world/city.js'
import {windClock} from '../../world/vegetation/foliage.js'

const {sin,cos,PI,min,max,abs,hypot}=Math
const unit=v=>min(1,max(0,v))

// Synthesize wide rain and a struck bronze bell without a network request.
function weatherSamples(ctx){
  const rate=ctx.sampleRate
  const rain=ctx.createBuffer(2,3*rate,rate)
  for(let channel=0;channel<2;channel++){
    const drops=rain.getChannelData(channel)
    let hiss=0
    for(let i=0;i<drops.length;i++){
      hiss=.74*hiss+.19*(Math.random()-.5)
      drops[i]=hiss
    }
    for(let i=0;i<1270;i++){
      const at=Math.floor(Math.random()*(drops.length-.04*rate))
      const note=1300+Math.random()*2800,volume=.04+.33*Math.random()**4
      for(let j=0;j<.04*rate;j++){
        const t=j/rate
        drops[at+j]+=volume*sin(2*PI*note*t)*Math.exp(-145*t)
      }
    }
  }
  const bell=ctx.createBuffer(1,4*rate,rate),ring=bell.getChannelData(0)
  for(const [pitch,amp,decay] of [[333,.34,1.6],[669,.26,1.4],[672,.09,1.6],[829,.13,1.9],[1382,.09,2.3],[1741,.11,3.4],[2898,.08,7]]){
    for(let i=0;i<ring.length;i++){
      const t=i/rate
      ring[i]+=amp*sin(t*2*PI*pitch)*Math.exp(-decay*t)*min(1,t*230)
    }
  }
  return {bell,rain}
}

export function createSound(scene,city,settings={},onConversation=()=>{}){
  const Audio=window.AudioContext||window.webkitAudioContext
  const samples={},loops={}
  let ctx,master,shore,muted=false
  try{ muted=localStorage.getItem('pokhara.muted')==='true' }catch{}

  // Loop sources keep their position through changes of vehicle or location.
  function voice(name,repeat,volume=0,pan=0,rate=1){
    if(!samples[name])return
    const source=ctx.createBufferSource(),level=ctx.createGain()
    const stereo=ctx.createStereoPanner()
    source.buffer=samples[name]
    source.loop=repeat
    source.playbackRate.value=rate
    level.gain.value=volume
    stereo.pan.value=pan
    source.connect(level).connect(stereo).connect(master)
    source.start(0,repeat?Math.random()*source.buffer.duration:0)
    return {gain:level.gain,pan:stereo.pan,rate:source.playbackRate}
  }
  async function load(name){
    try{
      const response=await fetch(window.sounds?.[name]||'assets/audio/'+name+'.mp3')
      samples[name]=await ctx.decodeAudioData(await response.arrayBuffer())
      if(['stone','stone2','grass','paddle'].includes(name))return
      loops[name]=voice(name,true)
      if(name==='motor')loops.passing=voice(name,true)
    }catch(error){console.warn('Could not load sound',name,error)}
  }
  function activate(){
    if(!Audio||muted||document.hidden)return
    if(!ctx){
      ctx=new Audio()
      master=ctx.createGain()
      master.gain.value=.8
      master.connect(ctx.destination)
      Object.assign(samples,weatherSamples(ctx))
      loops.rain=voice('rain',true)
      shore=scene.children.find(group=>group.children.some(o=>o.name==='boat'))
      for(const name of ['stone','stone2','grass','paddle','wind','birds','urbanmarket','traffic','water','falls','pedals','motor'])load(name)
    }
    if(ctx.state!=='running')ctx.resume().catch(()=>{})
  }
  for(const action of ['pointerdown','keydown','touchend'])window.addEventListener(action,activate,{passive:true})
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)ctx?.suspend()
    else if(ctx)activate()
  })
  function toggle(){
    muted=!muted
    try{ localStorage.setItem('pokhara.muted',String(muted)) }catch{}
    if(muted)ctx?.suspend()
    else activate()
    return muted
  }
  function mix(name,gain,pan=0,rate=1){
    const loop=loops[name]
    if(!loop)return
    const t=ctx.currentTime
    loop.gain.setTargetAtTime(gain,t,.12)
    loop.pan.setTargetAtTime(pan,t,.11)
    loop.rate.setTargetAtTime(rate,t,.09)
  }

  let stride=1,foot=1,airborne=false,lastCrank=0
  let refresh=0,grass=false,nextBell=0,nextConversation=0,conversationLine=0
  const conversations=[
    ['दाइ, फेवातालको डुङ्गा चढ्ने ठाउँ कता हो?','female'],
    ['यतैबाट सिधा जानुहोस्, डक बाँयातिर छ।','male'],
    ['आज मौसम निकै राम्रो छ, हैन?','male'],
    ['हो नि, तालमा हावा पनि शान्त छ।','female'],
    ['दुई कप चिया र एक प्लेट मःम दिनुहोस्।','female'],
    ['अहिले ल्याइदिन्छु, यहाँ बस्नुहोस्।','male'],
    ['साँझ पर्दा तालको दृश्य झन् सुन्दर हुन्छ।','male'],
    ['त्यसैले म यहाँ घुम्न आएको हुँ।','female']
  ]
  function update(dt,{x,z,yaw},{mode,air,crank},speed,fallsDistance=Infinity){
    if(muted||!ctx||ctx.state!=='running')return
    const boat=mode==='boat',walk=mode==='walk',v=abs(speed)
    // Match the two contacts in the avatar's stride. Suppress steps in midair.
    if(walk&&!air&&v>.08){
      const run=unit((v-2.8)/4.2)
      stride+=dt*v*100*(.51-.19*run)/(39+6*run)
    }else stride=1
    const landing=walk&&airborne&&!air
    if(landing||(walk&&!air&&v>.08&&stride>=1)){
      foot=-foot
      const step=grass?'grass':foot>0?'stone':'stone2'
      voice(step,false,landing ? .96 : .7+v*.02,foot*.13,(landing ? .83 : 1)+Math.random()*.11)
      stride%=1
    }
    airborne=walk&&air>0
    // The oars can move when turning in place, or stay still while coasting.
    if(boat&&crank!==lastCrank){
      const stroke=Math.trunc(crank/(2*PI))
      if(!lastCrank||stroke!==Math.trunc(lastCrank/(2*PI))){
        voice('paddle',false,.44+unit(v/5)*.29,0,.93+Math.random()*.14)
      }
    }
    lastCrank=boat?crank:0

    // Sample the spatial index and moving sources at 10 Hz. Web Audio smooths
    // the intermediate levels and pans independently of rendering frame rate.
    refresh-=dt
    if(refresh>0)return
    refresh=.1
    const local=city.nearby(x,z,32)
    grass=local.parks.some(p=>inside(x,z,p))
    const lake=boat||local.water.some(p=>inside(x,z,p,32))
    const urban=unit(local.buildings.length/14)
    const rain=settings.environment?.rain?.value||0,night=settings.environment?.night?.value||0
    let people=0,voicesPan=0,traffic=0,motorPan=0,pitch=1,cycle=0,cyclePan=0
    const rightX=cos(yaw),rightZ=sin(yaw)
    const panAt=(dx,dz)=>.85*(rightX*dx+rightZ*dz)/max(3,hypot(dx,dz))
    function listen(group){
      for(const {name,position,visible,userData,matrixWorld} of group.children){
        if(!visible)continue
        const car=userData.speed!==undefined,cart=name.endsWith(' Cart')
        if(!car&&!cart&&name!=='Walker')continue
        const dx=(group===scene?position.x:matrixWorld.elements[12])-x
        const dz=(group===scene?position.z:matrixWorld.elements[14])-z
        const volume=unit(1-hypot(dx,dz)/(car?60:cart?40:24))**2
        if(name==='Cyclist'){
          if(volume>cycle){cycle=volume*unit(userData.speed);cyclePan=panAt(dx,dz)}
        }else if(car&&volume>traffic){
          traffic=volume*(.55+.45*unit(userData.speed/5))
          motorPan=panAt(dx,dz)
          if(name==='E-scooter')pitch=.94+.075*userData.speed
          else pitch=(name==='Motorcycle'?1.09:name==='Taxi'?.86:.61)+.05*userData.speed
        }else if(!car&&volume>people){
          people=volume
          voicesPan=panAt(dx,dz)
        }
      }
    }
    listen(scene)
    if(shore?.visible)listen(shore)
    if(people>.14&&ctx.currentTime>nextConversation){
      const [text,gender]=conversations[conversationLine++%conversations.length]
      onConversation(text,gender)
      nextConversation=ctx.currentTime+(conversationLine%2?4.2:9+Math.random()*8)
    }
    let closest=68,temple
    for(const site of city.temples?.sites||[]){
      const d=hypot(site.x-x,site.z-z)
      if(d<closest){closest=d;temple=site}
    }
    if(temple&&ctx.currentTime>nextBell){
      voice('bell',false,.27*unit(1-closest/68)*(1-.62*night),panAt(temple.x-x,temple.z-z),.88+Math.random()*.28)
      nextBell=ctx.currentTime+12+Math.random()*19
    }
    // Same traveling wind front used by the grass and canopy shaders.
    const t=windClock.value,d=-.9*x+.44*z
    const gust=.5+.5*sin(d*.48-t*1.63+sin((x*.16+z*.21)*.7))
    mix('rain',.44*rain)
    mix('wind',.09+.12*gust+.012*v+.095*rain,.2*sin(.5*t))
    mix('birds',(.22-.09*urban+(grass ? .12 : 0))*(.75+.25*sin(.38*t))*(1-.9*night)*(1-.75*rain),.55*sin(.19*t+yaw))
    mix('urbanmarket',(.055*urban+.33*people)*(1-.6*night),.68*voicesPan)
    mix('traffic',.1*urban*(1-.5*night)+.035*traffic)
    mix('passing',.23*traffic,motorPan,pitch)
    mix('water',boat ? .36+.033*v : lake ? .19 : 0)
    mix('falls',.85*unit(1-fallsDistance/115)**2)
    mix('motor',mode==='scooter' ? .23+.014*v : 0,0,.94+.075*v)
    if(mode==='bike')mix('pedals',.43*unit(v/2),0,.63+.087*v)
    else mix('pedals',.16*cycle,cyclePan,1)
  }
  return {update,toggle,get muted(){return muted}}
}
