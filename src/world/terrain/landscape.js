import * as T from '../../../vendor/three.module.min.js'
import {waterLevel,start} from '../city.js'
import {roadWidths,pathWidth} from '../roads/street.js'
import {paintCrossings} from '../roads/junctions.js'
import {windClock,windGLSL} from '../vegetation/foliage.js'
import {profiles,qualityFor} from '../../rendering/graphics/profiles.js'

// Match the edge of the detailed ground to the coarser valley mesh.
export const slopeColor=`
  vec3 hillside(vec2 site,float light){
    float trees=texture2D(grain,site/1200.).r*.54+texture2D(grain,site/4010.).r*.46;
    return mix(vec3(.026,.068,.031),vec3(.135,.194,.095),trees)*light;
  }
`

export const atmosphere=`
  uniform sampler2D panorama,hills;
  uniform vec3 sunDir;
  uniform sampler2D grain;
  uniform float seconds,night,cloud,rain,twilight;
  varying vec3 world;
  vec3 horizon(vec3 d) {
    float a=atan(d.x,-d.z);
    // Lower the distant ridgeline in hilltop views. Fade the bottom edge
    // into valley haze before the panorama can stretch below the horizon.
    float highland=smoothstep(12.,145.,cameraPosition.y);
    float h=asin(clamp(d.y,-1.,1.))+.15*highland;
    float southeast=smoothstep(.39,.755,abs(a+.05));
    float u=(a+.076)/1.5+.457;
    float v=.086+h*2.80;
    vec3 north=texture2D(panorama,vec2(u,v)).rgb;
    vec2 southUV=vec2((mod(a+6.283185,6.283185)-.39)/5.505,.058+h*1.56);
    vec3 south=texture2D(hills,southUV).rgb;
    vec3 high=mix(vec3(.084,.30,.66),vec3(.024,.082,.21),smoothstep(.35,1.55,h));
    north=mix(north,high,smoothstep(.78,1.15,v));
    south=mix(south,high,smoothstep(.70,1.15,southUV.y));
    vec3 col=mix(north,south,southeast);
    vec3 haze=mix(vec3(.15,.255,.32),vec3(.28,.44,.56),smoothstep(-.24,.01,h));
    col=mix(col,haze,(1.-smoothstep(-.027,.047,h))*highland);
    float alignment=max(0.,dot(d,sunDir));
    col=mix(col,vec3(.78,.88,1.),.014+.11*pow(alignment,5.));
    col+=vec3(1.,.65,.32)*(.68*pow(alignment,14.)+2.6*pow(alignment,120.)+15.*pow(alignment,3400.));
    vec2 skyUV=d.xz/max(.08,d.y+.08)*.061+vec2(-.002,.001)*seconds;
    float vapor=.56*texture2D(grain,skyUV).r+.32*texture2D(grain,skyUV*2.3).r+.12*texture2D(grain,skyUV*5.7).r;
    float cover=smoothstep(.6-.5*cloud,.94-.49*cloud,vapor)*smoothstep(.04,.28,h);
    vec3 litCloud=mix(vec3(.75,.86,.95),vec3(.13,.17,.215),cloud*.83+rain*.17);
    col=mix(col,litCloud*(.54+.59*vapor),cover*(.14+.79*cloud));
    col=mix(col,vec3(.19,.237,.29),cloud*.53);
    col=mix(col,col*vec3(1.6,.61,.45)+vec3(.31,.071,.028)*exp(-abs(h)*4.),twilight*(1.-cloud*.75));
    vec2 stars=vec2(a,h)*160.;
    float star=step(.984,texture2D(grain,(floor(stars)+.5)/256.).r)*smoothstep(.11,.32,h);
    star*=1.-smoothstep(.04,.27,length(fract(stars)-.5));
    vec3 skyNight=vec3(.008,.014,.044)+min(col,vec3(1.))*vec3(.035,.049,.076)+vec3(.85*star*(1.-cloud));
    skyNight+=vec3(.8,.88,1.)*(smoothstep(.99979,.99994,alignment)+.11*pow(alignment,188.))*(1.-cloud);
    return mix(col,skyNight,night);
  }
`

