import * as THREE from '../../../vendor/three.module.min.js'

export const avatarDefaults = {
  skin: "#bd7953", hair: "#291e1e", jacket: "#f29a18", trousers: "#303c4a",
  backpack: "#164758", showBackpack: true, style: "short"
}

const { sin, cos, PI, sqrt, acos, atan2 } = Math
const trim = "#19232c", saddle = "#8f5431", tan = "#bf8550", linen = "#e4d6ba", steel = "#afbfc1"

// Cross sections in cm: height, half-width, half-depth, Z and X offsets, ambient light.
function shape(parent, paint, rows, exponent = 1, drape = 0) {
  const geo = new THREE.BufferGeometry(), points = [], index = [], ambient = []
  const power = v => Math.sign(v) * Math.abs(v) ** exponent
  const sides = parent.compact ? 10 : 20
  const sections = [[rows[0][0],0,0,...rows[0].slice(3)], ...rows, [rows.at(-1)[0],0,0,...rows.at(-1).slice(3)]]
  for (const [y, w, d, z = 0, x = 0, light = 1] of sections) {
    const start = points.length / 3
    for (let i = 0; i < sides; i++) {
      const a = i * 2*PI / sides, p = start+i, q = start+(i+1)%sides
      const fold = w ? drape*(0.41*sin(a*5+y*0.2)+0.28*cos(a*8-y*0.31)+0.2*sin(a*3-y*0.63)) : 0
      const rise = drape*(1.35*cos(2*a+y*0.22)+0.85*sin(3*a-y*0.16))
      points.push(x+(w+fold)*power(cos(a)), y+rise, z+(d+fold)*power(sin(a)))
      ambient.push(light*(1+0.29*fold))
      if (start) index.push(p-sides,p,q, p-sides,q,q-sides)
    }
  }
  geo.setAttribute("position", new THREE.Float32BufferAttribute(points, 3))
  geo.setIndex(index)
  geo.computeVertexNormals()
  geo.ambient = ambient
  parent.parts.push([paint, geo])
}

function oval(parent, paint, x,y,z, a,b,c, tilt = 0, pitch = 0) {
  const geo = parent.compact ? new THREE.SphereGeometry(1,6,4) : new THREE.SphereGeometry(1,10,7)
  geo.scale(a,b,c).rotateZ(tilt).rotateX(pitch).translate(x,y,z)
  parent.parts.push([paint, geo])
}

function panel(parent, paint, x,y,z, width,height,depth) {
  if(parent.compact && Math.min(width,height,depth)<1.5)return
  const a = width/2, b = height/2, c = depth/2, r = Math.min(a,b,c)*0.35
  shape(parent,paint,[[y-b,a-r,c-r,z,x],[y-b+r,a,c,z,x],[y+b-r,a,c,z,x],[y+b,a-r,c-r,z,x]],0.32)
}

function cord(parent, paint, radius, ...points) {
  if(parent.compact && radius<.5 && paint!=='hair' && paint!=='mouth')return
  const path = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)))
  parent.parts.push([paint,new THREE.TubeGeometry(path, points.length*(parent.compact?1:2), radius, parent.compact?4:6)])
}

// A small repeating twill texture in local coordinates stays fixed to the articulated limbs.
const cloth = new THREE.DataTexture(new Uint8Array(128*128*4),128,128)
for (let i=0; i<128*128; i++) {
  const x=i%128, y=i>>7, fiber=sin(2*PI*(x+y*2)/8)
  const thread=209+17*fiber+15*sin(x*PI/2)*sin(y*PI/2)+18*sin(i*i)
  cloth.image.data.set([thread,thread,thread,255],4*i)
}
cloth.wrapS = cloth.wrapT = THREE.RepeatWrapping
cloth.generateMipmaps = true
cloth.minFilter = THREE.LinearMipmapLinearFilter
cloth.magFilter = THREE.LinearFilter
cloth.needsUpdate = true
const fabric = new THREE.MeshStandardMaterial({vertexColors:true,map:cloth,bumpMap:cloth,bumpScale:0.00065,roughness:0.75})

const casual = new THREE.MeshLambertMaterial({vertexColors:true,map:cloth})

