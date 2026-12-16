import {junctions} from './junctions.js'
import * as THREE from '../../../vendor/three.module.min.js'

export const roadWidths = {
  trunk: 14, primary: 12, secondary: 10, tertiary: 8, residential: 6,
  unclassified: 6, living_street: 5, service: 4, track: 3.5
}

export function pathWidth(type,name) {
  if (type==='runway') return 38
  if (name.includes('Lakeside Foot')) return 7.5
  return roadWidths[type] || 2.2
}

const box = new THREE.BoxGeometry()
const round = new THREE.CylinderGeometry(1, 1, 1, 10)
const finish = new THREE.MeshLambertMaterial()
const paint = [0xfff6da, 0xc9d6d9, 0x4983aa, 0x9b3428, 0x304357, 0x256662, 0xcecdca]
const rubber = 0x202328, chrome = 0xc7cfce, glass = 0x253f51

function profile(points, width, radius=.05) {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)))
  const shell = new THREE.ExtrudeGeometry(shape, {
    depth: width, bevelThickness: radius*2, bevelSize: radius, bevelSegments: 3
  })
  shell.translate(0, 0, -width/2)
  const p = shell.attributes.position
  for (let i=0; i<p.count; i++) {
    const taper = .34*Math.max(0,p.getY(i)-.97) + .19*Math.max(0,Math.abs(p.getX(i))-1.7)
    p.setZ(i,p.getZ(i)*(1-taper))
  }
  shell.computeVertexNormals()
  return shell
}

export const body = profile([
  [-1.92,.30],[-1.97,.45],[-1.92,.92],[-1.84,1.01],[-1.56,1.04],
  [1.07,.94],[1.62,.85],[1.91,.72],[1.98,.47],[1.93,.29],
  [1.71,.29],[1.68,.47],[1.56,.63],[1.39,.71],[1.22,.71],[1.05,.63],[.94,.47],[.91,.27],
  [-.88,.27],[-.91,.47],[-1.02,.63],[-1.19,.71],[-1.36,.71],[-1.53,.63],[-1.65,.47],[-1.68,.29]
], 1.49)
export const cabin = profile([[-1.83,1],[-1.48,1.45],[-1.21,1.48],[.19,1.45],[.36,1.41],[1.06,.95]], 1.50,.035)
export const roof = profile([[-1.56,1.49],[-1.25,1.54],[-.63,1.56],[.21,1.52],[.37,1.45]], 1.53,.025)