export function addHorizon(scene,{himalaya,foothills,noise},sunDir,settings) {
  const vertexShader=`varying vec3 world;
  void main(){
    world=(modelMatrix*vec4(position,1.)).xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
  }`
  const mirror=new T.PerspectiveCamera()
  const reflection=new T.WebGLRenderTarget(640,400)
  const uniforms={
    ...settings.environment,panorama:{value:himalaya},hills:{value:foothills},grain:{value:noise},seconds:{value:0},
    sunDir:{value:sunDir},viewReflection:{value:reflection.texture},mirrorPV:{value:new T.Matrix4()},lakeView:{value:false},rowboat:{value:new T.Vector4()}
  }
  const skybox=new T.Mesh(new T.SphereGeometry(3460,40,24),new T.ShaderMaterial({
    vertexShader,uniforms,side:T.BackSide,depthWrite:false,
    fragmentShader: atmosphere+`void main(){gl_FragColor=vec4(horizon(normalize(world-cameraPosition)),1.);}`
  }))
  skybox.layers.enable(1)
  skybox.renderOrder=4
  const lake=new T.Mesh(new T.PlaneGeometry(span,span,224,224),new T.ShaderMaterial({
    uniforms,vertexShader,
    fragmentShader: atmosphere+`
    uniform sampler2D viewReflection;
    uniform bool lakeView;
    uniform vec4 rowboat;
    uniform mat4 mirrorPV;
    float n(vec2 p) {return texture2D(grain,p/256.).r-.5;}
    float waveHeight(vec2 p,float t) {
      return .11*sin(dot(p,vec2(.86,.5))*.34+t*1.08)
        +.052*sin(dot(p,vec2(-.46,.89))*.67-t*1.47)
        +.021*sin(dot(p,vec2(.16,-.99))*1.31+t*1.93)
        +.009*sin(dot(p,vec2(.91,-.41))*2.1-t*2.42);
    }
    vec2 waveSlope(vec2 p,float t) {
      vec2 a=vec2(.86,.5),b=vec2(-.46,.89),c=vec2(.16,-.99),d=vec2(.91,-.41);
      return a*(.11*.34*cos(dot(p,a)*.34+t*1.08))
        +b*(.052*.67*cos(dot(p,b)*.67-t*1.47))
        +c*(.021*1.31*cos(dot(p,c)*1.31+t*1.93))
        +d*(.009*2.1*cos(dot(p,d)*2.1-t*2.42));
    }
    void main() {
      vec3 ray=world-cameraPosition;
      float dist=length(ray);
      vec3 view=normalize(ray);
      vec2 wave=waveSlope(world.xz,seconds*.81)*mix(1.,.25,smoothstep(18.,130.,dist));
      vec2 ripples=world.xz*vec2(2.4,6.8)+vec2(.55,-1.25)*seconds;
      wave+=vec2(n(ripples),n(ripples+31.))*(.037+.024*rain)*(1.-smoothstep(8.,48.,dist));
      wave+=rain*vec2(n(world.xz*27.+seconds*8.),n(world.xz*26.-seconds*9.))*.035;
      vec3 normal=normalize(vec3(-wave.x,1.,-wave.y));
      vec3 r=reflect(view,normal);
      vec3 reflected=horizon(vec3(r.x,abs(r.y),r.z));
      vec4 projected=mirrorPV*vec4(world,1.);
      if(lakeView && projected.w>0.){
        vec2 uv=projected.xy/projected.w*.5+.5+wave*vec2(.12,.2);
        vec2 edge=abs(uv-.5);
        float fade=1.-smoothstep(.46,.5,max(edge.x,edge.y));
        reflected=mix(reflected,texture2D(viewReflection,uv).rgb,fade*(1.-smoothstep(80.,190.,dist)));
      }
      float facing=max(0.,dot(-view,normal));
      float fresnel=.025+.975*pow(1.-facing,5.);
      vec3 water=vec3(.012,.19,.23)+vec3(.002,.018,.022)*n(world.xz*.72+seconds*.06);
      vec3 surface=mix(water,reflected*vec3(.84,.93,1.),.08+.84*fresnel);
      float light=max(0.,dot(r,sunDir));
      surface+=vec3(1.,.88,.68)*(1.1*pow(light,140.)+.2*pow(light,34.));
      float crest=.5+.5*sin(waveHeight(world.xz,seconds*.81)*19.);
      surface+=vec3(.20,.37,.39)*smoothstep(.88,.99,crest)*.10;
      surface*=mix(1.,.16,night)*(1.-.39*cloud);
      if(abs(rowboat.w)>.05 && dist<34.){
        vec2 offset=world.xz-rowboat.xy;
        vec2 aft=vec2(sin(rowboat.z),cos(rowboat.z))*sign(rowboat.w);
        float z=dot(offset,aft)+2.45;
        float x=abs(dot(offset,vec2(aft.y,-aft.x)));
        float edge=x-.35*sqrt(max(0.,z))-.12*z+wave.x*3.;
        float trail=smoothstep(0.,.85,z)*(1.-smoothstep(2.,12.,z));
        float froth=1.-smoothstep(.025,.12+max(0.,z)*.06,abs(edge));
        float ripple=pow(max(0.,cos(edge*13.+seconds*4.)),6.);
        float bubbles=.55+n(world.xz*35.-aft*seconds*11.);
        surface+=vec3(.66,.85,.78)*trail*(froth*bubbles+.14*ripple*(1.-smoothstep(.1,1.,abs(edge))))*min(1.,abs(rowboat.w)*.26);
      }
      gl_FragColor=vec4(mix(surface,vec3(.10,.29,.35)*(1.-.87*night)*(1.-.33*cloud),smoothstep(80.,222.,dist)),1.);
    }`
  }))
  lake.rotation.x=-Math.PI/2
  scene.add(skybox,lake)
  lake.renderOrder=2
  const looking=new T.Vector3()
  return {
    uniforms,
    update(renderer,camera,time,boat,speed){
      if(boat)uniforms.rowboat.value.set(boat.position.x,boat.position.z,boat.rotation.y,speed)
      else uniforms.rowboat.value.w=0
      uniforms.seconds.value=time
      const {x,y,z}=camera.position
      const level=qualityFor(settings,'reflections')
      const size=profiles[level].reflection
      if(!size&&reflection.width>1)reflection.setSize(1,1)
      if(size&&size!==reflection.width)reflection.setSize(size,size*5/8)
      const nearby=!!size&&lake.visible && y>waterLevel+.02 && y<30 && x<1100 && z<1770 && z> -2650
      uniforms.lakeView.value=nearby
      if(nearby){
        mirror.layers.set(level==='high'?0:1)
        // Reflect the camera across the level lake. The sky and the boats share this pass.
        mirror.position.set(x,2*waterLevel-y,z)
        camera.getWorldDirection(looking)
        looking.y*=-1
        mirror.lookAt(looking.add(mirror.position))
        mirror.projectionMatrix.copy(camera.projectionMatrix)
        mirror.updateMatrixWorld()
        uniforms.mirrorPV.value.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
        skybox.position.copy(mirror.position)
        lake.visible=false
        const target=renderer.getRenderTarget(),shadowAutoUpdate=renderer.shadowMap.autoUpdate
        renderer.shadowMap.autoUpdate=false
        renderer.setRenderTarget(reflection)
        try{renderer.render(scene,mirror)}
        finally{
          renderer.setRenderTarget(target)
          renderer.shadowMap.autoUpdate=shadowAutoUpdate
          lake.visible=true
        }
      }
      skybox.position.copy(camera.position)
    },
    place(x,z,elevation,local){
      lake.visible=local.water.length>0 || local.roads.some(([type])=>type==='river')
      if(lake.visible)conform(lake,x,z,elevation,waterLevel)
    }
  }
}

