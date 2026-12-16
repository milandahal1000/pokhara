import * as T from '../../../vendor/three.module.min.js'
import {pedestrians} from '../../simulation/pedestrians/walkers.js'
import {start,waterLevel} from '../city.js'
import {batch} from '../../shared/batch.js'
import {flags} from './flags.js'
import {dock} from './dock.js'
import {createFoliage} from '../vegetation/foliage.js'

const iron=0x263337, brass=0xb69253, teak=0x884623

const cap=new T.ConeGeometry(.4,.26,8)
const glass=new T.CylinderGeometry(.274,.178,.61,8)
function lamp(parts,x,z) {
  for(const [y,r,h,c] of [[.12,.22,.24],[.42,.135,.58],[.72,.155,.08],
    [2,.066,2.7],[3.31,.115,.1],[3.47,.20,.17],[3.57,.28,.07],[4.19,.33,.06],
    [4.44,.055,.25],[3.12,.084,.06,brass],[.86,.095,.08,brass],[4.52,.069,.08,brass]]){
    parts.round(c||iron,x,y,z,r,h,r)
  }
  parts.add(cap,iron,x,4.32,z,1,1,1)
  parts.add(glass,0xfce7ae,x,3.875,z,1,1,1)
  for(const y of [3.47,3.54,4.2])parts.round(brass,x,y,z,y>4?.321:.225,.028,y>4?.321:.225)
  for(let i=0;i<8;i++) {
    const a=i*Math.PI/4
    parts.box(iron,x+.234*Math.sin(a),3.87,z+.234*Math.cos(a),.028,.63,.028,a,.16)
  }
}

function bench({box,round},x,z) {
  for(let i=-1;i<=1;i++) {
    box(teak,x+i*.165,.49,z,.154,.074,2.04)
    box(teak,x+.26+i*.028,.81+i*.145,z,.07,.13,2.04,0,0,-.18)
  }
  for(let side of [-.79,.79]){
    for(let i of [-1,1])box(iron,x+.165*i,.23,z+side,.07,.46,.084,0,0,.16*i)
    box(iron,x,.42,z+side,.51,.07,.09)
    box(iron,x+.28,.72,z+side,.055,.67,.07,0,0,-.18)
    box(iron,x,.71,z+side,.53,.05,.066)
    box(iron,x-.19,.6,z+side,.05,.21,.07)
    for(let i=-1;i<=1;i++){
      round(0x6e5948,x+.213+i*.028,.81+i*.145,z+side,.016,.025,.016,0,0,Math.PI/2)
      round(0x6e5948,x+i*.165,.527,z+side,.016,.012,.016)
    }
  }
}

function debris(group) {
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute([
    0,.04,-.62, -.34,.06,-.28, -.35,.0,.15, 0,.17,.64, .38,.09,.15, .28,.035,-.32, 0,.09,0
  ],3))
  geo.setIndex([0,1,6,1,2,6,2,3,6,3,4,6,4,5,6,5,0,6])
  geo.computeVertexNormals()
  const material=new T.MeshLambertMaterial({side:T.DoubleSide})
  const mesh=new T.InstancedMesh(geo,material,1250)
  const pose=new T.Object3D(),color=new T.Color()
  const hues=[0xaf6726,0xd1a53c,0x68622e,0x634022,0x9b7d32,0x806432]
  const random=i=>Math.abs(Math.sin(i*96.13+3.7)*84266)%1
  for(let i=0;i<mesh.count;i++){
    const side=i%2?1:-1
    const x=side*(3.96-3.64*random(i)**3)
    const z=-57+108*random(i+1311)
    const size=.046+.079*random(i+3122)
    pose.position.set(x,.002,z)
    pose.rotation.y=random(i+2910)*Math.PI*2
    pose.scale.set(size*.84,size*.55,size)
    pose.updateMatrix()
    mesh.setMatrixAt(i,pose.matrix)
    mesh.setColorAt(i,color.set(hues[i%hues.length]))
  }
  mesh.receiveShadow=true
  group.add(mesh)
}

