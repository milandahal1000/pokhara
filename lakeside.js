import * as T from './vendor/three.module.min.js'
import {pedestrians} from './avatar.js'
import {start,waterLevel} from './city.js'
import {batch} from './buildings.js'
import {createFoliage,windGLSL,windClock} from './foliage.js'

const iron=0x263337, brass=0xb69253, teak=0x884623
const dyes=[0x1757b4,0xf1e9ca,0xe7352b,0x099352,0xffbd13]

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

function flagMaterial() {
  const canvas=document.createElement('canvas')
  canvas.width=192;canvas.height=256
  const ctx=canvas.getContext('2d')
  ctx.fillStyle='#fff'
  ctx.fillRect(0,0,192,256)
  ctx.strokeStyle='#858279'
  ctx.lineWidth=3
  ctx.strokeRect(9,13,174,229)
  ctx.strokeRect(14,18,164,219)
  ctx.fillStyle='#96918b'
  for(let y=25;y<232;y+=8){
    for(let x=19;x<170;x+=6){
      if(Math.hypot(x-96,y-128)<40)continue
      ctx.fillRect(x,y,5,1)
      ctx.fillRect(x+2,y,Math.random()*3+1,1+Math.random()*6)
    }
  }
  for(let i=0;i<3;i++){
    ctx.beginPath();ctx.arc(96,128,21+7*i,0,2*Math.PI);ctx.stroke()
  }
  for(let i=0;i<12;i++){
    ctx.translate(96,128);ctx.rotate(Math.PI/6)
    ctx.fillRect(-1,-28,2,28)
    ctx.translate(-96,-128)
  }
  const ink=new T.CanvasTexture(canvas)
  ink.colorSpace=T.SRGBColorSpace
  const cloth=new T.MeshLambertMaterial({map:ink,vertexColors:true,side:T.DoubleSide,emissive:0x27170c})
  cloth.onBeforeCompile=shader=>{
    shader.uniforms.seconds=windClock
    shader.vertexShader=windGLSL+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float gust=gustAt((modelMatrix*vec4(position,1.)).xz);
      float flutter=sin(position.x*6.-seconds*3.8+uv.y*2.)*.07+sin(position.x*28.-seconds*6.+uv.y*3.)*.026;
      float sway=(1.-uv.y)*gust;
      transformed.xz+=sway*(windDirection*.14+vec2(0.,.07+flutter));
      transformed.y+=sway*(.055+flutter*.41);
    `)
  }
  return cloth
}

function flags(group,material,x,z,y,ex,ez,ey) {
  const pos=[],colors=[],uv=[],index=[],c=new T.Color()
  const count=Math.floor(Math.hypot(ex-x,ez-z)/.35)
  const at=t=>[x+t*(ex-x),y+(ey-y)*t-.75*Math.sin(t*Math.PI),z+t*(ez-z)]
  for(let i=0;i<count;i++){
    c.set(dyes[i%5]).multiplyScalar(.82+.2*Math.cos(i))
    const drop=.395+.045*Math.sin(i*36)
    for(let j=0;j<=4;j++)for(let k=0;k<=5;k++){
      const u=k/5,v=j/4
      const [a,b,d]=at((i+u*.92)/count)
      const m=pos.length/3
      pos.push(a+.04*v,b-drop*v,d+.032*Math.sin(8*u+i)*v)
      uv.push(u,1-v)
      colors.push(c.r,c.g,c.b)
      if(k&&j)index.push(m-7,m-6,m,m-7,m,m-1)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(index)
  geo.computeVertexNormals()
  const cloth=new T.Mesh(geo,material)
  cloth.castShadow=true
  group.add(cloth)
  const line=new T.BufferGeometry().setFromPoints(Array.from({length:32},(_,i)=>new T.Vector3(...at(i/31))))
  group.add(new T.Line(line,new T.LineBasicMaterial({color:iron})))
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

function boat(color,trim,material,rower) {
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
    box(0xb98443,.17,.399,0,.062,.065,3.14,.17)
    box(0xcd9d54,.45,.399,1.62,.23,.062,.65,.17)
  }
  finish()
  return group
}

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
  const fabric=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,fog:false})
  rig.add(new T.Mesh(canopy,fabric))
  const cord=new T.LineBasicMaterial({color:iron,fog:false,transparent:true,opacity:.5})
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
  pilot.finish(new T.MeshBasicMaterial({fog:false}))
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

export function lakeTraffic(group,noise){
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
    const o=boat([0xea432f,0x008aaa,0xfcb810,0x22724a][i%4],[0x1454b1,0xffbe17,0xc9391c,0x15b1c6][i%4],paint,i>=12)
    if(i<10)o.position.set(-10.2-.42*Math.sin(i),waterLevel,-10.8-2.75*(i%4)-18*Math.floor(i/4))
    else if(i<12)o.position.set(-11.6,waterLevel,1+(i-10)*8)
    o.rotation.order='YXZ'
    group.add(o)
    boats.push(o)
  }
  const flights=[
    [-109,-176,54,52,.14,.36,46],[-6,-192,47,64,.12,-2.85,58],[-153,12,70,48,-.14,1.27,54]
  ]
  const gliders=[paraglider(0xff4422),paraglider(0xffae09),paraglider(0x1175dc)]
  group.add(...gliders)
  return time=>{
    gliders.forEach((rig,i)=>{
      const t=follow(rig,time,flights[i])
      const [,,rx,rz,rate,,altitude]=flights[i]
      const speed=Math.abs(rate)*Math.hypot(rx*Math.sin(t),rz*Math.cos(t))
      rig.position.y=altitude-6*Math.sin(t)+2.5*Math.sin(2*t+i)
      rig.rotation.order='YXZ'
      rig.rotation.x=.08+rate*(6*Math.cos(t)-5*Math.cos(2*t+i))/speed
      rig.rotation.z=Math.atan(rx*rz*rate**3/(9.81*speed))+.09*Math.sin(3*t+i)
    })
    boats.forEach((o,i)=>{
      const t=time*(1.31+.05*(i%4))+i*1.61
      if(i<12)o.rotation.y=(i<10?1.19+.08*Math.sin(i):-.49)+.025*Math.sin(t*.42)
      else{
        follow(o,time,cruises[i-12])
        o.userData.paddle.rotation.set(.57*Math.cos(t*1.72),0,.89+.25*Math.sin(t*1.72))
      }
      o.position.y=waterLevel+.018*Math.sin(t)+.008*Math.sin(t*1.72)
      o.rotation.x=.009*Math.cos(t*.95)
      o.rotation.z=.038*Math.sin(t*.78)
    })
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

export function lakeside({stone_pavers,stone_normal,stone_rough,noise}) {
  const group=new T.Group()
  const trees=[],shrubs=[],grass=[],obstacles=[]
  const angle=start.yaw
  group.position.set(start.x,0,start.z)
  group.rotation.y=-angle
  function block(x,z,r) {
    obstacles.push([start.x+Math.cos(angle)*x-Math.sin(angle)*z,start.z+Math.cos(angle)*z+Math.sin(angle)*x,r])
  }
  const parts=batch(group)
  const {box,round}=parts
  const cloth=flagMaterial()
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
    shader.fragmentShader='uniform sampler2D grain;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      float patchiness=texture2D(grain,vMapUv/720.).r;
      float graininess=texture2D(grain,vMapUv/58.).r;
      float dirt=1.-smoothstep(.03,.68,min(vMapUv.x,4.5-vMapUv.x)+graininess*.24);
      diffuseColor.rgb*=vec3(1.27,1.4,1.58)*(.91+.52*patchiness+.19*graininess-.47*dirt);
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
  box(0xb5a690,-4.25,-.26,-4,.36,.74,113)
  box(0xd6c8ae,-4.25,.126,-4,.42,.08,113)
  for(let i=0;i<=56;i++){
    const z=i*2-60
    box(iron,-4.22,.554,z,.092,.96,.092)
    box(iron,-4.22,1.02,z,.124,.09,.124)
    box(iron,-4.22,.20,z,.155,.17,.155)
    if(i%7===0)lamp(parts,-4.17,z)
    block(-4.23,z,.32)
    if(i<56){
      block(-4.23,z+1,.32)
      box(0x978c78,-4.22,.147,z+1,.46,.098,1.988)
      for(const j of [.49,1.51]){
        box(iron,-4.22,.619,z+j,.025,.627,.032)
        box(brass,-4.22,.737,z+j,.047,.058,.048)
      }
    }
  }
  for(let i=0;i<3;i++)round(iron,-4.22,.35+i*.317,-4,i===2?.053:.025,112,i===2?.053:.025,0,Math.PI/2)
  for(const z of [-46,-18,10,38]){
    round(iron,5.28,2.69,z+4,.06,5.4,.06)
    flags(group,cloth,-4.17,z,4.28,5.28,z+4,5.34)
    block(5.28,z+4,.23)
  }
  flags(group,cloth,-4.17,-4,4.23,5.28,-14,5.08)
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
    block(4.9,z,.51)
    box(0x745648,4.9,.165,z,2,.33,4.6)
    for(let j=0;j<7;j++)box(0x947260,3.89,.19,z-1.956+j*.652,.086,.282,.638)
    box(0xceb794,4.9,.345,z,2.16,.105,4.72)
    box(0x78644c,3.852,.28,z,.057,.024,4.7)
    box(0x493826,4.9,.406,z,1.83,.03,4.41)
    for(let j=-2;j<=2;j++){
      shrubs.push([4.55,.4,z+j*.87,.85+.18*Math.cos(i+j)])
      grass.push([4.14,.4,z+j*.81,.55])
      for(let k=0;k<3;k++)grass.push([6.6+.7*k,0,z+j*1.9,.33+Math.sin(i*6+k)*.14])
      block(4.63,z+j*.89,.81)
    }
    bench(parts,4.52,z+4.8)
    for(let k=-1;k<=1;k++)block(4.52,z+4.8+k*.73,.44)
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
  const traffic=lakeTraffic(group,noise)
  const walkers=pedestrians(group,()=>0)
  const visitor=new T.Vector3()
  const onPromenade=x=>x>=-2.44 && x<=1.77
  const paths=[[-2.33,55],[-1.48,55.4],[1.22,122],[-2.24,128],[.96,77],[-1.63,15],[.68,149],[-.69,69]]
    .map(([x,offset],i)=>({x,z:36,dx:0,dz:-1,length:86,offset,speed:i<2?1.16:undefined}))
  const finish=new T.MeshStandardMaterial({roughness:.76})
  finish.onBeforeCompile=shader=>{
    shader.uniforms.grain={value:noise}
    shader.vertexShader='varying vec3 local;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      local=(instanceMatrix*vec4(position,1.)).xyz;
    `)
    shader.fragmentShader='uniform sampler2D grain; varying vec3 local;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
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
    `)
  }
  parts.finish(finish)
  group.add(createFoliage(trees,shrubs,grass))
  return {group,obstacles,animate(time,dt,player){
    if(!group.visible)return
    traffic(time)
    visitor.set(player.x,0,player.z)
    walkers(paths,time,dt,group.worldToLocal(visitor),onPromenade)
  }}
}
