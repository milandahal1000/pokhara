import * as T from '../../../vendor/three.module.min.js'
import {qualityFor} from '../graphics/profiles.js'

// Use the scene depth for contact shadows, including on moving people and thin handrails.
const occlusion = `
  uniform highp sampler2D depth;
  uniform vec2 pixel,frustum;
  uniform vec2 clip;
  varying vec2 coord;

  vec3 positionAt(vec2 p) {
    vec2 index=clamp(floor(p/pixel),vec2(0.),vec2(textureSize(depth,0))-1.);
    float z=texelFetch(depth,ivec2(index),0).x;
    p=(index+.5)*pixel;
    float d=clip.x/(1.-z*(1.-clip.x/clip.y));
    return vec3((2.*p-1.)*frustum,-1.)*d;
  }
  vec3 tangent(vec2 uv,vec3 origin,vec2 delta) {
    vec3 a=positionAt(uv+delta)-origin;
    vec3 b=origin-positionAt(uv-delta);
    return abs(a.z)<abs(b.z)?a:b;
  }
  void main(){
    vec2 center=(floor(coord/pixel+.1)+.5)*pixel;
    vec3 p=positionAt(center);
    if(p.z< -75.){gl_FragColor=vec4(1.);return;}
    vec3 normal=normalize(cross(tangent(center,p,vec2(pixel.x,0.)),tangent(center,p,vec2(0.,pixel.y))));
    float angle=6.283185*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00583))));
    vec2 v=vec2(cos(angle),sin(angle));
    float radius=clamp(-.36/p.z,.009,.23);
    float shade=0.;
    for(int i=0;i<16;i++){
      v=mat2(-.73737,.67549,-.67549,-.73737)*v;
      float r=(float(i)+1.)/16.;
      vec2 uv=center+v/frustum*radius*(.05+.95*r*r);
      vec3 diff=positionAt(uv)-p;
      float d2=dot(diff,diff);
      float facing=max(0.,(dot(normal,diff)-.0003*abs(p.z))*inversesqrt(.00001+d2)-.055);
      shade+=facing*max(0.,1.-d2*1.1);
    }
    gl_FragColor=vec4(max(.27,1.-.144*shade),0.,0.,1.);
  }
`

// Sample the sun once per corner of the fullscreen quad, instead of per pixel.
const filmVertex = `
  varying vec2 coord;
  varying float glare;
  uniform highp sampler2D depth;
  uniform vec2 pixel,clip;
  uniform vec3 sun;
  uniform float lightStrength;
  void main(){
    coord=uv;
    gl_Position=vec4(position.xy,0.,1.);
    glare=0.;
    float edge=max(abs(sun.x-.5),abs(sun.y-.5));
    if(sun.z<=0.||edge>=.5||lightStrength<=0.)return;
    vec2 radius=vec2(pixel.x/pixel.y,1.)*.006;
    for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
      float z=texture2D(depth,sun.xy+vec2(float(x),float(y))*radius).r;
      float d=clip.x/(1.-z*(1.-clip.x/clip.y));
      glare+=smoothstep(500.,1300.,d);
    }
    glare*=lightStrength*sun.z*(1.-smoothstep(.44,.5,edge))/9.;
  }
`