const signX=dock.inner-1.15,signZ=dock.center-dock.halfWidth-2.4
function boardingPier(group,{box,round,add},ring,stripe){
  const {inner,outer,center,halfWidth,bays}=dock
  const length=inner-outer,mid=(inner+outer)/2,width=2*halfWidth
  for(const offset of [-1.69,0,1.69])box(0x573827,mid,-.185,center+offset,length,.25,.18)
  const count=Math.ceil(length/.23),step=length/count
  for(let i=0;i<count;i++){
    const x=inner-(i+.5)*step
    box([0xb87c4f,0xae7147,0x945937,0xbc875c,0x9d6240][i%5],x,-.047,center,step-.009,.094,width)
    for(const s of [-1,1])round(iron,x,.002,center+s*1.69,.018,.006,.018)
  }
  function piling(x,z){
    round(0x684631,x,-.16,z,.103,2.42,.103)
    round(iron,x,1.05,z,.116,.062,.116)
    for(const y of [.52,.94])for(let i=-1;i<=1;i++)round(0xd7ae70,x,y+.037*i,z,.116,.035,.116)
  }
  function ropes(x,z,span,yaw){
    const step=span/8
    const dip=i=>.13*(1-(i-4)**2/16)
    for(const h of [.52,.94])for(let i=0;i<8;i++){
      const t=(i+.5)*step,rise=dip(i)-dip(i+1)
      round(0xd7ae70,x+t*Math.cos(yaw),h-dip(i)+rise/2,z-t*Math.sin(yaw),.022,
        Math.hypot(step,rise)+.005,.022,yaw,0,Math.atan2(-step,rise))
    }
  }
  const end=outer+.13,railStart=inner-.36,span=(railStart-bays)/2
  for(const s of [-1,1]){
    const z=center+s*(halfWidth-.12)
    box(0x6b4029,mid,.038,z,length,.076,.16)
    box(0xe9b248,(bays+end)/2,.079,z,bays-end,.008,.125)
    for(const x of [end,bays,bays+span,railStart])piling(x,z)
    for(const x of [bays,bays+span])ropes(x,z,span,0)
    ropes(end,center,halfWidth-.12,-s*Math.PI/2)
    add(ring,0x282626,bays-1.35,-.217,z+s*.16,1,1,1)
  }
  piling(end,center)
  box(0x6b4029,end,.04,center,.16,.08,width)
  const buoyZ=center-halfWidth+.25
  add(ring,0xff571b,bays+span,.61,buoyZ,1.45,1.45,1)
  for(let i=0;i<4;i++)add(stripe,0xfff3d9,bays+span,.61,buoyZ,1.45,1.45,1,0,0,i*Math.PI/2)

  // Angle the sign toward the approach along the promenade.
  const x=signX,z=signZ,yaw=.54
  for(const s of [-1,1])box(teak,x+s*Math.cos(yaw)-.08*Math.sin(yaw),.62,z-s*Math.sin(yaw)-.08*Math.cos(yaw),.14,3.1,.14,yaw)
  box(teak,x,1.86,z,2.69,1.13,.136,yaw)
  box(0x5a3223,x,2.46,z,2.8,.09,.26,yaw)
  if(typeof document==='undefined')return
  const canvas=document.createElement('canvas')
  canvas.width=1024;canvas.height=400
  const pen=canvas.getContext('2d')
  pen.fillStyle='#08404c';pen.fillRect(0,0,1024,400)
  pen.lineWidth=6;pen.strokeStyle='#f9c362';pen.strokeRect(16,16,992,368)
  pen.textAlign='center'
  pen.fillStyle='#ffd078';pen.font='bold 77px sans-serif';pen.fillText('PHEWA LAKE',512,141)
  pen.fillStyle='#fff5d6';pen.font='bold 140px sans-serif';pen.fillText('BOATING',615,311,694)
  pen.strokeStyle='#ffd078';pen.lineWidth=28;pen.lineJoin='round'
  pen.beginPath();pen.moveTo(153,198);pen.lineTo(84,262);pen.lineTo(153,326)
  pen.moveTo(84,262);pen.lineTo(225,262);pen.stroke()
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  const sign=new T.Mesh(new T.PlaneGeometry(2.56,1),new T.MeshLambertMaterial({map,emissiveMap:map,emissive:0x999999}))
  sign.position.set(x+.075*Math.sin(yaw),1.86,z+.075*Math.cos(yaw))
  sign.rotation.y=yaw
  group.add(sign)
}