export function addStreets(roads, group, trees, blocked, obstacles, elevation) {
  const { x: cx, z: cz } = group.userData.center
  const batches = new Map()
  const frame = new THREE.Object3D(), part = new THREE.Object3D()
  const point = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0)
  function place(x, z, angle) {
    frame.position.set(x, elevation(x,z), z)
    frame.rotation.set(0,angle,0,'YXZ')
    frame.updateMatrix()
  }
  function add(geo, color, x, y, z, w=1, h=1, d=1, tilt=0, slope=0) {
    part.position.set(x, y, z)
    part.rotation.set(tilt, 0, slope)
    part.scale.set(w,h,d)
    part.updateMatrix()
    if (!batches.has(geo)) batches.set(geo, [])
    batches.get(geo).push([part.matrix.clone().premultiply(frame.matrix), color])
  }
  function car(a,b,angle,color) {
    place(a,b,angle)
    const dx=Math.cos(angle),dz=-Math.sin(angle)
    frame.rotation.z = Math.atan((elevation(a+dx,b+dz)-elevation(a-dx,b-dz))*.5)
    frame.rotation.x = Math.atan((elevation(a+dz,b-dx)-elevation(a-dz,b+dx))*.5)
    frame.updateMatrix()
    obstacles.push([a,b,.87,2.05,dx,dz])
    add(body, color, 0,0,0)
    add(cabin, glass, 0,0,0)
    add(roof, color, 0,0,0)
    add(box, rubber, 0,.23,0, 3.47,.15,1.32)
    add(box, rubber, 2,.53,0, .078,.26,.87)
    add(box, chrome, 2.028,.646,0, .038,.024,.90)
    add(box, chrome, 2.046,.608,0, .024,.075,.12)
    add(box, chrome, -1.987,.78,0, .025,.033,.88)
    for (const s of [-1,1]) {
      add(box, color, -.38,1.25,s*.756, .112,.52,.046,-s*.27)
      add(box, color, -1.57,1.26,s*.713, .21,.58,.078,-s*.19,-.64)
      add(box, color, .70,1.22,s*.72, .078,.93,.065,-s*.27,.99)
      add(box, rubber, 0,.47,s*.845, 1.68,.048,.018)
      add(box, color, .85,1.07,s*.879, .15,.105,.205)
      for (const x of [-1.27,-.23]) add(box,chrome,x,.879,s*.85, .165,.033,.024)
      add(box, chrome, 1.875,.687,s*.576, .22,.155,.332,0,-.295)
      add(box, 0xfff5d7, 1.94,.675,s*.555, .147,.108,.260,0,-.295)
      add(box, 0xbb1322, -1.904,.819,s*.609, .196,.229,.292)
      add(box, 0xffbf78, -1.99,.826,s*.59, .039,.055,.215)
      add(box, rubber, s*1.965,.34,0, .147,.10,1.39)
      add(box, 0x962733, s*2.04,.49,0, .035,.13,.42)
      for (const x of [-1.28,1.31]) {
        add(round, rubber, x,.30,s*.735, .32,.23,.32, Math.PI/2)
        add(round, chrome, x,.30,s*.853, .202,.024,.202, Math.PI/2)
        add(round, 0x525963, x,.30,s*.866, .157,.012,.157, Math.PI/2)
        add(round, chrome, x,.30,s*.874, .083,.015,.083, Math.PI/2)
        if (s === 1) {
          point.set(x,0,0).applyMatrix4(frame.matrix)
          // The road layout and traffic route checks also sample the ends of parked cars.
          obstacles.push([point.x, point.z, .74])
        }
      }
    }
  }
  function pole(major) {
    add(round, 0x776455, 0,3.5,0, .115,7,.115)
    add(box, 0x3d4041, 0,6.73,0, .12,.13,1.3)
    for (const z of [-.56,.56]) add(round, 0x374e50, 0,6.88,z, .07,.18,.07)
    if (major) {
      add(round, chrome, 0,6,.83, .055,1.74,.055, 1.32)
      add(box, 0x525e64, 0,6.21,1.92, .32,.11,.74)
      add(box, 0xffe9a3, 0,6.13,1.92, .29,.06,.63)
    }
  }
  function wires(a, b) {
    for (const side of [-.56,.56]) {
      const from = new THREE.Vector3(0,6.94,side).applyMatrix4(a)
      const to = new THREE.Vector3(0,6.94,side).applyMatrix4(b)
      for (let i = 0; i < 4; i++) {
        const p = new THREE.Vector3().lerpVectors(from, to, i/4)
        const q = new THREE.Vector3().lerpVectors(from, to, (i+1)/4)
        p.y -= .16*i*(4-i)
        q.y -= .16*(i+1)*(3-i)
        part.position.lerpVectors(p,q,.5)
        part.scale.set(.017,p.distanceTo(q),.017)
        part.quaternion.setFromUnitVectors(up,q.sub(p).normalize())
        part.updateMatrix()
        batches.get(box).push([part.matrix.clone(),rubber])
      }
    }
  }

  const segments = []
  for (const [type,,line] of roads) {
    const width = roadWidths[type]
    if (!width) continue
    let along = 0
    for (let i=2; i<line.length; i+=2) {
      const x = line[i-2], z = line[i-1], dx = line[i]-x, dz = line[i+1]-z
      const length = Math.hypot(dx,dz)
      if (!length) continue
      if (Math.hypot(cx-x,cz-z) < 130 + length)
        segments.push({line,x,z,dx:dx/length,dz:dz/length,length,width,along})
      along += length
    }
  }
  function occupied(x,z,r) {
    return blocked(x,z,r) || obstacles.some(([u,v,w]) => (u-x)**2+(v-z)**2 < (r+w)**2)
  }
  function clear(x,z,r,road) {
    if (occupied(x,z,r)||onCrossing(x,z,r)&&r>.16) return false
    // Keep side streets and junctions clear of parked vehicles and trees.
    return !segments.some(s => {
      if (s.line === road) return false
      const t = Math.max(0,Math.min(s.length,(x-s.x)*s.dx+(z-s.z)*s.dz))
      return (x-s.x-t*s.dx)**2 + (z-s.z-t*s.dz)**2 < (s.width/2+r)**2
    })
  }
  const layout=group.userData.junctions=junctions(segments,blocked)
  function onCrossing(x,z,margin){
    return layout.crossings.some(p=>Math.abs((x-p.x)*p.dx+(z-p.z)*p.dz)<p.width/2+2+margin &&
      Math.abs((x-p.x)*p.dz-(z-p.z)*p.dx)<1.65+margin)
  }
  const lamps=group.userData.lamps=[]
  let last, previous
  for (const {line,x,z,dx,dz,length,width,along} of segments) {
    if (width < 5) continue
    if (last !== line) previous = null
    last = line
    const major = width >= 8, angle = Math.atan2(-dz,dx)
    for (let n=Math.ceil((along-8)/12); n*12+8 < along+length; n++) {
      const t = n*12+8-along, u = x+t*dx, v = z+t*dz
      if (Math.hypot(cx-u,cz-v) > 110) continue
      const rand = Math.abs(Math.sin(u*7+v*19)*45137) % 1
      if (n%2 === 0 && width >= 6) {
        const a = u+dz*(width/2+.4), b = v-dx*(width/2+.4)
        if (clear(a,b,.25,line)) {
          place(a,b,angle)
          pole(major)
          if(major)lamps.push([a-dz*1.92,b+dx*1.92])
          obstacles.push([a,b,.18])
          const current = frame.matrix.clone()
          if (previous && Math.hypot(a-previous.elements[12],b-previous.elements[14]) < 49)
            wires(previous,current)
          previous = current
        }
      }
      if (major && rand < .39 && t > 2 && t < length-2) {
        const side = rand < .195 ? -1 : 1
        const a = u-dz*side*(width/2-1), b = v+dx*side*(width/2-1)
        if (clear(a,b,1.3,line) && !blocked(a-2*dx,b-2*dz) && !blocked(a+2*dx,b+2*dz)) {
          car(a,b,angle+(side>0 ? Math.PI : 0),paint[Math.floor(rand/.39*paint.length)])
        }
      }
      if (rand > .34) {
        const side = n%2 && rand>.72 ? -1 : 1
        const a = u-dz*side*(width/2+2.12), b = v+dx*side*(width/2+2.12)
        if (clear(a,b,.75,line)) {
          trees.push([a,elevation(a,b),b,4.3+rand*3.5])
          obstacles.push([a,b,.28])
        }
      }
    }
  }
  const paths = []
  paths.crossings=layout.crossings
  for (const {line,x,z,dx,dz,length,width} of segments) {
    if (width < 6) continue
    const count = Math.ceil(length/1.2), step = length/count
    const angle = Math.atan2(-dz,dx)
    for (const side of [-1,1]) {
      let path
      for (let i=0; i<count; i++) {
        const t = (i+.5)*step
        const a = x+dx*t-dz*side*(width/2+.44), b = z+dz*t+dx*side*(width/2+.44)
        if (Math.hypot(a-cx,b-cz)>93 || !clear(a,b,.16,line)) {
          path = null
          continue
        }
        place(a,b,angle)
        frame.rotation.z = Math.atan(elevation(a+dx*.5,b+dz*.5)-elevation(a-dx*.5,b-dz*.5))
        frame.updateMatrix()
        const ramp=onCrossing(a,b,0)
        add(box, i%3 ? 0xaca18e : 0x968f84, 0,ramp?-.06:.012,0, step-.012,.15,.22)
        if(!ramp&&i%21===3){
          add(box,0x2a2c2b,0,-.012,-.30*side,.68,.022,.34)
          for(let slot=-3;slot<=3;slot++)add(box,0x77756a,slot*.09,.003,-.30*side,.032,.018,.31)
        }
        if(!ramp&&i%41===19&&side===1&&width>=8){
          add(round,0x4a4945,0,.003,-1.64,.35,.024,.35)
          add(round,0x757067,0,.019,-1.64,.30,.012,.30)
          for(let s=-2;s<=2;s++)add(box,0x54514b,0,.027,-1.64+s*.087,.42,.009,.032)
        }

        const u = a-dz*side*.8, v = b+dx*side*.8
        if (occupied(u,v,.48)) path = null
        else if (!path) path = {x:u,z:v,dx,dz,side,length:0,distance:Math.hypot(u-cx,v-cz)}
        else {
          path.length += step
          path.distance = Math.min(path.distance,Math.hypot(u-cx,v-cz))
          if (path.length>=11 && path.length-step<11) paths.push(path)
        }
      }
    }
  }
  const color = new THREE.Color()
  for (const [geo, parts] of batches) {
    const mesh = new THREE.InstancedMesh(geo, finish, parts.length)
    parts.forEach(([matrix, paint], i) => {
      mesh.setMatrixAt(i,matrix)
      mesh.setColorAt(i,color.set(paint))
    })
    mesh.castShadow = mesh.receiveShadow = true
    group.add(mesh)
  }
  return paths.sort((a,b)=>a.distance-b.distance)
}
