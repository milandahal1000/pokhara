import * as T from '../../../vendor/three.module.min.js'
import {windClock} from '../vegetation/foliage.js'

const {sin,cos,PI}=Math
// Bearings follow the valley contours so the approach stays on walkable ground.
// Drop heights, widths and ravine depths are artistic approximations in metres.
const profiles={
  "Devi's Falls": [21,7.6,4.8,4.1],
  'Hidden Wild Waterfall': [8,10,2.4,1.6],
  'Synakhudi Jharna': [16,11,3.2,1.7],
  'Royal Twins Waterfall and Canyoning': [2,12,4,1.8],
  'Mello Waterfall': [9,8.4,2,1.3],
  'Jaljala / Virgin Falls': [21,9.5,3.7,1.4],
  'Towards WaterFall': [18,6.8,2.6,1.4]
}

export function waterfalls(city,elevation,textures,settings){
  const byName=new Map(),sites=[]
  for(const [name,x,z,,aliases] of city.data.places){
    if(!Object.hasOwn(profiles,name))continue
    const [bearing,height,width,depth]=profiles[name]
    const yaw=bearing*PI/12,y=elevation(x,z)-depth
    const site={name,x,y,z,yaw,height,width,depth,twins:name.startsWith('Royal Twins'),gorge:name==="Devi's Falls"}
    sites.push(site)
    for(const label of [name,...(aliases||'').split('|')])if(label)byName.set(label,site)
    if(site.gorge)byName.set("Patale Chhango (Devi's Falls)",site)
  }
  function visit(place){
    const site=byName.get(place.name??place[0])
    if(!site)return null
    const {x,z,yaw,gorge,height}=site,d=gorge?9:height+3.6
    return {x:x-sin(yaw)*d,z:z+cos(yaw)*d,yaw,pitch:gorge ? .29 : -.13,distance:5.2,site}
  }

  // Lower both the ground and the river mesh under the plunge pool. The rim
  // meets the unmodified DEM before the edge of the collision circle.
  function terrain(x,z){
    const y=elevation(x,z)
    for(const s of sites){
      if(Math.abs(s.x-x)>7||Math.abs(s.z-z)>7)continue
      const r=Math.hypot(s.x-x,s.z-z)
      if(r<7){
        const t=Math.max(0,(r-4)/3)
        return s.y-.8+(y-s.y+.8)*t*t*(3-2*t)
      }
    }
    return y
  }

  const materials=makeMaterials(textures,settings?.environment)
  function place(district,obstacles,trees,bushes,grass){
    const {x,z}=district.userData.center
    for(const s of sites){
      if(Math.hypot(x-s.x,z-s.z)>225)continue
      const group=new T.Group()
      group.position.set(s.x,s.y,s.z)
      group.rotation.y=-s.yaw
      group.name=s.name
      district.add(group)
      obstacles.push([s.x,s.z,7.3])
      const world=(u,v)=>[s.x+cos(s.yaw)*u-sin(s.yaw)*v,s.z+sin(s.yaw)*u+cos(s.yaw)*v]
      for(const u of [-5,0,5]){
        const [a,b]=world(u,-5)
        obstacles.push([a,b,4.4])
      }
      let seed=Math.abs(Math.round(s.x*100))
      const rand=()=>((seed=seed*16807%2147483647)/2147483647)
      addGorge(group,s,materials,rand,(u,v)=>{
        const [a,b]=world(u,v)
        return elevation(a,b)-s.y
      },(p,size)=>{
        const [a,b]=world(p.x,p.z)
        const patch=size>.64 ? bushes : grass
        patch?.push([a,s.y+p.y,b,size])
      })
      for(let i=0;i<26;i++){
        const angle=1.18+rand()*3.92,r=9+rand()*4
        const [a,b]=world(r*sin(angle),r*cos(angle))
        if(city.blocked(a,b,1))continue
        trees.push([a,elevation(a,b),b,5+rand()*8])
        obstacles.push([a,b,.33])
      }
      // Generate variable-count spray last so switching quality never moves trees.
      addWater(group,s,materials,rand,settings?.quality)
    }
  }
  return {sites,visit,place,terrain}
}