// Pack all surfaces on one bone into a single draw call, retaining ranges for recoloring.
function finish(bone) {
  const positions = [], normals = [], indices = [], ranges = [], uv = [], ambient = []
  for (const [paint, geo] of bone.parts) {
    const start = positions.length / 3
    positions.push(...geo.attributes.position.array)
    normals.push(...geo.attributes.normal.array)
    for (let i=start; i<positions.length/3; i++) {
      const x=positions[i*3], y=positions[i*3+1], z=positions[i*3+2]
      uv.push((x+0.66*z)/24,(y-0.37*z)/24)
      ambient.push((geo.ambient?.[i-start] ?? 1)*(1.04+0.19*normals[i*3+1]))
    }
    for (const i of geo.index.array) indices.push(i+start)
    ranges.push([paint,start,positions.length/3])
  }
  delete bone.parts
  const geo = new THREE.BufferGeometry()
  const colors = new THREE.BufferAttribute(new Float32Array(positions.length), 3)
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions,3))
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals,3))
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv,2))
  geo.setAttribute("color", colors)
  geo.setIndex(indices)
  const mesh = new THREE.Mesh(geo,bone.compact?casual:fabric)
  mesh.castShadow = true
  bone.add(mesh)
  return palette => {
    for (const [paint,start,end] of ranges) {
      const {r,g,b} = new THREE.Color(palette[paint] ?? paint)
      for (let i = start; i < end; i++) {
        const k=ambient[i]
        colors.setXYZ(i,r*k,g*k,b*k)
      }
    }
    colors.needsUpdate = true
  }
}

