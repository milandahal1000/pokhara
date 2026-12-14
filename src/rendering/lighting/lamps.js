import * as T from '../../../vendor/three.module.min.js'

export function streetLights(settings){
  const lens=new T.ShaderMaterial({
    uniforms:{night:settings.environment.night},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        gl_PointSize=clamp(1040./max(1.,-p.z),4.,96.);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      uniform float night;
      void main(){
        float d=length(gl_PointCoord-.5);
        gl_FragColor=vec4(1.,.63,.23,night*(exp(-10.*d)*.86+1.-smoothstep(.032,.094,d)));
      }`
  })
  const pools=new T.ShaderMaterial({
    uniforms:{night:settings.environment.night,wet:settings.environment.wet},
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      varying vec2 st;
      void main(){
        st=uv;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 st;
      uniform float night,wet;
      void main(){
        float d=length(st-.5);
        gl_FragColor=vec4(.9,.53,.2,night*(.17+.06*wet)*(1.-smoothstep(0.,.49,d)));
      }`
  })
  const plane=new T.PlaneGeometry(9,9).rotateX(-Math.PI/2)
  return (district,elevation)=>{
    const lamps=district.userData.lamps
    if(!lamps.length)return
    const discs=new T.InstancedMesh(plane,pools,lamps.length)
    const points=[],pose=new T.Object3D()
    lamps.forEach(([x,z],i)=>{
      const y=elevation(x,z)
      points.push(x,y+6.08,z)
      pose.position.set(x,y+.025,z)
      pose.rotation.set(Math.atan((elevation(x,z-1)-elevation(x,z+1))*.5),0,
        Math.atan((elevation(x+1,z)-elevation(x-1,z))*.5))
      pose.updateMatrix()
      discs.setMatrixAt(i,pose.matrix)
    })
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
    district.add(new T.Points(geo,lens),discs)
  }
}