function makeMaterials({noise=null,plaster=null,stone_normal=null,leafy_grass=null}={},environment={}){
  const stone=new T.MeshStandardMaterial({map:plaster,normalMap:stone_normal,normalScale:new T.Vector2(.48,.48)})
  stone.onBeforeCompile=shader=>{
    shader.uniforms.moss={value:leafy_grass}
    shader.vertexShader='varying vec3 cliff;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      cliff=(instanceMatrix*vec4(position,1.)).xyz;
    `)
    shader.fragmentShader='varying vec3 cliff; uniform sampler2D moss;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 sampleUV=(cliff.xy+vec2(.71,.24)*cliff.z);
      vec3 leaves=texture2D(moss,sampleUV*.43).rgb;
      float bedding=sin(13.*cliff.y+sin(cliff.x+cliff.z)*1.35+leaves.g*4.);
      diffuseColor.rgb*=vec3(.64,.75,.93)*(.78+.11*bedding+.51*leaves.g);
      float rise=dot(vNormal,viewMatrix[1].xyz);
      float green=smoothstep(.23,.42,leaves.g+.21*rise+.07*sin(cliff.x*2.1+cliff.y*.8));
      diffuseColor.rgb=mix(diffuseColor.rgb,leaves*vec3(.43,.61,.28),green);
      diffuseColor.rgb*=.46+.54*smoothstep(0.,2.,cliff.y);
    `)
  }
  const railing=new T.MeshStandardMaterial({color:0x206683,metalness:.28,roughness:.48})
  const uniforms={seconds:windClock,grain:{value:noise},night:environment.night||{value:0},rain:environment.rain||{value:0}}
  const common=`
    uniform float seconds,night,rain;
    uniform sampler2D grain;
    vec3 waterLight(){return mix(vec3(1.-.25*rain),vec3(.083,.14,.24),night);}
    float n(vec2 uv){return texture2D(grain,uv/256.).r;}
  `
  const curtain=new T.ShaderMaterial({
    uniforms,side:T.DoubleSide,transparent:true,depthWrite:false,
    vertexShader: common+`
      varying vec2 coords;
      void main(){
        coords=uv;
        vec3 p=position;
        float drift=n(vec2(p.x*3.,uv.y*7.-seconds*5.5))-.5;
        p.xz+=vec2(drift,-drift)*(.08+.24*uv.y);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:common+`
      varying vec2 coords;
      void main(){
        float t=coords.y;
        vec2 q=vec2(coords.x*42.,t*18.-seconds*12.);
        float swirl=n(q*.38+seconds*.33);
        float foam=.46*n(q+swirl)+.24*n(q*vec2(3.1,2.8))+.3*swirl;
        float fringe=min(coords.x,1.-coords.x);
        float alpha=smoothstep(.07,.22,fringe+foam*.24-.07*t);
        float air=smoothstep(.2,.83,foam+t*.18+rain*.11);
        vec3 color=mix(vec3(.09,.26,.25),vec3(.92,1.,1.),air);
        gl_FragColor=vec4(color*waterLight(),alpha*(.55+air*.44));
      }`
  })
  const pool=new T.ShaderMaterial({
    uniforms,
    vertexShader:`
      varying vec2 p;
      void main(){
        p=position.xz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:common+`
      varying vec2 p;
      void main(){
        vec2 flow=normalize(p+vec2(.001))*seconds*1.35;
        float curl=n(p*2.4-flow);
        float froth=n(p*6.3-flow*4.+curl);
        float radius=length(p*vec2(.74,1.))+curl*.52;
        float wave=sin(radius*11.-seconds*9.+froth*2.);
        float foam=1.-smoothstep(1.1,3.9+.7*rain,radius+froth-.24*wave);
        vec3 deep=mix(vec3(.013,.057,.046),vec3(.055,.23,.21),curl+.11*wave);
        vec3 water=mix(deep,vec3(.76,.95,1.),foam*(.45+.61*froth));
        water+=vec3(.48,.67,.73)*smoothstep(.98,1.15,froth+wave*.22);
        gl_FragColor=vec4(water*waterLight(),1.);
      }`
  })
  const spray=new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,
    vertexShader:`
      attribute vec4 jet;
      attribute vec3 origin;
      uniform float seconds;
      varying float alpha;
      varying vec2 st;
      void main(){
        float t=fract(seconds/jet.z+origin.z);
        vec3 p=vec3(origin.x+jet.x*t,4.905*jet.z*jet.z*t*(1.-t),origin.y+jet.y*t);
        vec4 mv=modelViewMatrix*vec4(p,1.);
        mv.xy+=position.xy*jet.w*(1.+t);
        gl_Position=projectionMatrix*mv;
        st=uv-.5;
        alpha=(1.-t)*(jet.w<.1 ? .94 : .22);
      }`,
    fragmentShader:common+`
      varying float alpha;
      varying vec2 st;
      void main(){
        gl_FragColor=vec4(vec3(.81,.94,1.)*waterLight(),alpha*(1.-smoothstep(.02,.25,dot(st,st))));
      }`
  })
  return {stone,railing,curtain,pool,spray}
}

