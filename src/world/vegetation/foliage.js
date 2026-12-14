import * as THREE from '../../../vendor/three.module.min.js'
import {waterLevel} from '../city.js'

const {sin, cos, PI} = Math
const tau = PI*2
const up = new THREE.Vector3(0,1,0)
export const windClock = {value:0}
const materials = {}

export function wind(time) {
  windClock.value = time
}

// A moving front shared by the canopy, meadow, flags and airborne leaves.
export const windGLSL = `
  uniform float seconds;
  const vec2 windDirection=vec2(-.9,.44);
  float gustAt(vec2 p){
    float d=dot(p,windDirection);
    float front=sin(d*.48-seconds*1.63+sin(dot(p,vec2(.16,.21))*.7));
    float eddy=sin(d*1.12-seconds*3.1+p.y*.44);
    return .1+.9*smoothstep(-.95,.88,front*.73+eddy*.27);
  }
`

function canvasMap(draw) {
  const canvas = document.createElement("canvas")
  canvas.width = canvas.height = 512
  draw(canvas.getContext("2d"), Math.random)
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  return map
}

function bark(ctx, rand) {
  ctx.fillStyle = "#695e4e"
  ctx.fillRect(0,0,512,512)
  for(let i=0; i<3400; i++){
    const x = rand()*512, y = rand()*560-24
    const length = 6+rand()*67
    ctx.beginPath()
    ctx.moveTo(x,y)
    for(let j=1; j<=6; j++){
      const v = y+j*length/6
      ctx.lineTo(x + sin(v*.08+x*.03)*3 + rand()*2, v)
    }
    ctx.lineWidth = rand()**2*5+.4
    ctx.strokeStyle = rand()<.45 ? "#2d21185e" : "#edd3a938"
    ctx.stroke()
  }
  for(let i=0; i<22000; i++){
    ctx.fillStyle = rand()<.5 ? "#100d0655" : "#ebeddb6b"
    ctx.fillRect(rand()*512,rand()*512,rand()*3,rand()*4)
  }
}

function meadow(ctx,rand) {
  for(let i=0; i<82; i++){
    const x = rand()*246+133, bend = (x-256)*(.46+rand()*.64)
    const y = 480 - (1-Math.abs(x-256)/275)*(160+rand()*295)
    const gradient = ctx.createLinearGradient(x,512,x+bend,y)
    gradient.addColorStop(0,"#17230d")
    gradient.addColorStop(.58,`hsl(${75+rand()*30} 47% ${22+rand()*18}%)`)
    gradient.addColorStop(1,rand()<.18 ? "#d9b75c" : "#b9d064")
    ctx.fillStyle = gradient
    ctx.beginPath()
    ctx.moveTo(x-3,512)
    ctx.quadraticCurveTo(x,y-15,x+bend,y)
    ctx.quadraticCurveTo(x+10,y-12,x+3,512)
    ctx.fill()
    if(i%14===0 && y<250){
      ctx.fillStyle = "#dcc782"
      ctx.beginPath()
      ctx.ellipse(x+bend,y,3,26,-bend*.005,0,tau)
      ctx.fill()
    }
  }
}

function azalea(ctx,rand) {
  function leaf(x,y,a,size,color,vein) {
    ctx.save()
    ctx.translate(x,y)
    ctx.rotate(a)
    ctx.scale(size,size)
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.moveTo(0,0)
    ctx.bezierCurveTo(-.45,-.34,-.28,-.77,0,-1)
    ctx.bezierCurveTo(.31,-.84,.36,-.31,0,0)
    ctx.fill()
    ctx.fillStyle = vein
    ctx.beginPath()
    ctx.moveTo(0,0)
    ctx.bezierCurveTo(.31,-.84,.36,-.31,0,0)
    ctx.fill()
    ctx.restore()
  }
  for(let i=0; i<45; i++){
    const x = 64+rand()*384
    const height = (1-Math.abs(x-256)/480)*(210+rand()*210)
    const dx = x-256
    const tone = rand()*14
    const stem = new Path2D()
    stem.moveTo(256,514)
    for(let j=1; j<=13; j++){
      const t = j/13
      const u = 256+dx*t+sin(t*5+i)*16, v = 513-height*t
      stem.lineTo(u,v)
      for(const sign of [-1,1]){
        const light = 8+tone+14*t+rand()*9
        leaf(u,v,dx*.002+sign*(.48+rand()*1.12),23+rand()*30,
          `hsl(${82+rand()*28} 53% ${light}%)`,"#1215064d")
      }
    }
    ctx.lineWidth = 2.5
    ctx.strokeStyle = "#5a4a2c"
    ctx.stroke(stem)
    if(i%3!==0)continue
    for(let j=0; j<6; j++){
      const u = x+rand()*48-24, v = 501-height+rand()*40-20
      const scale = 13+rand()*11, hue = rand()*26+327
      for(let k=0; k<5; k++)leaf(u,v,k*tau/5+j,scale,
        `hsl(${hue} 90% ${47+rand()*28}%)`,"#ffccaa44")
      ctx.fillStyle = "#ffe581"
      ctx.fillRect(u-2,v-2,4,4)
    }
  }
}