function jetty(group,parts){
  const {box,round,add}=parts
  const posts=[]
  const fender=new T.TorusGeometry(.21,.067,6,18)
  const stripe=new T.TorusGeometry(.21,.07,6,4,Math.PI*.17)
  boardingPier(group,parts,fender,stripe)
  for(const [z,length] of [[-41.5,19],[-22,20],[3,20]]){
    for(const x of [-4.63,-5.88])box(0x543c2a,x,-.31,z,.18,.24,length)
    const n=Math.ceil(length/.23)
    for(let i=0;i<n;i++){
      const a=z-length/2+(i+.5)*length/n
      box([0x9b6244,0x996542,0xb57c55][i%3],-5.26,-.198,a,1.8,.106,length/n-.011)
      if(i%12!==3||Math.abs(a-dock.center)<dock.halfWidth+.3)continue
      posts.push(a)
      round(0x744730,-5.94,-.25,a,.105,1.29,.105)
      round(iron,-5.94,.34,a,.115,.085,.115)
      for(let j=0;j<3;j++)round(0xb99567,-5.94,.12+j*.04,a,.124,.036,.124)
      add(fender,0x292624,-6.16,-.29,a,.9,.9,1,Math.PI/2)
      if(i===15){
        round(iron,-5.94,.51,a,.043,.97,.043)
        add(fender,0xf46525,-5.84,.78,a,1.25,1.25,1,-Math.PI/2)
        for(let j=0;j<4;j++)add(stripe,0xfff0da,-5.84,.78,a,1.25,1.25,1,-Math.PI/2,0,j*Math.PI/2)
      }
    }
  }
  return posts
}

// One set of line segments ties the rocking hulls to the nearest bollards.
// Remove that boat's rope as soon as it moves into the player's rowing rig.
function moorings(group,boats,posts){
  const segments=8,geo=new T.BufferGeometry(),end=new T.Vector3(),anchors=new Map()
  const coords=new T.BufferAttribute(new Float32Array(boats.length*segments*6),3)
  coords.setUsage(T.DynamicDrawUsage)
  geo.setAttribute('position',coords)
  const ropes=new T.LineSegments(geo,new T.LineBasicMaterial({color:0xab8956}))
  ropes.frustumCulled=false
  group.add(ropes)
  return ()=>{
    let count=0
    for(const boat of boats){
      if(boat.parent!==group)continue
      end.set(0,.67,boat.rotation.y>0?2.88:-2.88).applyQuaternion(boat.quaternion).add(boat.position)
      if(!anchors.has(boat))anchors.set(boat,posts.reduce((a,b)=>Math.abs(b-end.z)<Math.abs(a-end.z)?b:a))
      const post=anchors.get(boat)
      for(let j=0;j<segments*2;j++){
        const t=Math.ceil(j*.5)/segments
        coords.setXYZ(count++,end.x+(-5.94-end.x)*t,end.y+(.18-end.y)*t-.75*t*(1-t),end.z+(post-end.z)*t)
      }
    }
    geo.setDrawRange(0,count)
    coords.needsUpdate=true
  }
}