function addGorge(group,{height,width,gorge},materials,rand,ground,plant){
  const geo=new T.IcosahedronGeometry(1,2),p=geo.attributes.position
  // Flatten the bedding planes and chip the edges of a shared boulder.
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const d=1+.08*sin(27*x+32*z+7*y)+.07*cos(16*x-7*y+3*z)
    p.setXYZ(i,x*d,Math.sign(y)*Math.pow(Math.abs(y),.68)+.06*sin(7*z+4*x),z*d)
  }
  geo.computeVertexNormals()
  const rock=new T.InstancedMesh(geo,materials.stone,480)
  const block=new T.Object3D(),shade=new T.Color()
  let count=0
  function slab(x,y,z,w,h,d){
    block.position.set(x,y,z)
    const tilt=h<2 ? .46 : .14
    block.rotation.set((rand()-.5)*tilt,(rand()-.5)*1.5,(rand()-.5)*tilt)
    block.scale.set(w,h,d)
    block.updateMatrix()
    rock.setMatrixAt(count,block.matrix)
    rock.setColorAt(count++,shade.setHSL(.53+rand()*.11,.04+rand()*.13,.12+rand()*.24))
  }
  function sprout(edge){
    // Anchor tufts to the rotated top facet of the most recent ledge.
    const p=new T.Vector3(0,edge ? .8 : .93,edge ? .64 : 0).applyMatrix4(block.matrix)
    plant(p,.62+.36*sin(count*7))
  }
  // A continuous rear face with staggered ledges around the lip.
  for(let i=-3;i<=3;i++){
    const shoulder=Math.abs(i)>1
    const top=height+(shoulder?rand()*2.7-.95:-.28)-(Math.abs(i)===3?height*.23:0)
    const x=i*2.05,base=Math.min(-1,ground(x,-6)-1)
    slab(x,(base+top)*.5,-5.7,2.72,(top-base)*.51,2.95)
    if(shoulder)sprout(false)
    const rows=Math.ceil(top/(.92+.45*rand()))
    for(let j=0;j<rows;j++){
      const u=x+rand()-.5
      const side=Math.abs(u)>width*.5+.66
      const lip=side?rand()*1.7+.7-1.4*j/rows:-.5
      slab(u,(j+rand()*.65)*top/rows,-4.6+lip,1.2+rand()*1.1,.46+rand()*.92,1.65+rand()*.7)
      if(side&&lip>.68)sprout(true)
    }
  }
  // Deep stone banks enclose the water on the downhill side of steep valleys.
  for(let i=0;i<32;i++){
    const a=i*PI/16,r=5.44+.52*rand(),x=r*sin(a),z=r*cos(a)
    const local=ground(x,z)
    const base=Math.min(-1,local-1.8)
    const top=Math.max(.35,local*.84)+Math.abs(sin(a))**4*(gorge?3.6:1.9)+rand()*.44
    slab(x,(base+top)*.5,z,1.28+.53*rand(),(top-base)*.55,1.48)
    if(z<4.5)sprout(false)
    for(let j=0;j<4;j++){
      const size=.32+rand()*.63,edge=j===3 ? .99 : .79
      slab(edge*x+rand()-.5,top*(j===3?1:rand()),edge*z+rand()-.5,size*1.3,size*.7,size)
      if(j===3&&Math.abs(x)>2.8&&rand()<.42)sprout(false)
    }
  }
  rock.count=count
  rock.castShadow=rock.receiveShadow=true
  group.add(rock)
  if(!gorge)return

  // Blue painted metal rail along the viewing side of Patale Chhango.
  const rail=new T.InstancedMesh(new T.CylinderGeometry(1,1,1,8),materials.railing,96)
  const curb=new T.InstancedMesh(new T.BoxGeometry(),materials.stone,18)
  const up=new T.Vector3(0,1,0)
  let index=0
  function bar(a,b,r){
    block.position.lerpVectors(a,b,.5)
    block.scale.set(r,a.distanceTo(b),r)
    block.quaternion.setFromUnitVectors(up,b.clone().sub(a).normalize())
    block.updateMatrix()
    rail.setMatrixAt(index++,block.matrix)
  }
  function point(i,h){
    const a=(i-9)*.09,x=7.23*sin(a),z=7.23*cos(a)
    return new T.Vector3(x,ground(x,z)+h,z)
  }
  for(let i=0;i<=18;i++){
    bar(point(i,-.48),point(i,1.02),.048)
    if(!i)continue
    for(const h of [.24,.62,1])bar(point(i-1,h),point(i,h),.037)
    block.position.copy(point(i-.5,-.42))
    block.rotation.set(0,(i-9.5)*.09,0)
    block.scale.set(.68,1.02,.39)
    block.updateMatrix()
    curb.setMatrixAt(i-1,block.matrix)
    curb.setColorAt(i-1,shade.set(0xa6a6a0))
  }
  rail.count=index
  rail.castShadow=true
  curb.castShadow=curb.receiveShadow=true
  group.add(rail,curb)
}