export function createAvatar(compact=false) {
  const group = new THREE.Group(), bones = []
  function joint(parent, x=0,y=0,z=0) {
    const bone = new THREE.Group()
    parent.add(bone)
    bone.position.set(x,y,z)
    bone.compact = compact
    bone.parts = []
    bones.push(bone)
    return bone
  }
  const rig = new THREE.Group()
  rig.scale.setScalar(0.01)
  group.add(rig)
  const hips = joint(rig,0,92), chest = joint(hips), head = joint(chest,0,59,-1)
  const pack = joint(chest), short = joint(head), bun = joint(head)
  shape(hips,"trousers",[[-8,16,10,1],[-4,17.7,11,1],[5,15,10]],0.8)
  shape(chest,"skin",[[52,7,6,0,0,0.48],[57,5.65,5.9,0,0,0.68],[65,5.9,6.1,0,0,0.6]])
  shape(chest,"jacket",[
    [-3,19,13,0,0,0.76],[0,20,13.9],[2,20.3,14.4],[4,19,12.9,0.4,0,0.58],
    [6,20,13.6],[8,18.6,12.5,0.1,0,0.68],[10,19,13.1],[12,18.8,12.4,0.1,0,0.7],
    [14,18.8,13],[16,18,12],[24,18.6,12.4],[29,19.7,13,-0.5,0,0.78],[31,20,13.2,-0.6],
    [34,21,13.6,-0.5],[42,22,13],[48,20,12,0,0,0.85],[52,16,10,0,0,0.62],[55,8,8]
  ],0.78,0.7)
  shape(chest,"seam",[[-4,19,13.6],[-3,19.8,13.8],[-1,20,13.9]],0.7,0.36)
  shape(chest,"seam",[[48,12,12],[53,11.7,11.8],[57,10.5,10],[59,9.6,9]],0.8,0.4)
  cord(chest,trim,0.58,[0,-3,-14],[0,2,-14.4],[0,6,-13.65],[0,11,-12.7],[0,14,-13.2],[0,23,-12.8],[0,34,-14.3],[0,45,-13.1],[0,51,-12.1],[0,57,-10.2])
  panel(chest,steel,0,55,-11.7,1.25,3.1,0.68)
  shape(chest,"jacket",[[36,4,3,12,0,0.38],[41,11,5,13,0,0.72],[46,15,6.7,11],
    [50,15,9.5,7,0,0.56],[54,14.5,9.9,6],[57,13.9,8.5,5],[59,10,6,5]],0.89,0.75)
  cord(chest,"seam",3.4,[-6,52,-10],[-12.5,54,0],[-10,54,11],[0,49,15],[10,54,11],[12.5,54,0],[6,52,-10])
  cord(chest,"jacket",3.15,[-7,55,-8],[-11,56,2],[-10,56.5,10],[0,53,14],[10,56.5,10],[11,56,2],[7,55,-8])
  cord(chest,"seam",0.4,[-7,56,-9],[-11,58,2],[-10,59,10],[0,55,15],[10,59,10],[11,58,2],[7,56,-9])

  // A padded internal frame with a floating lid, compression straps and an expandable front pouch.
  panel(pack,trim,0,27,14,30,41,8)
  shape(pack,"backpack",[[4,11,6,21,0,0.5],[6,14,8,21],[11,15.8,9.6,21.5],[17,15.4,9.4,21.4],
    [26,16,9.6,21],[29,15.5,9,21,0,0.75],[33,16,9.8,21],[39,16.4,10.2,21.5],
    [42,15,9.2,22,0,0.55],[48,13,8,21]],0.52,0.45)
  shape(pack,"shade",[[3.2,10,5.5,21],[4,13.1,7.4,21],[6.5,15.2,9.6,21],[10,15.9,10.6,21]],0.48,0.18)
  shape(pack,"backpack",[[38,13,7.1,24,0,0.4],[40,15,10,22.8],[43,16.7,11.5,21.8],
    [46,17,11.2,21.5],[50,15.6,10.2,21.3],[52,12.6,8,21],[53.5,7,4.8,21]],0.6,0.25)
  cord(pack,trim,0.56,[-16,44,21],[-14,43,30],[-7,42,32.8],[0,41.5,33.2],[7,42,32.8],[14,43,30],[16,44,21])
  cord(pack,trim,0.82,[-6,50,18],[-4,55,17],[4,55,17],[6,50,18])
  shape(pack,"backpack",[[8,7.8,3.5,29,0,0.65],[11,10.2,4.9,29],[14,11.3,5.1,29.4],
    [20,12,5.8,29.5],[26,12.4,5.5,29],[32,12,4.4,29],[34,10,3.5,28.6]],0.63,0.37)
  cord(pack,trim,0.68,[-12,25,30],[-10,31,32.6],[0,32.5,33.6],[10,31,32.6],[12,25,30])
  panel(pack,steel,-6,31,33.8,0.8,3.5,0.8)
  cord(pack,linen,0.39,[-3.1,45,33],[-0.9,47.6,33],[0.7,45.3,33],[1.9,46.5,33],[3.3,45,33])
  panel(pack,linen,0,28.5,34.2,5.8,0.6,0.45)
  cord(pack,trim,1.14,[-14,36,-13.1],[0,35,-14.8],[14,36,-13.1])
  panel(pack,steel,-1.5,35,-15,3.4,3.4,1.75)
  panel(pack,trim,-1.5,35,-15.9,2.2,2,0.6)
  for (const s of [-1,1]) {
    cord(pack,trim,2.94,[s*14,42,19],[s*15,52,5],[s*15,52,-6],[s*14,41,-11],[s*16,29,-10],[s*19,21,0],[s*16,17,16])
    cord(pack,"backpack",2.29,[s*15,53,-5],[s*14,41,-12],[s*16,29,-11],[s*19,21,0])
    panel(pack,trim,s*15,32,-13,4.6,4.2,1.6)
    panel(pack,steel,s*15,32,-14,3.6,0.8,0.6)
    cord(pack,trim,1.38,[s*10,32,32],[s*10,38,32.5],[s*10,45,32.7],[s*9,51,28],[s*8,52.5,20])
    cord(pack,saddle,0.91,[s*10,32,32.6],[s*10,38,33.2],[s*10,45,33.3],[s*9,51.5,28],[s*8,53.3,20])
    panel(pack,trim,s*10,38,33.3,3.85,5.3,2)
    panel(pack,steel,s*10,38.7,34.4,2.9,0.86,0.55)
    panel(pack,"shade",s*16.7,17.2,22,7.5,15,11.4)
    panel(pack,trim,s*16.7,24,22,8,2.3,11.9)
    cord(pack,trim,1.05,[s*15,36,14],[s*19,36,20],[s*18,35,25],[s*12,35,31])
    cord(pack,tan,0.37,[s*9,26,34],[-s*9,19,35],[s*8,12,34])
    for (const y of [12,19,26]) panel(pack,trim,s*(y===12?8:9),y,34,1.65,2.65,2.25)
    cord(pack,trim,0.94,[s*13,23,30],[s*11,11,31.2],[s*8,7,31.7],[s*5,5,29.5])
    panel(pack,linen,s*9.2,10.9,32.3,2.7,1.6,1)
  }
  shape(pack,steel,[[22,3.28,3.28,22,17],[33,3.28,3.28,22,17],[34,3,3,22,17],[35,2.05,2.05,22,17]])
  shape(pack,trim,[[35,2.48,2.48,22,17],[37,2.48,2.48,22,17]])
  cord(pack,"#e88932",0.42,[15,37,22],[17,39,22],[19,37,22])
  shape(pack,"#ab9a75",[[22,3.1,3.1,22,-17],[39,3.1,3.1,22,-17]])
  shape(pack,saddle,[[34,3.3,3.3,22,-17],[36,3.3,3.3,22,-17]])

  head.scale.set(0.9,0.96,0.95)
  shape(head,"skin",[[2,2.1,2.7,-5.7,0,0.45],[2.7,4.4,5,-4.5,0,0.55],[4.4,6.5,7.3,-2,0,0.65],
    [5.8,7.4,8.8,-0.9,0,0.72],[7.5,7.9,9.7,-0.4,0,0.8],[9.7,8.5,10.1,0.1],
    [11.1,8.6,10.2,0.1],[12.1,8.4,9.8,0.35,0,0.64],[13,8.35,9.8,0.32,0,0.65],
    [14,8.5,10.5,0.26],[17,8.7,10.3,0.4],[20,8,9,0.4,0,0.8],[24,3,5]],0.85)
  shape(head,"hair",[[5,5.8,3.6,6.2,0,0.4],[8,8.2,5.8,5],[13,9,7.5,3.6],
    [16.3,9,9.1,2.2],[18.9,9,10.65,0.35],[21,8.4,10,0.55],[23.5,6.6,8.1,0.7],
    [25,4.7,5.6,0.8],[25.9,1.3,1.6,0.8]],0.96,0.24)
  shape(head,"skin",[[8,0.63,0.6,-10,0,0.44],[8.6,1.7,1.2,-10.4,0,0.68],
    [9.1,1.25,1.32,-10.7],[10,0.83,1.3,-10.36],[12.5,0.76,0.96,-9.52],[14.2,1.1,0.65,-9.8]],0.92)
  oval(head,"lip",0,5.85,-9.77,1.9,0.47,0.44)
  const mouth=compact&&joint(head,0,6.2,-10.13)
  if(mouth){
    oval(mouth,"#32151b",0,0,0,1.86,.71,.17)
    mouth.visible=false
  }
  cord(head,"mouth",0.135,[-2.8,6.4,-9.62],[-1,6.3,-10.13],[0,6.21,-10.16],[1,6.3,-10.13],[2.8,6.52,-9.62])
  for (const s of [-1,1]) {
    oval(head,"skin",s*8.6,10,0,1.25,2.7,1.24,-s*0.13,-0.17)
    oval(head,"lip",s*9.4,10,-0.6,0.48,1.64,0.7)
    oval(head,"hair",s*8.23,14.7,-3.5,1,4.1,2.3)
    oval(head,"mouth",s*1.1,8.56,-11.45,0.41,0.17,0.22)
    oval(head,"#d3c4ad",s*3.64,12.24,-9,1.62,0.58,0.45)
    oval(head,"#271b1a",s*3.52,12.29,-9.31,0.67,0.64,0.24)
    oval(head,"#fff",s*3.4,12.45,-9.54,0.13,0.13,0.08)
    cord(head,"mouth",0.16,[s*2.08,12.2,-9.43],[s*3.46,12.8,-9.43],[s*4.46,12.78,-9.2],[s*5.23,12.47,-8.75])
    cord(head,"hair",0.37,[s*1.6,13.95,-10.15],[s*4.42,14.32,-9.62],[s*6.38,14.06,-8.48])
    cord(head,"hair",0.21,[s*1.54,13.73,-10.14],[s*4.35,14.02,-9.47],[s*6.8,13.78,-8.02])
    oval(bun,"hair",s*7.9,17,-4.9,1.7,6.2,2.6,0,0.35)
    cord(chest,"seam",0.58,[s*10,6,-12.7],[s*12,11,-10.3],[s*13,14,-10.7],[s*15,19,-8.4])
    cord(chest,trim,0.3,[s*6,55,-11],[s*6,49,-12],[s*5,41,-13.4])
    panel(chest,steel,s*5,41,-13.4,0.76,2,0.7)
  }
  // Curved tapered locks sweep across the crown and blend into the short nape.
  function lock(parent,paint,r,...points) {
    const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)))
    const geo=new THREE.TubeGeometry(curve,8,r,5)
    const pos=geo.attributes.position, center=new THREE.Vector3(), v=new THREE.Vector3()
    for(let i=0;i<=8;i++){
      curve.getPointAt(i/8,center)
      for(let j=0;j<=5;j++){
        const k=i*6+j
        v.fromBufferAttribute(pos,k).lerp(center,1-sin(PI*(i+1)/9))
        pos.setXYZ(k,v.x,v.y,v.z)
      }
    }
    parent.parts.push([paint,geo])
  }
  for (let i=-9; i<=9; i++) {
    const x=i*0.87, y=25.6-i*i*0.051, c=i%3===0?"strand":"hair"
    lock(short,c,1.65+0.35*sin(i),[x,19,-4],[x-1.6,y-0.38,-6],
      [x+1.1,y+0.8*sin(i),-8.25],[x+3.3,y-3.2+1.6*sin(i*5),-10])
    lock(short,c,1.42,[x,22,-5],[x-0.7,y+0.3*cos(i),1],
      [x,y-3.85,8.7-i*i*0.043],[x+1.4,13+1.75*sin(i),10.98-i*i*0.067])
    lock(head,c,0.52,[x,17,8-i*i*0.06],[x-0.45,12.6,11-i*i*0.064],
      [x+0.46,5.7+sin(7*i),9-i*i*0.05])
  }
  oval(bun,"hair",0,22.4,11.55,6.2,5.2,5.6)
  for (let i=-3; i<=3; i++) {
    lock(bun,i%2?"hair":"strand",1.3,[-4.5,23,10],[-4.5,22+i,14],[1,22+1.39*i,17-i*i*0.21],[5.2,21+i,11])
  }
  cord(bun,saddle,0.44,[-5.2,24,9],[0,27,8],[5.2,24,9])

  const limbs = [-1,1].map(s => {
    const arm = joint(chest,s*19.3,44), forearm = joint(arm,0,-29,0)
    shape(arm,"jacket",[[-32,5,5],[-29,6.4,7],[-27,6.7,7.1],[-25,6,6.4,0,0,0.6],
      [-23,7.3,7.5],[-21,6.35,6.8,0,0,0.68],[-19,6.8,7],[-15,7.15,7.9],[-11,7.34,8.18],
      [-8,7.4,8.5],[-4,7.8,9.15],[2,7.36,8.75],[5,6.1,7],[7,4,5],[8,2.12,3]],0.94,s*0.9)
    cord(arm,"seam",0.37,[s*4,2,7.5],[s*6,0,6],[s*7.9,-1,0],[s*6,0,-6],[s*4,2,-7.5])
    if (s===1) {
      oval(arm,trim,7.18,-10,0,0.8,3.8,3.8)
      oval(arm,tan,7.68,-10,0,0.6,3.1,3.1)
      cord(arm,trim,0.5,[8.1,-11.2,-2],[8.2,-8.6,0],[8.1,-11.2,2])
    }
    shape(forearm,"jacket",[[-24,4.3,4.67],[-22,5.7,6],[-20.8,5.1,5.56,0,0,0.65],
      [-18.9,5.8,6.1],[-16.8,5.17,5.62,0,0,0.68],[-15,5.83,6.22],[-12,6.12,6.4],
      [-7,6.5,7.25],[-4,5.8,6.1,0,0,0.65],[-2.5,6.84,7.4],[0,6.4,6.81],[4,4.4,4.6]],0.93,-s*0.78)
    shape(forearm,"seam",[[-25.5,4.16,4.4],[-23,4.97,5.3]],0.82,0.24)
    shape(forearm,trim,[[-26.4,3.8,4.1],[-25,4.18,4.38]])
    if (s===-1) panel(forearm,steel,-3.8,-25.7,0,1.3,3.5,3.6)
    shape(forearm,"skin",[[-36.5,1.75,3.6],[-34,2.47,4.05],[-31,2.67,4.08],[-28.3,2.2,3.1],[-25,2.6,3.44,0,0,0.53]])
    for (let i=0; i<4; i++) {
      const h=3.68-0.28*(i-1)**2
      oval(forearm,"skin",-s*0.84,-35.1-h*0.71,-2.8+i*1.85,1.02,h,0.98,-s*0.27,0.05)
      oval(forearm,"skin",-s*2.43,-34.6-h*1.64,-2.8+i*1.85,0.87,1.77,0.86,-s*0.99)
    }
    oval(forearm,"skin",-s*1.68,-32.75,-3.9,1.45,3.95,1.49,-s*0.25,0.19)
    const thigh = joint(hips,s*9.25), shin = joint(thigh,0,-41), foot = joint(shin,0,-42)
    shape(thigh,"trousers",[[-45,5,5],[-41,6.61,7.1],[-38,6.73,7.44],[-36.2,6.25,6.68,0,0,0.6],
      [-34.3,7.36,7.8],[-32.1,6.59,7.21,0,0,0.74],[-30.4,7.53,8.1],[-28,7.1,7.68,0,0,0.83],
      [-23,7.86,9.4],[-18,8.44,9.8],[-12,9.14,11.26],[-5,9.18,11,0,0,0.78],[3,8.2,9,0,0,0.56]],0.87,s*0.86)
    panel(thigh,"trousers",s*7.8,-17,0,3.4,13.5,13.1)
    panel(thigh,"welt",s*8.34,-11,0,2.7,3.3,13.1)
    panel(thigh,"welt",s*7.8,-16,6.39,1.7,9.4,0.72)
    cord(thigh,"welt",0.32,[s*6,-21,7],[s*4,-28,7.2],[s*2,-35,7.6])
    shape(shin,"trousers",[[-38,5.8,6],[-35.1,6.62,6.93],[-33.52,5.7,5.87,0,0,0.43],
      [-31.7,6.42,6.53],[-29.6,5.49,5.9,0,0,0.62],[-28.1,5.94,6.76],
      [-25.6,5.86,6.1],[-21,6.19,6.8,0.6],[-15,6.78,7.74,1],
      [-9,6.75,7.4],[-6,6.16,6.4,0,0,0.72],[-4,6.89,7.13],[-2,6.46,6.65,0,0,0.66],
      [0,6.72,7.18],[4,5.6,6]],0.88,-s*0.88)
    shape(shin,"welt",[[-38,6.1,6.2],[-36,6.6,6.7]],0.88,-s*0.32)
    shape(foot,trim,[[-9,5.5,13.1,-5],[-7.6,6.1,13.9,-5],[-6.25,6.2,14.2,-5.3]],0.64)
    shape(foot,"#b7a37e",[[-6.3,6.21,14.24,-5.3],[-4.4,6.2,14.6,-5.5],[-4,6,14.2,-5.4]],0.65)
    shape(foot,tan,[[-4,6,14.1,-5.4],[-1.3,5.8,13.5,-5.2],[0.5,5.5,10,-2.5],[4,5.3,7],[6,4.8,5.6]],0.78)
    shape(foot,saddle,[[-4.5,5.82,5.74,2.84],[-2.3,5.67,5.51,2.52],[0.4,5.26,5.23,2.19]],0.72)
    shape(foot,trim,[[3,5.5,7.5],[5,5.8,7.5],[6,5.6,7.2]])
    panel(foot,saddle,0,0.72,7.7,3.3,10.3,1.8)
    panel(foot,linen,0,2,8.69,2,0.97,0.56)
    for (let i=0; i<4; i++) {
      panel(foot,trim,-4+i*2.7,-7.52,8.56,1.39,2.69,0.87)
      cord(foot,linen,0.36,[-3,i*1.34,-10+i],[0,1+i*1.34,-11.96+i*1.18],[3,i*1.34,-10+i])
    }
    return {s,arm,forearm,thigh,shin,foot}
  })

  const paint = bones.map(finish)
  const settings = {...avatarDefaults}
  function customize(options) {
    Object.assign(settings,options)
    pack.visible = settings.showBackpack
    short.visible = settings.style === "short"
    bun.visible = settings.style === "bun"
    const palette = {...settings,
      seam: new THREE.Color(settings.jacket).multiplyScalar(0.58),
      shade: new THREE.Color(settings.backpack).multiplyScalar(0.48),
      welt: new THREE.Color(settings.trousers).multiplyScalar(0.55),
      strand: new THREE.Color(settings.hair).multiplyScalar(1.3),
      lip: new THREE.Color(settings.skin).multiply(new THREE.Color("#e793a5")),
      mouth: new THREE.Color(settings.skin).multiply(new THREE.Color("#663437"))
    }
    paint.forEach(apply => apply(palette))
  }

  let time = 0, phase = 0, moving = 0, run = 0
  let facing=0, lean=0
  function update(dt, speed = 0, motion, elevation, position=group.position) {
    time += dt
    const bike = motion?.mode === 'bike', scooter = motion?.mode === 'scooter'
    const motor = motion?.mode === 'motorcycle'
    const rowing = motion?.mode === 'boat', ride = bike || scooter || rowing || motor
    const pull = rowing ? sin(motion.crank) : 0
    const walking = !compact && motion?.mode === 'walk'
    const drive = walking ? motion.drive || 0 : 0, turn = walking ? motion.turn || 0 : 0
    const air = motion?.air || 0, tuck = THREE.MathUtils.smoothstep(air,0,.28)
    const rise = THREE.MathUtils.clamp((motion?.vertical || 0)/3.3,-1,1)
    const windup = motion?.windup || 0
    const load = sin(PI*windup)
    const land = motion?.land || 0, compression = 6.75*land*land*(1-land)
    const brace = land ? land**4 : Math.max(0,-rise)*(1-tuck)
    if (ride) moving = run = speed = 0
    const amount = walking ? THREE.MathUtils.clamp(speed/1.55,0,1)**.65 : Math.min(speed/1.3,1)
    moving = THREE.MathUtils.damp(moving,amount,16,dt)
    const gait = walking
      ? .6*THREE.MathUtils.clamp((speed-1.55)/1.75,0,1) + .4*THREE.MathUtils.clamp((speed-3.3)/3.8,0,1)
      : THREE.MathUtils.clamp((speed-2.8)/4.2,0,1)
    run = THREE.MathUtils.damp(run,gait,walking ? 12 : 10,dt)
    const brake = Math.max(0,-drive)*(1-tuck)
    // Shorten the last stride and keep the braking foot down for longer.
    const stance = walking ? .53-.29*run*(1-.65*brake) : .51-.19*run
    const reach = walking ? 37+4*run-8*brake : 39+6*run
    // During stance the ankle travels twice its reach in cm. Match that to
    // ground travel, shortening the steps at low speed and stepping into turns.
    const pivot = Math.abs(turn)*(1-moving)
    const rate = speed*50*stance/reach
    const lead = phase < stance/2 || phase >= .5+stance/2 ? 1 : -1
    if (motion && !compact) motion.footfall = 0
    if (walking && (air || land === 1)) {
      // Resume the stride with the forward foot reaching the ground first.
      if (rise < 0 || !air) phase = lead === 1 ? 0 : .5
      if (!air) motion.footfall = lead
    } else if (walking && moving+pivot < .02) {
      phase = phase < .5 ? .25 : .75
    } else {
      const cadence = walking ? Math.max(rate/Math.max(.12,moving),1.7*pivot) : rate
      let next = phase + dt*cadence
      if (windup && moving) {
        // Time the last step so the supporting toe stays down until push-off.
        const left = motion.takeoff
        const end = next + left*cadence
        const toeOff = stance-.02
        const target = toeOff + Math.round((end-toeOff)*2)*.5
        next = Math.max(phase,next+(target-end)*moving*dt/(dt+left))
      }
      if (walking && Math.floor(next*2) !== Math.floor(phase*2)) motion.footfall = next >= 1 ? 1 : -1
      phase = next%1
    }
    const swing = cos((phase+0.08*run)*2*PI)*moving*(1-tuck)
    const bounce = cos(4*PI*(phase-stance/2))*(1-tuck)
    const shift = (walking?cos((phase-stance/2)*2*PI):sin(phase*2*PI))*(moving+pivot)*(1-tuck)
    const cut = turn*run*(1-tuck)
    const strideJump = THREE.MathUtils.smoothstep(moving+run,0,1.6)
    const bendWeight = load*(1-.6*run) + (.3*brace+.94*compression)*(1-.45*run)
    const push = windup ? (1-windup)**3 : Math.max(0,rise)*(1-tuck)
    const breath = sin(time*2.2)
    const bob = walking ? 3.5-8*THREE.MathUtils.smoothstep(run,0,.75) : 4.5-10*run
    hips.position.y = 92 - moving*(5.5+3*run-bob*bounce)
    hips.position.x = 2*shift + (1-moving)*sin(time)*0.6 + 3*cut
    hips.position.z = 6*bendWeight
    chest.rotation.x = -0.015 - moving*0.055 - 0.16*run + 0.012*breath
    chest.rotation.y = -swing*(0.11+0.16*run)
    chest.rotation.z = 0.03*shift
    // Project the local terrain gradient onto the walking and lateral axes.
    let grade=0, bank=0
    const yaw=group.rotation.y, delta=yaw-facing
    facing=yaw
    lean=THREE.MathUtils.damp(lean,ride||!dt ? 0 : moving*THREE.MathUtils.clamp(atan2(sin(delta),cos(delta))/dt,-3,3),7,dt)
    if(elevation&&!ride&&!tuck){
      const {x,z}=position
      const slope=(a,b)=>THREE.MathUtils.clamp(elevation(x+.5*a,z+.5*b)-elevation(x-.5*a,z-.5*b),-.46,.46)
      grade=slope(-sin(yaw),-cos(yaw))
      bank=slope(cos(yaw),-sin(yaw))
    }
    if (rowing) {
      hips.position.set(0,45,0)
      chest.rotation.x = -.08 - .16*pull
    } else if (ride) {
      hips.position.set(0, motor ? 90 : bike ? 96 : 103, 0)
      chest.rotation.x = motor ? -.2 : bike ? -.35 : -.08
    } else {
      const slopeDrop = walking && grade<0 ? 30 : 12
      hips.position.y -= 14*bendWeight + 4*Math.abs(drive) + Math.abs(bank)*9.25 + Math.abs(grade)*moving*slopeDrop
      hips.position.y -= 5*Math.abs(cut)
      chest.rotation.x -= (.13-.13*rise)*tuck + .32*bendWeight + .15*drive + grade*.24*moving
      chest.rotation.x += .12*brake
      chest.rotation.z += (walking ? -turn*(.05+.15*run) : .038*lean) + .014*sin(time*1.62)*(1-moving)
      chest.rotation.y += (motion?.look||0)*.27 - .17*turn
    }
    if(motion?.impact){
      chest.rotation.x-=.32*motion.impact
      hips.position.y-=8*motion.impact
    }
    chest.scale.y = 1 + 0.004*breath
    head.rotation.x = -0.86*chest.rotation.x + 0.025*cos(time*1.6)
    head.rotation.y = -0.7*chest.rotation.y + 0.08*sin(time*0.92)*(1-moving)
    head.rotation.y += (walking ? -.32*turn : lean*.095) + (motion?.look||0)
    head.rotation.z = walking ? -.5*chest.rotation.z : 0
    if(mouth){
      const open=group.userData.mouth||0
      mouth.visible=open>.08
      mouth.scale.set(1-.18*open,open,1)
      mouth.position.y=6.2-.45*open
    }
    pack.position.y = 0.7*moving*bounce
    for (const {s,arm,forearm,thigh,shin,foot} of limbs) {
      const t = s === 1 ? phase : (phase+0.5)%1
      const p = Math.min(1,t/stance), u = Math.max(0,(t-stance)/(1-stance))
      let tilt = moving*(0.19*(1-p)**4 - (0.5+0.4*run)*p**4*(1-u)**2 + 0.19*u**2)
      const recovery = sin(PI*u)
      let lift = recovery*(moving*(9+26*run)*(1+0.36*cos(PI*u)) + 8*pivot)
      const stride = u ? -cos(PI*u) - (0.2+0.22*run)*sin(2*PI*u) : 1-2*p
      let forward = moving*reach*stride + (1-moving)*s*2.6
      if (walking) {
        // Fold the knee and let the toes trail as the heel comes up.
        lift += 5*run*run*recovery
        tilt -= .28*run*recovery*recovery
        forward += 9*brake + hips.position.z
        // Roll about the contacting end of the sole without dragging it.
        forward += (tilt > 0 ? 8 : -18)*(cos(tilt)-1) - 9*sin(tilt) - 7*run
      }
      if (rowing) {
        lift = 11
        forward = 54
        tilt = .1
      } else if (motor) {
        lift = 26
        forward = 12
      } else if (bike) {
        lift = 32 + 15*s*cos(motion.crank)
        forward = 5 + 15*s*sin(motion.crank)
      } else if (scooter) {
        lift = 13
        forward = 14*s - 3
      } else if (tuck || push) {
        // Two feet push together from rest. At speed one knee drives and the other heel trails.
        const front = s===lead, crest = 1-rise*rise
        const knee = (1-strideJump)*(5+14*crest) + strideJump*(front?11+21*crest+10*rise:6+10*crest-6*rise)
        const reachForward = (1-strideJump)*(s*3-7*rise) + strideJump*(front?26-10*rise:-36-8*rise)
        const pitch = (1-strideJump)*(-.24-.28*rise) + strideJump*(front?-.10-.2*rise:-.65-.22*rise)
        lift += (knee-lift)*tuck
        forward += (reachForward-forward)*tuck
        tilt += (pitch-tilt)*tuck - .36*push*(1-strideJump)
      }
      // Two-link inverse kinematics: plant the sole, then roll off the toe.
      lift+=forward*grade+s*9.25*bank
      const down = hips.position.y - lift - 9*cos(tilt) - (tilt>0 ? 8 : -18)*sin(tilt)
      const length = Math.min(83,sqrt(down*down+forward*forward))
      const bend = acos((length*length-41*41-42*42)/(2*41*42))
      thigh.rotation.x = atan2(forward,down)+atan2(42*sin(bend),41+42*cos(bend))
      thigh.rotation.z = s*(bike ? .067 : scooter ? -.032 : .033 - moving*.051)
      shin.rotation.x = -bend
      foot.rotation.x = tilt - thigh.rotation.x + bend + Math.atan(grade)
      foot.rotation.z = Math.atan(bank)
      foot.rotation.y = -s*(0.11-0.08*moving) - .4*turn*(1-moving)*sin(PI*u)
      if (rowing) {
        arm.rotation.set(.36+.34*pull,0,.16*s)
        forearm.rotation.set(1.88-.36*pull+.23*cos(motion.crank),0,-.13*s)
        continue
      }
      if (ride) {
        arm.rotation.set(motor ? .62 : bike ? .95 : .48,0,.105*s)
        forearm.rotation.set(motor ? 1.11 : bike ? .72 : .98,0,-.02*s)
        continue
      }
      arm.rotation.z = s*(0.215 + 0.022*moving + (.32-.24*rise)*tuck + .35*brace + .16*compression + .10*Math.abs(turn))
      // Extend the outside arm to balance a fast change of direction.
      arm.rotation.z += s*(.34*Math.max(0,-s*cut)+.12*brake)
      arm.rotation.x = -0.15 - 0.33*run - s*swing*(0.46+0.28*run) + 0.018*breath
      if (walking) arm.rotation.x += run*(.25-.11*s*swing)
      arm.rotation.x += .36*compression + (.57*push-.54*load)*(1-strideJump)
      arm.rotation.x += tuck*((1-strideJump)*(.55+.57*rise+.10*s) - s*lead*strideJump*(.94+.32*rise))
      forearm.rotation.x = 0.29 + moving*0.19 + run*0.88 - s*swing*0.2 + (.90-.69*run)*tuck
      forearm.rotation.z = -s*0.24
      const gesture=motion?.gesture||0
      if(s*gesture>0){
        arm.rotation.x+=s*gesture*(.66+.11*sin(5*time))
        forearm.rotation.x+=s*gesture*(1.41+.32*sin(3*time))
        forearm.rotation.z-=gesture*.36
      }
    }
  }
  customize({})
  update(0)
  return {group,update,customize,limbs,head}
}