function boat(color,trim,material,rower,covered) {
  const group=new T.Group()
  group.name='boat'
  const {box,round,finish}=batch(group)
  const points=[],colors=[]
  const section=(t,s)=>{
    const w=s*.81*(1-Math.abs(t)**2.45), h=.44+.24*t**4, z=3*t
    // The continuous interior deck stays above the lake through the full roll and pitch.
    return [[0,-.24,z],[w*.57,-.17,z],[w*.73,.03,z],[w*.94,h-.1,z],
      [w,h,z],[w,h+.065,z],[w*.87,h+.065,z],[w*.87,h,z],[w*.62,.105,z],[0,.105,z]]
  }
  const paint=[0x483930,0x333938,color,0xffedc6,trim,trim,trim,color,teak].map(c=>new T.Color(c))
  for(const s of [-1,1]){
    let a=section(-1,s)
    for(let i=1;i<=24;i++){
      const b=section(i/12-1,s)
      for(let j=0;j<paint.length;j++){
        const c=paint[j]
        for(const p of [a[j],a[j+1],b[j],b[j],a[j+1],b[j+1]]){
          points.push(...p)
          colors.push(c.r,c.g,c.b)
        }
      }
      a=b
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.computeVertexNormals()
  const hull=new T.Mesh(geo,material)
  hull.castShadow=hull.receiveShadow=true
  group.add(hull)
  for(let j=-2;j<=2;j++){
    box(trim,0,.327,j*.91,1.25-.09*j*j,.068,.29)
    box(0x603623,j*.16,.111,0,.012,.01,4.95-.35*j*j)
  }
  if(rower){
    if(covered){
      for(const x of [-.63,.63])for(const z of [-1.17,1.17]){
        round(iron,x,1.05,z,.024,1.32,.024)
        box(iron,x,1.67,0,.046,.06,2.7)
      }
      for(const side of [-1,1]){
        box(color,side*.38,1.78,0,.81,.052,2.8,0,0,-side*.24)
        box(trim,side*.76,1.61,0,.06,.19,2.8)
      }
    }
    for(const z of [-.91,.91]){
      round(z<0?0xd74620:0xe89921,0,.69,z,.21,.58,.21)
      round(0xa86242,0,1.092,z,.123,.24,.123)
      round(z<0?0xf2d6aa:iron,0,1.22,z,.164,.084,.164)
    }
    const paddle=group.userData.paddle=new T.Group()
    const oar=batch(paddle)
    oar.box(0xdbad62,0,-.27,0,.064,1.96,.064)
    oar.box(0xc28940,0,-1.32,0,.067,.52,.215)
    oar.finish()
    paddle.position.set(.57,.81,-.91)
    group.add(paddle)
  }else{
    box(0xb98443,.41,.399,0,.062,.065,3.14,.02)
    box(0xcd9d54,.44,.399,1.62,.23,.062,.65,.02)
  }
  finish()
  return group
}

const fabric=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,fog:false})
const cord=new T.LineBasicMaterial({color:iron,fog:false,transparent:true,opacity:.5})
const pilotCloth=new T.MeshBasicMaterial({fog:false})

function paraglider(color) {
  const rig=new T.Group()
  rig.name='paraglider'
  const canopy=new T.PlaneGeometry(1,1,64,12)
  const pos=canopy.attributes.position
  const tint=[],lines=[]
  for(let i=0;i<pos.count;i++){
    const t=pos.getX(i)*2,v=pos.getY(i)*2
    const x=Math.sin(t*1.24)*5.9
    const cell=Math.cos(t*32*Math.PI)
    const height=5.6*Math.cos(t*1.24)-.52*v*v+.059*cell
    pos.setXYZ(i,x,height,v*(1.65-.78*t*t)-.92*t*t)
    const c=new T.Color(Math.abs(t)>.93?0x214164:v>.51-.7*t*t||Math.abs(t)>.84?0xffefc7:color)
    c.multiplyScalar(.86+.11*cell+.16*v-.17*t*t)
    tint.push(c.r,c.g,c.b)
    if(v===0 && Number.isInteger(t*4))lines.push(x,height,-.92*t*t,Math.sign(t)*.23,-.72,0)
  }
  canopy.setAttribute('color',new T.Float32BufferAttribute(tint,3))
  rig.add(new T.Mesh(canopy,fabric))
  const wires=new T.BufferGeometry()
  wires.setAttribute('position',new T.Float32BufferAttribute(lines,3))
  rig.add(new T.LineSegments(wires,cord))
  const pilot=batch(rig)
  pilot.box(iron,0,-1.06,0,.56,1.1,.52,0,-.46)
  pilot.box(0xffd661,0,-.48,-.21,.35,.37,.35)
  for(const s of [-1,1]){
    pilot.box(iron,.22*s,-.73,0,.12,.17,.59,0,-.81)
    pilot.box(iron,.16*s,-1.55,.57,.21,.26,1,0,.38)
  }
  pilot.finish(pilotCloth)
  return rig
}