function addWater(group,{width,height,twins},materials,rand,quality){
  // The parameter along each stream is flight time: a constant horizontal
  // velocity and quadratic drop accelerate both the mesh and its foam.
  const positions=[],uv=[],indices=[]
  const sheets=twins?[-1.48,1.48]:[0]
  for(const center of sheets){
    const w=twins?width*.43:width
    for(let pass=0;pass<6;pass++){
      const span=pass?w*(.08+rand()*.2):w
      const offset=pass?(rand()-.5)*w:0
      const reach=pass?2.55+rand()*.9:2.25
      const start=positions.length/3
      for(let j=0;j<=36;j++)for(let i=0;i<=16;i++){
        const u=i/16,t=j<6?(j-6)*.32:(j-6)*.034
        const x=center+offset+span*(u-.5)*(1+.16*t)
        const y=height*(1-Math.max(t,0)**2)+.13*rand()+.07*sin(x*6.)
        const z=-2.3+(t<0?2.3:reach)*t+.11*sin(8*x+pass)
        positions.push(x,y,z)
        uv.push(u,t)
        if(i&&j){
          const k=start+j*17+i
          indices.push(k-18,k-17,k,k,k-1,k-18)
        }
      }
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(indices)
  const curtain=new T.Mesh(geo,materials.curtain)
  curtain.renderOrder=1
  group.add(curtain)
  group.add(new T.Mesh(new T.CircleGeometry(5.2,64).rotateX(-PI/2),materials.pool))

  // Sprays of ballistic droplets and a cloud of slower fine mist.
  const mist=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry())
  const jets=[],origins=[]
  mist.instanceCount=quality==='low'?294:quality==='high'?1260:840
  for(let i=0;i<mist.instanceCount;i++){
    const a=rand()*PI*2,d=.46+rand()*2.1
    jets.push(d*sin(a),d*cos(a)+.56,.28+rand()*.94,i<mist.instanceCount*.76 ? .026+rand()*.04 : .38+rand()*.85)
    origins.push(sheets[i%sheets.length]+(rand()-.5)*width/sheets.length,rand()*.64,rand())
  }
  mist.setAttribute('jet',new T.InstancedBufferAttribute(new Float32Array(jets),4))
  mist.setAttribute('origin',new T.InstancedBufferAttribute(new Float32Array(origins),3))
  mist.boundingSphere=new T.Sphere(new T.Vector3(),7)
  const spray=new T.Mesh(mist,materials.spray)
  spray.renderOrder=2
  group.add(spray)
}