// Bend only the tips, with the same gust and small ripples in the shadow pass.
function breeze(shader) {
  shader.uniforms.seconds = windClock
  shader.vertexShader = windGLSL+shader.vertexShader.replace("#include <begin_vertex>",`
    #include <begin_vertex>
    vec3 p=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
    float gust=gustAt(p.xz);
    float ripple=sin(seconds*5.57+p.z*2.3-p.x*1.8+p.y);
    float h=length(instanceMatrix[1].xyz);
    vec2 bend=windDirection*(gust-.21)*min(h*.32,.165);
    bend+=vec2(ripple,ripple*.58)*min(h*.06,.04)*gust;
    mat3 basis=mat3(modelMatrix)*mat3(instanceMatrix);
    vec3 scale2=vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2]));
    transformed+=(vec3(bend.x,0.,bend.y)*basis)/scale2*uv.y*uv.y;
  `)
  // Cull edge-on streaks and let the warm light through the back of thin leaves.
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <normal_fragment_begin>",`
      #include <normal_fragment_begin>
      if(abs(dot(normal,normalize(vViewPosition))) < .235) discard;
    `)
    .replace("#include <lights_lambert_pars_fragment>",
      THREE.ShaderChunk.lights_lambert_pars_fragment.replace(
        "saturate( dot( geometryNormal, directLight.direction ) )",
        "max(.6*abs(dot(geometryNormal,directLight.direction)),dot(geometryNormal,directLight.direction))"))
}

function foliageMaterial(map) {
  const material = new THREE.MeshLambertMaterial({map,alphaTest:.32,side:THREE.DoubleSide,flatShading:true})
  const depth = new THREE.MeshDepthMaterial({map,alphaTest:.32,depthPacking:THREE.RGBADepthPacking})
  material.onBeforeCompile = depth.onBeforeCompile = breeze
  material.depth = depth
  return material
}

export function setLeaves(texture) {
  materials.leaves = foliageMaterial(texture)
}

// Wood sections are [height, offset X, offset Z, radius], starting at the root flare.
const spine = [
  [-.016,0,0,.065],[.038,-.004,.002,.041],[.135,-.007,.01,.029],
  [.27,.018,.022,.025],[.349,.013,.016,.022],[.438,.033,.025,.021],
  [.505,.061,.016,.016],[.61,.055,-.004,.012],[.74,.077,.009,.008],[.84,.064,.025,.003]
]
function bough(rows,sides) {
  const geo = new THREE.CylinderGeometry(1,1,1,sides,rows.length-1,true)
  const {position,uv} = geo.attributes
  for(let i=0; i<position.count; i++){
    const [y,x,z,r] = rows[rows.length-1-Math.floor(i/(sides+1))]
    const a = i%(sides+1)*tau/sides
    const width = r*(1+.11*cos(5*a+y)+.07*sin(3*a))
    position.setXYZ(i,x+width*sin(a),y,z+width*cos(a))
    uv.setY(i,y+.02)
  }
  geo.computeVertexNormals()
  return geo
}
const trunk = bough(spine,10)
const branch = bough([[-.025,0,0,1],[.35,.79,-.56,.73],[.68,-.15,-.37,.52],[1,0,0,.34]],6)
const twig = bough([[-.03,0,0,1],[.6,.82,.31,.52],[1,0,0,.08]],4)
const card = new THREE.PlaneGeometry(1,1,2,1)
for(const i of [1,4])card.attributes.position.setZ(i,.085)
card.computeVertexNormals()

// A curled blade with a raised midrib. The instance contains landing point,
// size, release height and phase so the entire descent runs on the GPU.
const leaf = new THREE.BufferGeometry()
leaf.setAttribute('position',new THREE.Float32BufferAttribute([
  0,.01,-.57, -.23,.03,-.2, -.26,.02,.08, 0,.1,.54,
  .25,.02,.08, .22,.04,-.2, 0,.11,-.01
],3))
leaf.setIndex([0,1,6,1,2,6,2,3,6,3,4,6,4,5,6,5,0,6])
leaf.computeVertexNormals()
const autumn=[0xd19a30,0x938732,0x9b5c1e,0xa79b43,0xba6124,0xe9b74e]
const litter = new THREE.MeshLambertMaterial({side:THREE.DoubleSide,flatShading:true})
litter.depth = new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,side:THREE.DoubleSide})
litter.onBeforeCompile = litter.depth.onBeforeCompile = shader=>{
  shader.uniforms.seconds=windClock
  shader.vertexShader=windGLSL+`
    mat2 turnLeaf(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
  `+shader.vertexShader.replace('#include <begin_vertex>',`
    vec3 params=vec3(instanceMatrix[0].x,instanceMatrix[1].y,instanceMatrix[2].z);
    float seed=params.z;
    float phase=fract(seconds/(params.y*1.55+4.)+seed);
    float t=min(phase/.64,1.);
    float flutter=t*params.y*4.8+seed*174.;
    float air=smoothstep(0.,.18,t)*(1.-smoothstep(.87,1.,t));
    float size=params.x*smoothstep(0.,.045,phase)*(1.-smoothstep(.87,1.,phase));
    vec3 blade=position*size;
    blade.xy=turnLeaf(air*(.58+sin(flutter)*.83))*blade.xy;
    blade.yz=turnLeaf(air*sin(flutter*.66)*1.28)*blade.yz;
    blade.xz=turnLeaf(seed*32.+t*9.)*blade.xz;
    vec2 p=(modelMatrix*instanceMatrix[3]).xz;
    float gust=gustAt(p);
    vec2 drift=windDirection*((t-1.)*(1.8+2.7*seed)+air*(gust-.5)*.51);
    drift+=air*vec2(.43*sin(flutter*.61),.33*cos(flutter*.7));
    float height=params.y*(1.-t)*(1.+t*.5)+air*.072*sin(flutter);
    vec3 offset=vec3(drift.x,height,drift.y)*mat3(modelMatrix);
    vec3 transformed=(blade+offset)/params;
  `)
}

export function createFoliage(trees,shrubs,grass,elevation,quality='medium') {
  const branches=quality==='low'?5:8
  const litterCount=quality==='low'?3:quality==='high'?10:7
  const group = new THREE.Group()
  materials.wood ??= new THREE.MeshLambertMaterial({map:canvasMap(bark)})
  materials.flowers ??= foliageMaterial(canvasMap(azalea))
  materials.meadow ??= foliageMaterial(canvasMap(meadow))
  function batch(geo,material,count) {
    if(!count)return
    const mesh = new THREE.InstancedMesh(geo,material,count)
    mesh.castShadow = material!==materials.meadow
    mesh.receiveShadow = true
    mesh.customDepthMaterial = material.depth
    mesh.count = 0
    group.add(mesh)
    return mesh
  }
  const trunks = batch(trunk,materials.wood,trees.length)
  const limbs = batch(branch,materials.wood,trees.length*branches)
  const forks = batch(twig,materials.wood,trees.length*branches*2)
  const leaves = batch(card,materials.leaves,trees.length*(branches*9+6)+shrubs.length*3)
  const flowers = batch(card,materials.flowers,shrubs.length*6)
  const blades = batch(card,materials.meadow,grass.length*3)
  const falling = batch(leaf,litter,trees.length*litterCount)
  if(falling)falling.name='Falling leaves'
  const pose = new THREE.Object3D()
  const axis = new THREE.Vector3(), shade = new THREE.Color()
  let seed
  function rand(){
    seed = (Math.imul(seed,1664525)+1013904223)>>>0
    return seed/4294967296
  }
  function place(mesh,color){
    pose.updateMatrix()
    mesh.setMatrixAt(mesh.count,pose.matrix)
    if(color)mesh.setColorAt(mesh.count,color)
    mesh.count++
  }
  function limb(mesh,start,end,r){
    axis.subVectors(end,start)
    pose.position.copy(start)
    pose.scale.set(r,axis.length(),r)
    pose.quaternion.setFromUnitVectors(up,axis.normalize())
    place(mesh)
  }
  function tuft(mesh,center,w,h,light,tint){
    const phase = rand()*tau
    for(let i=0; i<3; i++){
      const a = phase+i*2.4
      const angle = mesh===leaves ? (rand()-.45)*1.94 : rand()*.28
      pose.position.copy(center)
      pose.position.x += w*.16*sin(a)
      pose.position.z += w*.16*cos(a)
      if(mesh===leaves)pose.position.y += (rand()-.5)*h*.47
      pose.scale.set(w*(.86+rand()*.24),h*(.83+rand()*.29),w)
      pose.rotation.set(angle,a,(rand()-.5)*(mesh===leaves ? 2.1 : .31),"YXZ")
      place(mesh,shade.copy(tint).multiplyScalar(light*(.73+rand()*.48)))
    }
  }
  const tint = new THREE.Color()
  for(const [x,y,z,h] of trees){
    seed = x*73919+z*19333
    const phase = rand()*tau, spread = .64+rand()*.51, girth = .79+rand()*.35
    const hue = rand()
    tint.setRGB(.46+hue*.42,.77+hue*.2,1.4-hue*.43)
    pose.position.set(x,y,z)
    pose.scale.set(h*girth,h,h*girth)
    pose.rotation.set(0,phase,0)
    place(trunks)
    const frame = pose.matrix.clone()
    const anchor = i => new THREE.Vector3(spine[i][1],spine[i][0],spine[i][2]).applyMatrix4(frame)
    for(let i=0; i<branches; i++){
      const a = phase+i*2.4+rand()*.5
      const reach = h*spread*(.22+rand()*.073-i*.01)
      const start = anchor(3+Math.floor(i*.63))
      const joint = start.clone().add(new THREE.Vector3(sin(a)*reach*.62,h*(.067+rand()*.122),cos(a)*reach*.62))
      limb(limbs,start,joint,h*(.017-i*.0013))
      tuft(leaves,joint,h*.25,h*.254,.43+i*.053,tint)
      for(const side of [-1,1]){
        const b = a+side*(.34+rand()*.67)
        const end = joint.clone().add(new THREE.Vector3(sin(b)*reach*.67,h*(.025+rand()*.122),cos(b)*reach*.67))
        limb(forks,joint,end,h*(.008-i*.00038))
        tuft(leaves,end,h*(.194+rand()*.099),h*(.19+rand()*.078),.83+i*.071,tint)
      }
    }
    tuft(leaves,anchor(8),h*.32,h*.29,.87,tint)
    tuft(leaves,anchor(9),h*.29,h*.31,1.34,tint)
    for(let i=0;i<litterCount;i++){
      const seed=(i+rand())/litterCount+.001, drift=1.8+2.7*seed
      const a=phase+i*2.4
      const u=x+h*.18*cos(a)-drift*(elevation ? .9 : .76)
      const v=z+h*.19*sin(a)+drift*(elevation ? .44 : .66)
      const floor=elevation ? elevation(u,v)-.017 : u< -4.45 ? waterLevel+.004 : u>6.25 ? -.016 : .003
      pose.position.set(u,floor,v)
      pose.rotation.set(0,0,0)
      pose.scale.set(.105+rand()*.08,Math.max(2,y-floor+h*(.52+rand()*.32)),seed)
      place(falling,shade.set(autumn[Math.floor(rand()*autumn.length)]))
    }
  }
  for(const [x,y,z,h] of shrubs){
    seed = x*73919+z*19333
    tuft(leaves,new THREE.Vector3(x,y+h*.4,z),h*1.19,h*.78,.71,tint.setRGB(.63,.91,1))
    tint.setRGB(1,.92+rand()*.26,.43+rand()*.74)
    for(const s of [-1,1]) {
      const size = h*(.82+rand()*.37)
      tuft(flowers,new THREE.Vector3(x+s*h*.14,y+size*.4,z),h*1.12,size,1.13,tint)
    }
  }
  for(const [x,y,z,h] of grass){
    seed = x*73919+z*19333
    tint.setRGB(rand()*.48+.88,1,.89)
    tuft(blades,new THREE.Vector3(x,y+h*.39,z),h*1.78,h,1.03,tint)
  }
  return group
}