// Elliptical tracks give a continuous heading from their tangent, including at each turn.
function follow(obj,time,[x,z,rx,rz,rate,phase]){
  const t=time*rate+phase, c=Math.cos(t), s=Math.sin(t)
  obj.position.x=x+rx*c
  obj.position.z=z+rz*s
  obj.rotation.y=Math.atan2(-rx*s*rate,rz*c*rate)
  return t
}

export function paragliders(group,flights,settings){
  const gliders=flights.map((_,i)=>paraglider([0xff4422,0xffae09,0x1175dc][i]))
  group.add(...gliders)
  return time=>gliders.forEach((rig,i)=>{
    const t=follow(rig,time,flights[i])
    const [,,rx,rz,rate,,altitude]=flights[i]
    const speed=Math.abs(rate)*Math.hypot(rx*Math.sin(t),rz*Math.cos(t))
    rig.position.y=altitude-6*Math.sin(t)+2.5*Math.sin(2*t+i)
    rig.rotation.order='YXZ'
    rig.rotation.x=.08+rate*(6*Math.cos(t)-5*Math.cos(2*t+i))/speed
    rig.rotation.z=Math.atan(rx*rz*rate**3/(9.81*speed))+.09*Math.sin(3*t+i)
    rig.visible=!(settings?.environment?.night?.value>.65||settings?.environment?.rain?.value>.6)
  })
}

export function lakeTraffic(group,noise,settings,posts){
  const paint=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.56})
  paint.onBeforeCompile=shader=>{
    shader.uniforms.grain={value:noise}
    shader.vertexShader='varying vec3 hull;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      hull=position;
    `)
    shader.fragmentShader='uniform sampler2D grain; varying vec3 hull;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float weather=texture2D(grain,hull.zy*.047).r;
      float wood=texture2D(grain,vec2(hull.z*.044,hull.y*.86+weather*.027)).r;
      diffuseColor.rgb*=(.54+.6*wood+.27*weather)*(.6+.4*smoothstep(.012,.13,hull.y));
    `)
  }
  const cruises=[
    [-65,-27,28,47,.035,.9],[-112,-110,23,38,-.048,.2],
    [-42,-137,16,44,.04,2.9],[-75,50,19,27,.049,1.5]
  ]
  const boats=[]
  for(let i=0;i<12+cruises.length;i++){
    const o=boat([0xea432f,0x008aaa,0xfcb810,0x22724a][i%4],[0x1454b1,0xffbe17,0xc9391c,0x15b1c6][i%4],paint,i>=12,i===12||i===14)
    if(i<10)o.position.set(-10.2-.42*Math.sin(i),waterLevel,-10.8-2.75*(i%4)-18*Math.floor(i/4))
    else if(i<12)o.position.set(-11.6,waterLevel,i===10?-1:9)
    o.rotation.order='YXZ'
    group.add(o)
    boats.push(o)
  }
  const ropes=posts&&moorings(group,boats.slice(0,12),posts)
  const fly=paragliders(group,[
    [-109,-176,54,52,.14,.36,46],[-6,-192,47,64,.12,-2.85,58],[-153,12,70,48,-.14,1.27,54]
  ],settings)
  const delays=cruises.map(()=>0)
  let previous=0
  return (time,rider)=>{
    const dt=time-previous
    previous=time
    fly(time)
    boats.forEach((o,i)=>{
      if(o.parent!==group)return
      const t=time*(1.31+.05*(i%4))+i*1.61
      if(i<12)o.rotation.y=(i<10?1.19+.08*Math.sin(i):-.49)+.025*Math.sin(t*.42)
      else{
        const j=i-12
        if(rider){
          const d=Math.hypot(o.position.x-rider.x,o.position.z-rider.z)
          delays[j]+=dt*(1-T.MathUtils.smoothstep(d,6.5,12))
        }
        follow(o,time-delays[j],cruises[j])
        o.userData.paddle.rotation.set(.57*Math.cos(t*1.72),0,.89+.25*Math.sin(t*1.72))
      }
      o.position.y=waterLevel+.018*Math.sin(t)+.008*Math.sin(t*1.72)
      o.rotation.x=.009*Math.cos(t*.95)
      o.rotation.z=.038*Math.sin(t*.78)
    })
    ropes?.()
  }
}