export function trace(ctx,p) {
  ctx.beginPath()
  ctx.moveTo(p[0],p[1])
  for(let i=2;i<p.length;i+=2) ctx.lineTo(p[i],p[i+1])
}

function conform(mesh,x,z,elevation,base){
  mesh.position.set(x,base,z)
  const p=mesh.geometry.attributes.position
  for(let i=0;i<p.count;i++){
    p.setZ(i,elevation(x+p.getX(i),z-p.getY(i)))
  }
  p.needsUpdate=true
  mesh.geometry.computeVertexNormals()
  mesh.geometry.computeBoundingSphere()
}
const span=448

// A moving patch of world-anchored blades. Roots use the same height triangles
// and the same land mask as the ground underneath them.
function grassPatch(scene,floor,map,offset,settings) {
  const blades={value:settings.profile.grass}
  const heights=new T.DataTexture(new Float32Array(225*225),225,225,T.RedFormat,T.FloatType)
  const geo=new T.InstancedBufferGeometry()
  const points=[],colors=[],indices=[]
  for(let i=0;i<7;i++){
    const a=i*2.4,c=Math.cos(a),s=Math.sin(a),n=points.length/3
    const h=.115+.055*Math.cos(i*1.3)
    for(const [y,w,d] of [[0,.012,.042],[.55,.008,.069],[1,0,.107]]){
      for(const side of w?[-1,1]:[1]){
        points.push(c*d-s*w*side,y*h,s*d+c*w*side)
        colors.push(.029+y*.22,.055+y*.31,.009+y*.044)
      }
    }
    indices.push(n,n+1,n+2,n+2,n+1,n+3,n+2,n+3,n+4)
  }
  geo.setIndex(indices)
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.computeVertexNormals()
  geo.instanceCount=64*64
  const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  mat.onBeforeCompile=shader=>{
    shader.uniforms.seconds=windClock
    shader.uniforms.land={value:map}
    shader.uniforms.sideCount=blades
    shader.uniforms.grid={value:heights}
    shader.uniforms.center={value:offset}
    shader.vertexShader=windGLSL+`
      uniform highp sampler2D land,grid;
      uniform vec2 center;
      uniform int sideCount;
      float level(vec2 p){
        ivec2 cell=ivec2(p);
        vec2 f=fract(p);
        if(f.x+f.y>1.){
          float a=texelFetch(grid,cell+ivec2(1),0).r;
          return a+(1.-f.y)*(texelFetch(grid,cell+ivec2(1,0),0).r-a)
                  +(1.-f.x)*(texelFetch(grid,cell+ivec2(0,1),0).r-a);
        }
        float a=texelFetch(grid,cell,0).r;
        return a+f.x*(texelFetch(grid,cell+ivec2(1,0),0).r-a)
                +f.y*(texelFetch(grid,cell+ivec2(0,1),0).r-a);
      }
    `+shader.vertexShader.replace('#include <begin_vertex>',`
      vec2 focus=cameraPosition.xz-vec2(viewMatrix[0].z,viewMatrix[2].z)*5.6;
      vec2 cell=floor(focus*4.)+vec2(gl_InstanceID%sideCount,gl_InstanceID/sideCount)-float(sideCount)*.5;
      vec3 seed=fract(cell.xyx*vec3(.1031,.103,.0973));
      seed+=dot(seed,seed.yzx+33.33);
      seed=fract((seed.xxy+seed.yzz)*seed.zyx);
      vec2 p=(cell+seed.xy)*.25;
      vec2 landUv=(p*vec2(1.,-1.)-center)/448.+.5;
      vec4 surface=textureLod(land,landUv,0.);
      float width=1.-smoothstep(1.2+seed.z*2.,float(sideCount)*.12,distance(focus,p));
      vec3 transformed=vec3(0.);
      if(surface.a>.96&&surface.g+surface.b<.06&&width>0.){
        float a=seed.z*6.283;
        vec3 blade=position*(.72+seed.x*.79)*width;
        blade.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*blade.xz;
        float gust=gustAt(p);
        float flex=blade.y*position.y*4.8;
        blade.xz+=windDirection*flex*(gust+.18*sin(seconds*5.+a));
        blade.y-=flex*gust*.17;
        vec2 g=vec2(landUv.x,1.-landUv.y)*224.;
        transformed=blade+vec3(p.x,level(g)-.033,p.y);
        vColor.rgb*=.72+.4*seed.y+.29*gust;
        vColor.rgb+=vec3(.088,.129,.021)*(1.-width);
      }
    `)
  }
  const grass=new T.Mesh(geo,mat)
  grass.frustumCulled=false
  grass.receiveShadow=true
  scene.add(grass)
  return ()=>{
    blades.value=settings.profile.grass
    geo.instanceCount=blades.value**2
    const vertices=floor.geometry.attributes.position
    for(let i=0;i<vertices.count;i++)heights.image.data[i]=vertices.getZ(i)
    heights.needsUpdate=true
  }
}

