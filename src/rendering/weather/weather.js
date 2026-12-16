import * as T from '../../../vendor/three.module.min.js'

const {sin,cos,PI}=Math
const {smoothstep,damp}=T.MathUtils
export function advance(settings,dt,immediate=false){
  if(settings.cycle)settings.hour=(settings.hour+dt/90)%24
  const altitude=sin((settings.hour-6)*PI/12)
  const env=settings.environment
  env.night.value=1-smoothstep(altitude,-.18,.2)
  env.twilight.value=1-smoothstep(Math.abs(altitude),.015,.42)
  for(const [name,target,rate] of [
    ['cloud',settings.weather==='clear'?0:settings.weather==='cloudy' ? .77:1,1.1],
    ['rain',Number(settings.weather==='rain'),1.4],
    ['wet',Number(settings.weather==='rain'),settings.weather==='rain' ? .7:.14]
  ])env[name].value=immediate?target:damp(env[name].value,target,rate,dt)
  return altitude
}

function rainfall(scene,env){
  const geometry=new T.BufferGeometry(),points=[]
  // Each pair shares a seed, so the two ends of the streak wrap together.
  for(let i=0;i<3200;i++){
    const x=Math.random()*30,y=Math.random()*16,z=Math.random()*30
    points.push(x,y,z,x,y,z)
  }
  geometry.setAttribute('position',new T.Float32BufferAttribute(points,3))
  const material=new T.ShaderMaterial({
    uniforms:{...env,seconds:{value:0}},depthWrite:false,transparent:true,
    vertexShader:`
      uniform float seconds;
      varying float alpha;
      void main(){
        float tail=float(gl_VertexID%2);
        vec3 delta=mod(position+vec3(-2.4,-14.,1.4)*seconds-cameraPosition,vec3(30.,16.,30.))-vec3(15.,8.,15.);
        delta+=vec3(.093,.49,-.044)*tail;
        alpha=(1.-smoothstep(10.,15.,length(delta)))*smoothstep(.65,2.6,length(delta))*(1.-.84*tail);
        gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+delta,1.);
      }`,
    fragmentShader:`
      uniform float rain,night;
      varying float alpha;
      void main(){gl_FragColor=vec4(.71,.85,1.,alpha*rain*(.40-.19*night));}`
  })
  const lines=new T.LineSegments(geometry,material)
  lines.frustumCulled=false
  scene.add(lines)
  return (time,count)=>{
    lines.visible=env.rain.value>.01
    geometry.setDrawRange(0,count*2)
    material.uniforms.seconds.value=time
  }
}

export function weather(scene,sun,sunDir,settings){
  const env=settings.environment,sky=new T.HemisphereLight(0xc4ddff,0xeac7ab)
  const drops=rainfall(scene,env)
  const warm=new T.Color(0xff9a56),moon=new T.Color(0x9ebcff),gray=new T.Color(0xc7d3de)
  const mist=new T.Color(0x8594a4),dusk=new T.Color(0xd5997b),dark=new T.Color(0x16233c)
  sky.layers.enable(1)
  sun.layers.enable(1)
  scene.add(sky)
  advance(settings,0,true)
  return (dt,time)=>{
    const h=advance(settings,dt),angle=(settings.hour-6)*PI/12
    const night=env.night.value,cloud=env.cloud.value,twilight=env.twilight.value
    const day=smoothstep(h,-.04,.42)
    sunDir.set(cos(angle),Math.max(.13,Math.abs(h)),.32*h-.47).normalize()
    sun.color.set(0xffe4be).lerp(warm,twilight).lerp(gray,cloud*.68).lerp(moon,night)
    sun.intensity=(.18+day*3.87)*(1-cloud*.83)+night*.22
    sky.color.set(0xc4ddff).lerp(warm,twilight*.52).lerp(gray,cloud*.72).lerp(moon,night)
    sky.groundColor.set(0xeac7ab).lerp(dark,night*.78)
    sky.intensity=(1.54+cloud*.39)*(1-night*.75)
    scene.fog.color.set(0x89a8bd).lerp(dusk,twilight*.6).lerp(mist,cloud).lerp(dark,night)
    scene.fog.density=1.6/settings.profile.range+cloud*.0017+env.rain.value*.0034
    drops(time,settings.profile.drops)
  }
}