const finish = `
  varying vec2 coord;
  varying float glare;
  uniform sampler2D rgb,shadow;
  uniform highp sampler2D depth;
  uniform vec2 pixel,clip;
  uniform vec3 sun;
  uniform bool contacts;
  float distanceAt(vec2 p){
    return clip.x/(1.-texture2D(depth,p).x*(1.-clip.x/clip.y));
  }
  void main() {
    vec3 c=texture2D(rgb,coord).rgb;
    float d=distanceAt(coord);
    if(contacts&&d<75.){
      float sum=0.,weights=.0001;
      for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++) {
        vec2 p=coord+vec2(float(x),float(y))*pixel*1.65;
        float w=1./(1.+abs(distanceAt(p)-d)*32./max(d*.15,1.));
        sum+=w*texture2D(shadow,p).r;
        weights+=w;
      }
      c*=mix(sum/weights,1.,smoothstep(28.,75.,d));
    }
    vec2 centered=coord-.5;
    float glow=length((coord-sun.xy)*vec2(pixel.y/pixel.x,1.));
    c+=glare*vec3(1.,.71,.44)*(.11*exp(-glow*3.4)+.24*exp(-glow*16.));
    c*=1.13-.29*dot(centered,centered);
    // Preserve texture in both sunlit white plaster and shaded wood.
    c=max(vec3(0.),c-.003);
    c=c*(1.42*c+.52)/(c*(1.31*c+1.04)+.407);
    float luma=dot(c,vec3(.22,.68,.10));
    c=mix(vec3(luma),c,1.025);
    c+=vec3(.002,.003,.005)*exp(-luma*10.);
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
    float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00583))))-.5;
    gl_FragColor.rgb+=grain*.012;
  }
`

export function lighting(renderer,camera,sun,settings){
  const hdr=renderer.extensions.has('EXT_color_buffer_float')
  const frame=new T.WebGLRenderTarget(1,1,{
    type:hdr?T.HalfFloatType:T.UnsignedByteType,
    samples:0,
    depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)
  })
  const shade=new T.WebGLRenderTarget(1,1,{depthBuffer:false,format:T.RedFormat})
  const uniforms={
    contacts:{value:true},lightStrength:{value:1},
    depth:{value:frame.depthTexture},rgb:{value:frame.texture},shadow:{value:shade.texture},
    clip:{value:new T.Vector2(camera.near,camera.far)},pixel:{value:new T.Vector2()},
    frustum:{value:new T.Vector2()},sun:{value:new T.Vector3()}
  }
  function pass(fragmentShader,vertexShader) {
    return new T.ShaderMaterial({
      depthTest:false,depthWrite:false,uniforms,fragmentShader,
      vertexShader
    })
  }
  const contact=pass(occlusion,'varying vec2 coord; void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}')
  const film=pass(finish,filmVertex)
  const rect=new T.Mesh(new T.PlaneGeometry(2,2),contact)
  const ortho=new T.OrthographicCamera(-1,1,1,-1,0,1)
  rect.frustumCulled=false
  const sunDirection=new T.Vector3(),inverse=new T.Quaternion()
  return scene=>{
    const {width,height}=renderer.domElement
    const contacts=qualityFor(settings,'contacts')
    const active=contacts!=='low'
    uniforms.contacts.value=active
    uniforms.lightStrength.value=(1-settings.environment.night.value)*(1-settings.environment.cloud.value)
    const samples=Math.min(renderer.capabilities.maxSamples,settings.profile.samples)
    if(samples!==frame.samples){
      frame.dispose()
      frame.samples=samples
    }
    if(width!==frame.width||height!==frame.height||!uniforms.pixel.value.x){
      frame.setSize(width,height)
      uniforms.pixel.value.set(1/width,1/height)
    }
    const scale=contacts==='high' ? .75 : .5
    shade.setSize(active?Math.ceil(width*scale):1,active?Math.ceil(height*scale):1)
    const m=camera.projectionMatrix.elements
    uniforms.frustum.value.set(1/m[0],1/m[5])
    sunDirection.subVectors(sun.position,sun.target.position).normalize().applyQuaternion(inverse.copy(camera.quaternion).invert())
    const {x,y,z}=sunDirection
    const facing=Math.max(.01,-z)
    uniforms.sun.value.set(.5+x*m[0]/(2*facing),.5+y*m[5]/(2*facing),-z)
    renderer.setRenderTarget(frame)
    renderer.render(scene,camera)
    if(active){
      rect.material=contact
      renderer.setRenderTarget(shade)
      renderer.render(rect,ortho)
    }
    rect.material=film
    renderer.setRenderTarget(null)
    renderer.render(rect,ortho)
  }
}
