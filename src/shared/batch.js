import * as T from '../../vendor/three.module.min.js'

const box = new T.BoxGeometry()
const drum = new T.CylinderGeometry(1,1,1,16)
const paint = new T.MeshLambertMaterial()

export function batch(parent) {
  const pending=new Map(), part=new T.Object3D()
  function add(geo,color,x,y,z,w,h,d,yaw=0,pitch=0,roll=0) {
    part.position.set(x,y,z)
    part.scale.set(w,h,d)
    part.rotation.set(pitch,yaw,roll,'YXZ')
    part.updateMatrix()
    if(!pending.has(geo))pending.set(geo,[])
    pending.get(geo).push([part.matrix.clone(),color])
  }
  function finish(material=paint) {
    const tint=new T.Color()
    for(const [geo,items] of pending) {
      const mesh=new T.InstancedMesh(geo,material,items.length)
      items.forEach(([matrix,color],i)=>{
        mesh.setMatrixAt(i,matrix)
        mesh.setColorAt(i,tint.set(color))
      })
      mesh.castShadow=mesh.receiveShadow=true
      parent.add(mesh)
    }
  }
  return {add,box:add.bind(null,box),round:add.bind(null,drum),finish}
}