export function makeGround(scene,{paving,brick_pavement_03,asphalt_04,leafy_grass,grass_normal,brick_normal,asphalt_normal,noise},elevation,settings) {
  const buffer=document.createElement('canvas')
  buffer.width=buffer.height=2048
  const ctx=buffer.getContext('2d')
  const map=new T.CanvasTexture(buffer)
  map.anisotropy=8
  const mat=new T.MeshLambertMaterial({map,alphaTest:.5})
  mat.onBeforeCompile = shader=>{
    shader.uniforms.seconds=windClock
    Object.assign(shader.uniforms,settings.environment)
    shader.uniforms.slate={value:paving}
    shader.uniforms.brickRelief={value:brick_normal}
    shader.uniforms.roadRelief={value:asphalt_normal}
    shader.uniforms.grassRelief={value:grass_normal}
    shader.uniforms.stone={value:brick_pavement_03}
    shader.uniforms.road={value:asphalt_04}
    shader.uniforms.leafy={value:leafy_grass}
    shader.uniforms.grain={value:noise}
    shader.fragmentShader=windGLSL+'uniform sampler2D slate,stone,grain,road,leafy; uniform float night,wet,rain,cloud;\n'+slopeColor+shader.fragmentShader.replace('#include <map_fragment>',`
      vec4 mask=texture2D(map,vMapUv);
      vec2 p=(vMapUv-.5)*448.+offset;
      float fine=texture2D(grain,p/6.).r;
      float tufts=texture2D(grain,p/140.).r;
      float patches=texture2D(grain,p/1400.).r;
      float gust=gustAt(p*vec2(1.,-1.));
      vec2 grassUV=(p-windDirection*vec2(1.,-1.)*gust*(.031+.047*tufts))/2.4;
      vec3 grass=texture2D(leafy,grassUV).rgb*vec3(.62,.96,.44);
      grass*=mix(vec3(.56,.81,.52),vec3(1.34,1.04,.96),patches*.93+tufts*.39-mask.r*.31);
      grass*=mix(vec3(.88,.92,.8),vec3(1.25,1.17,1.12),gust);
      vec3 asphalt=texture2D(road,p/4.2).rgb*vec3(.59,.66,.74)*(.64+.23*tufts+.35*patches);
      float gutter=1.-smoothstep(.5,.98,mask.g);
      vec3 base=mix(grass,asphalt*(1.-gutter*(.35+.42*tufts)),smoothstep(.08,.48,mask.g));
      vec3 sidewalk=mix(texture2D(stone,p/2.5).rgb,texture2D(slate,p/3.4).rgb*.78,mask.r);
      base=mix(base,sidewalk*(.64+patches*.48+tufts*.24),smoothstep(.28,.64,mask.b));
      float track=smoothstep(.5,.92,min(mask.g,mask.b));
      vec3 soil=vec3(.29,.16,.079)*(.35+.82*tufts+.36*fine)+asphalt*.31;
      base=mix(base,soil,track);
      float stripe=smoothstep(.18,.63,mask.r-.15*tufts+.07*fine)*mask.g;
      base=mix(base,vec3(.74,.72,.62),stripe*(.42+.48*fine));
      float pools=smoothstep(.6,.78,patches*.44+tufts*.41+fine*.15)*smoothstep(.15,.65,mask.g+mask.b);
      base*=1.-wet*(.27+.38*pools);
      diffuseColor*=vec4(base,mask.a);
    `)
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float grazing=1.-abs(normalize(vViewPosition).y);
      float shine=pools*wet*(.3+.7*grazing);
      float ripples=.82+rain*.16*sin(24.*tufts+seconds*7.);
      outgoingLight=mix(outgoingLight,vec3(.31,.43,.56)*ripples*(1.-night*.86),shine*.72);
      #include <opaque_fragment>
    `).replace('#include <fog_fragment>',`
      #include <fog_fragment>
      vec2 edge=abs(vMapUv-.5);
      vec3 hillsideColor=hillside(p*vec2(1.,-1.),.925)*(1.-.87*night)*(1.-.33*cloud);
      gl_FragColor.rgb=mix(gl_FragColor.rgb,hillsideColor,smoothstep(.33,.50,max(edge.x,edge.y)));
    `)
    shader.uniforms.offset={value:offset}
    shader.fragmentShader='uniform vec2 offset; uniform sampler2D brickRelief,roadRelief,grassRelief;\n'+shader.fragmentShader.replace('#include <normal_fragment_maps>',`
      vec2 detail=mix(texture2D(grassRelief,grassUV).xy,texture2D(roadRelief,p/4.2).xy,smoothstep(.06,.54,mask.g));
      detail=mix(detail,texture2D(brickRelief,p/2.5).xy,mask.b*(1.-track));
      vec2 slope=(detail-.5)*vec2(1.3,-1.3)*(1.-mask.b*mask.r);
      normal=normalize(normal+mat3(viewMatrix)*vec3(slope.x,0.,slope.y));
    `)
  }
  const offset=new T.Vector2()
  const floor=new T.Mesh(new T.PlaneGeometry(span,span,224,224),mat)
  floor.rotation.x=-Math.PI/2
  floor.receiveShadow=true
  scene.add(floor)
  const updateGrass=grassPatch(scene,floor,map,offset,settings)
  return (local,x,z,gorge,junctions)=>{
    conform(floor,x,z,elevation,-.021)
    updateGrass()
    offset.set(x,-z)
    ctx.setTransform(1,0,0,1,0,0)
    ctx.fillStyle='#000'
    ctx.fillRect(0,0,2048,2048)
    ctx.translate(1024,1024)
    ctx.scale(2048/span,2048/span)
    ctx.translate(-x,-z)
    ctx.lineJoin=ctx.lineCap='round'
    // Blue is sidewalk, magenta is the apron in front of each building.
    ctx.strokeStyle='#f0f'
    ctx.lineWidth=9
    for(const [,building] of local.buildings){
      trace(ctx,building)
      ctx.closePath()
      ctx.stroke()
    }
    for(const park of local.parks){
      ctx.fillStyle='#f00'
      trace(ctx,park)
      ctx.fill()
    }
    ctx.globalCompositeOperation='destination-out'
    for(const lake of local.water){trace(ctx,lake);ctx.fill()}
    for(const [type,,p] of local.roads) if(type==='river'){
      trace(ctx,p);ctx.lineWidth=12;ctx.stroke()
    }
    ctx.globalCompositeOperation='source-over'
    for(const island of local.islands){trace(ctx,island);ctx.fill()}
    // Lay the courtyards on the terrain, clipping paving to land at the island.
    ctx.globalCompositeOperation='source-atop'
    ctx.fillStyle='#f0f'
    ctx.strokeStyle='#f0f'
    for(const [,building,meta] of local.buildings){
      if(meta?.name==='World Peace Pagoda'){
        ctx.lineWidth=22
        trace(ctx,building)
        ctx.closePath()
        ctx.stroke()
        ctx.lineWidth=4.8
        trace(ctx,[-1498,996,-1458,956])
        ctx.stroke()
      }else if(meta?.name==='Taal Barahi Mandir'){
        ctx.fillRect(-663,269,27,20)
        ctx.lineWidth=3
        trace(ctx,[-655,277,-641,291,-619,291])
        ctx.stroke()
      }
    }
    ctx.globalCompositeOperation='source-over'
    if(gorge){
      // The viewing terrace bridges the gap between the footpath and railing.
      const angle=gorge.yaw+Math.PI/2
      ctx.beginPath()
      ctx.arc(gorge.x,gorge.z,8.95,angle-.86,angle+.86)
      ctx.lineWidth=3.8
      ctx.stroke()
    }
    const ways=local.roads.filter(([t])=>t!=='river')
    for (const [t,,p] of ways) if(roadWidths[t]&&t!=='track'){
      ctx.lineWidth=roadWidths[t]+(roadWidths[t]>=6?4.7:2.7)
      ctx.strokeStyle='#00f'
      trace(ctx,p);ctx.stroke()
    }
    for(const [t,,p] of ways) if(roadWidths[t]>=6) {
      ctx.lineWidth=roadWidths[t]+.84
      ctx.strokeStyle='#008000'
      trace(ctx,p);ctx.stroke()
    }
    for(const [type,name,p] of ways){
      ctx.lineWidth=pathWidth(type,name)
      // Cyan marks unpaved tracks, sharing the road texture's grain without tile seams.
      ctx.strokeStyle=type==='track'?'#0ff':roadWidths[type]||type==='runway'?'#0f0':'#00f'
      trace(ctx,p);ctx.stroke()
    }
    ctx.lineCap='butt'
    ctx.setLineDash([3,4])
    for(const [type,,p] of ways) if(roadWidths[type]>=8||type==='runway'){
      trace(ctx,p)
      ctx.strokeStyle='#ff0'
      ctx.lineWidth=type==='runway'?1:.20
      ctx.stroke()
    }
    ctx.setLineDash([])
    paintCrossings(ctx,junctions)
    // Keep grass off the stone promenade, which extends beyond the mapped footpath.
    ctx.save()
    ctx.translate(start.x,start.z)
    ctx.rotate(start.yaw)
    ctx.fillStyle='#00f'
    ctx.fillRect(-4.25,-60.5,10.5,113)
    ctx.restore()
    map.needsUpdate=true
  }
}
