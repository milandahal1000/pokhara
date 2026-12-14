import * as T from '../../../vendor/three.module.min.js'
import {trace,atmosphere,slopeColor} from './landscape.js'

// Extend the walkable 448 m patch with the same measured terrain at a coarser scale.
export function valley(scene,city,elevation,sky){
  const span=4096
  const geo=new T.PlaneGeometry(span,span,256,256)
  const mask=document.createElement('canvas')
  mask.width=mask.height=1024
  const ctx=mask.getContext('2d')
  const lakes=new T.CanvasTexture(mask)
  const material=new T.ShaderMaterial({
    uniforms:{...sky,lakes:{value:lakes},mist:{value:scene.fog.color}},
    vertexShader:`
      varying vec3 site;
      varying vec2 offset;
      varying vec3 slope;
      void main(){
        site=(modelMatrix*vec4(position,1.)).xyz;
        slope=mat3(modelMatrix)*normal;
        offset=position.xy;
        gl_Position=projectionMatrix*viewMatrix*vec4(site,1.);
      }`,
    fragmentShader:atmosphere+slopeColor+`
      varying vec3 site;
      varying vec2 offset;
      varying vec3 slope;
      uniform vec3 mist;
      uniform sampler2D lakes;
      void main(){
        float edge=max(abs(offset.x),abs(offset.y));
        if(edge<220.)discard;
        float d=length(site-cameraPosition);
        float water=texture2D(lakes,offset/4096.+.5).r;
        float light=.75+.37*dot(normalize(slope),sunDir);
        vec3 land=hillside(site.xz,light);
        vec3 terrain=mix(land,vec3(.10,.29,.35),water)*(1.-.87*night)*(1.-.33*cloud);
        vec3 ray=normalize(site-cameraPosition);
        // Blend the measured slopes into the same distant ridges seen above the mesh.
        float haze=smoothstep(215.,1830.,d)+smoothstep(.015,.21,ray.y)*.74*smoothstep(224.,410.,edge);
        vec3 backdrop=mix(mist,horizon(ray),1.-smoothstep(.05,.56,-ray.y));
        terrain=mix(terrain,mist,clamp((d-220.)*(.00028+.0007*rain),.0,.8));
        gl_FragColor=vec4(mix(terrain,backdrop,min(1.,haze)),1.);
      }`
  })
  const mesh=new T.Mesh(geo,material)
  mesh.rotation.x=-Math.PI/2
  mesh.layers.enable(1)
  scene.add(mesh)
  return (x,z)=>{
    mesh.position.set(x,0,z)
    const p=geo.attributes.position
    for(let i=0;i<p.count;i++){
      const u=p.getX(i),v=p.getY(i)
      p.setZ(i,elevation(x+u,z-v)-.04)
    }
    p.needsUpdate=true
    geo.computeVertexNormals()
    geo.computeBoundingSphere()
    const {water,islands}=city.nearby(x,z,span/2)
    ctx.setTransform(1,0,0,1,0,0)
    ctx.fillStyle='black'
    ctx.fillRect(0,0,1024,1024)
    ctx.translate(512,512)
    ctx.scale(.25,.25)
    ctx.translate(-x,-z)
    ctx.fillStyle='white'
    for(const outline of water){trace(ctx,outline);ctx.fill()}
    ctx.fillStyle='black'
    for(const outline of islands){trace(ctx,outline);ctx.fill()}
    lakes.needsUpdate=true
  }
}