const rock=new T.DodecahedronGeometry(1,0)
export function lakeBank(district,outline,grass,shrubs,elevation) {
  const center=district.userData.center
  const parts=batch(district)
  for(let i=0,j=outline.length-2;i<outline.length;j=i,i+=2){
    const x=outline[j], z=outline[j+1]
    const dx=outline[i]-x, dz=outline[i+1]-z
    const length=Math.hypot(dx,dz)
    if(!length || Math.hypot(x-center.x,z-center.z)>length+140)continue
    for(let t=0;t<length;t+=.48){
      const a=x+dx*t/length,b=z+dz*t/length
      if(Math.hypot(a-center.x,b-center.z)>140)continue
      const y=elevation(a,b), seed=a*13+b*7
      const size=.54+.18*Math.sin(seed)
      // The engineered promenade already has a wall and planted beds.
      const along=(b-start.z)*Math.cos(start.yaw)-(a-start.x)*Math.sin(start.yaw)
      if(along>-61 && along<53 && Math.abs(a-start.x)<35)continue
      parts.add(rock,Math.cos(seed)>.2?0x7a7669:0x625b54,a,y-.33,b,size,.36+size*.25,.49,seed,.37,seed*.7)
      const offset=.32+.57*(1+Math.sin(seed*2))
      const u=a+dz*offset/length,v=b-dx*offset/length
      grass.push([u,elevation(u,v),v,.22+size*.41+.16*Math.cos(t)])
      if(Math.sin(seed*5)>.94)shrubs.push([u,y,v,size*1.42])
    }
  }
  parts.finish()
}

export function lakeside({stone_pavers,stone_normal,stone_rough,noise},settings) {
  const group=new T.Group()
  const trees=[],shrubs=[],grass=[],obstacles=[]
  const angle=start.yaw,c=Math.cos(angle),s=Math.sin(angle)
  group.position.set(start.x,0,start.z)
  group.rotation.y=-angle
  function block(x,z,r,halfLength) {
    const prop=[start.x+c*x-s*z,start.z+c*z+s*x,r]
    if(halfLength)prop.push(halfLength,-s,c)
    obstacles.push(prop)
  }
  const parts=batch(group)
  const {box,round}=parts
  const posts=jetty(group,parts)
  const night=settings?.environment?.night||{value:0},wet=settings?.environment?.wet||{value:0}
  debris(group)
  const ground=new T.PlaneGeometry(10.5,113)
  const uv=ground.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*4.5,uv.getY(i)*48.4)
  const stone=new T.MeshStandardMaterial({
    map:stone_pavers,normalMap:stone_normal,normalScale:new T.Vector2(1.12,1.12),
    roughnessMap:stone_rough,roughness:.83
  })
  stone.onBeforeCompile=shader=>{
    shader.uniforms.grain={value:noise}
    shader.uniforms.night=night
    shader.uniforms.wet=wet
    shader.fragmentShader='uniform sampler2D grain; uniform float night,wet;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      float patchiness=texture2D(grain,vMapUv/720.).r;
      float graininess=texture2D(grain,vMapUv/58.).r;
      float dirt=1.-smoothstep(.03,.68,min(vMapUv.x,4.5-vMapUv.x)+graininess*.24);
      vec2 path=(vMapUv/vec2(4.5,48.4)-.5)*vec2(10.5,-113.)+vec2(1.,-4.);
      vec2 toLamp=vec2(path.x+4.17,mod(path.y+67.,14.)-7.);
      float pool=exp(-.067*dot(toLamp,toLamp));
      float damp=wet*smoothstep(.19,.54,patchiness+.12*graininess);
      diffuseColor.rgb*=vec3(1.27,1.4,1.58)*(.91+.52*patchiness+.19*graininess-.47*dirt)*(1.-.26*damp);
      totalEmissiveRadiance+=night*pool*diffuseColor.rgb*vec3(2.9,1.29,.4);
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=mix(roughnessFactor,.25,damp);
    `)
  }
  const path=new T.Mesh(ground,stone)
  path.rotation.x=-Math.PI/2
  path.position.set(1,-.003,-4)
  path.receiveShadow=true
  group.add(path)
  for(const x of [-3.89,3.51]){
    box(0x807462,x,.002,-4,.21,.014,113)
    for(let i=0;i<113;i++){
      box(0xb09d80,x,.009,i-60,.18,.014,.985)
    }
  }
  const from=dock.center-dock.halfWidth,to=dock.center+dock.halfWidth
  for(const [a,b] of [[-60.5,from],[to,52.5]]){
    const z=(a+b)/2
    block(-4.23,z,.23,(b-a)/2)
    box(0xb5a690,-4.25,-.26,z,.36,.74,b-a)
    box(0xd6c8ae,-4.25,.126,z,.42,.08,b-a)
    for(let i=0;i<3;i++)round(iron,-4.22,.35+i*.317,z,i===2?.053:.025,b-a,i===2?.053:.025,0,Math.PI/2)
  }
  for(let i=0;i<=56;i++){
    const z=i*2-60
    if(z>from&&z<to)continue
    box(iron,-4.22,.554,z,.092,.96,.092)
    box(iron,-4.22,1.02,z,.124,.09,.124)
    box(iron,-4.22,.20,z,.155,.17,.155)
    if(i%7===0)lamp(parts,-4.17,z)
    if(i<56&&z!==from){
      box(0x978c78,-4.22,.147,z+1,.46,.098,1.988)
      for(const j of [.49,1.51]){
        box(iron,-4.22,.619,z+j,.025,.627,.032)
        box(brass,-4.22,.737,z+j,.047,.058,.048)
      }
    }
  }
  for(const z of [-46,-18,10,38]){
    round(iron,5.28,2.69,z+4,.06,5.4,.06)
    flags(group,-4.17,z,4.28,5.28,z+4,5.34)
    block(5.28,z+4,.23)
  }
  flags(group,-4.17,-4,4.23,5.28,-14,5.08)
  for(const z of [-45,-28,2.05,20.5,39]){
    const x=-3.49
    trees.push([x,.18,z,z===2.05?8.7:7.1+Math.sin(z)])
    block(x,z,.78)
    round(0x8c7660,x,.17,z,.71,.34,.71)
    round(0x594734,x,.25,z,.72,.041,.72)
    round(0x74604c,x,.08,z,.73,.045,.73)
    round(0xc6b49b,x,.35,z,.765,.09,.765)
    round(0x412e21,x,.4,z,.66,.025,.66)
    for(let j=0;j<7;j++)grass.push([x+.48*Math.cos(j),.41,z+.48*Math.sin(j),.29+.09*Math.cos(j)])
  }
  for(let i=0;i<12;i++){
    const z=-55+i*9.6
    trees.push([4.9,.12,z,8+Math.sin(i*3.7)*1.65])
    block(4.9,z,1.08,2.36)
    box(0x745648,4.9,.165,z,2,.33,4.6)
    for(let j=0;j<7;j++)box(0x947260,3.89,.19,z-1.956+j*.652,.086,.282,.638)
    box(0xceb794,4.9,.345,z,2.16,.105,4.72)
    box(0x78644c,3.852,.28,z,.057,.024,4.7)
    box(0x493826,4.9,.406,z,1.83,.03,4.41)
    for(let j=-2;j<=2;j++){
      shrubs.push([4.55,.4,z+j*.87,.85+.18*Math.cos(i+j)])
      grass.push([4.14,.4,z+j*.81,.55])
      for(let k=0;k<3;k++)grass.push([6.6+.7*k,0,z+j*1.9,.33+Math.sin(i*6+k)*.14])
    }
    bench(parts,4.52,z+4.8)
    block(4.56,z+4.8,.30,1.02)
    if(i%2===0) {
      round(0x3c5552,4.48,.43,z+6.55,.32,.86,.32)
      round(iron,4.48,.87,z+6.55,.35,.1,.35)
      block(4.48,z+6.55,.4)
    }
  }
  for(let j=0;j<16;j++) {
    const z=-65-j*4
    const x=8.4+Math.sin(j)*1.2
    trees.push([x,0,z,6+2*Math.cos(j*4)])
    block(x,z,.36)
    shrubs.push([x-.9,0,z,1.45])
  }
  const traffic=lakeTraffic(group,noise,settings,posts)
  const walkers=pedestrians(group,()=>0,settings)
  const visitor=new T.Vector3()
  const localWheels=[new T.Vector3(),new T.Vector3()]
  const onPromenade=x=>x>=-2.44 && x<=1.77
  // Stagger both directions along the promenade, with pauses near the boats and food stalls.
  const paths=[
    [-2.22,128], [1.22,52,36-dock.center], [-.57,77], [-1.63,15], [.68,149], [.46,65],
    [-2.24,31,54], [-.44,120], [1.28,5], [-1.34,96], [-1.64,41], [.92,135], [-2.12,82],
    [-.67,8], [.36,91], [.74,157], [-2.17,114], [-.32,27]
  ].map(([x,offset,at])=>({x,z:36,dx:0,dz:-1,length:86,offset,stop:at&&{at,side:Math.sign(x)}}))
  const finish=new T.MeshStandardMaterial({roughness:.76})
  finish.onBeforeCompile=shader=>{
    shader.uniforms.grain={value:noise}
    shader.vertexShader='varying vec3 local;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      local=(instanceMatrix*vec4(position,1.)).xyz;
    `)
    shader.uniforms.night=night
    shader.fragmentShader='uniform sampler2D grain; uniform float night; varying vec3 local;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 uv=local.zy+local.xx;
      float m=texture2D(grain,uv*.04).r;
      float g=texture2D(grain,uv*.55).r;
      if(diffuseColor.r>diffuseColor.g*2.){
        float wood=texture2D(grain,vec2(local.z*.026,local.y*.88+local.x*.94+m*.016)).r;
        diffuseColor.rgb*=.51+.57*wood+.24*g;
      }else{
        diffuseColor.rgb*=.63+.43*g+.25*m;
      }
      diffuseColor.rgb*=.6+.4*smoothstep(0.,.28,local.y);
      if(local.y>3.56&&local.y<4.19&&local.x< -3.8&&diffuseColor.r>.56){
        totalEmissiveRadiance+=night*vec3(6.,2.75,.63);
      }
    `)
  }
  parts.finish(finish)
  group.add(createFoliage(trees,shrubs,grass))
  const trunks=trees.map(([x,y,z,h])=>{
    const p=group.localToWorld(new T.Vector3(x,y,z))
    return [p.x,p.y,p.z,h]
  })
  const sign=group.localToWorld(new T.Vector3(signX,1.86,signZ))
  return {group,obstacles,trunks,sign,animate(time,dt,player,wheels){
    if(!group.visible)return
    group.worldToLocal(visitor.set(player.x,0,player.z))
    traffic(time,player.boating?visitor:null)
    if(wheels)for(let i=0;i<wheels.length;i++)group.worldToLocal(localWheels[i].copy(wheels[i]))
    walkers(paths,time,dt,visitor,onPromenade,null,wheels&&localWheels)
  }}
}
