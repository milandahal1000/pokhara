import * as T from './vendor/three.module.min.js'
import {landmark} from './landmarks.js'

const box = new T.BoxGeometry()
const drum = new T.CylinderGeometry(1,1,1,16)
const produce = new T.SphereGeometry(1,7,5)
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

const walls=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true})
const residential=walls.clone(), signs=walls.clone(), masonry=walls.clone()
const plaster=[0xc87d65,0xeeb779,0xa0c1a1,0xd4b198,0x903e2c,0xedbe60,0xe4dbc8,0x78bbb7]
const trims=[0xf4dec0,0xe7e0d5,0xd6c8aa,0xf1d7b3,0x522d25,0xe8d392,0xe7e2d6,0xc1e7e0]
const iron=0x273037, sandstone=0x89796a
const shades=['#73322b','#085650','#364d67','#284782','#474934','#87261b','#583354','#174766']
const fittings=paint.clone()

// One reusable sign atlas for the active district, written only with mapped names.
function shopSign(name,i,background){
  const cols=4,rows=24
  if(i>=cols*rows)return
  if(!signs.map){
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=2048
    signs.map=new T.CanvasTexture(canvas)
    signs.map.colorSpace=T.SRGBColorSpace
    signs.map.anisotropy=8
  }
  const c=signs.map.image.getContext('2d')
  const x=i%cols,y=Math.floor(i/cols)
  c.setTransform(1,0,0,1,x*512,y*2048/rows)
  c.fillStyle=background
  c.fillRect(0,0,512,86)
  c.strokeStyle='#eed098'
  c.lineWidth=2
  c.strokeRect(8,7,496,71)
  c.textAlign='center'
  c.textBaseline='middle'
  c.fillStyle='#fff4d6'
  c.font='bold 45px "Noto Sans Devanagari", sans-serif'
  c.fillText(name,256,44,474)
  return [x/cols+.002,1-(y+1)/rows+.002,1/cols-.004,1/rows-.004]
}

function surfaces({plaster,noise,himalaya,facades,homes}){
  walls.map=facades
  residential.map=homes
  for(const material of [walls,residential,masonry,fittings]){
    material.onBeforeCompile=shader=>{
      shader.uniforms.stucco={value:plaster}
      shader.uniforms.grain={value:noise}
      shader.uniforms.summits={value:himalaya}
      shader.uniforms.storefront={value:material===walls?1:0}
      const varying='varying vec3 facadePoint, facadeNormal;\n'
      shader.vertexShader=varying+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        #ifdef USE_INSTANCING
          facadePoint=(instanceMatrix*vec4(position,1.)).xyz;
          facadeNormal=normalize(mat3(instanceMatrix)*normal);
        #else
          facadePoint=position;
          facadeNormal=normal;
        #endif
      `)
      shader.fragmentShader=varying+`
        uniform sampler2D stucco,grain,summits;
        uniform float storefront;
      `+shader.fragmentShader.replace('#include <color_fragment>',`
        vec3 nWall=normalize(facadeNormal);
        vec2 wallUV=abs(nWall.y)>.75 ? facadePoint.xz
          : vec2(dot(facadePoint.xz,vec2(nWall.z,-nWall.x)),facadePoint.y);
        float rough=texture2D(stucco,wallUV/2.6).r;
        float runoff=texture2D(grain,wallUV/vec2(73.,1090.)).r;
        float grime=texture2D(grain,wallUV/600.).r;
        #ifdef USE_MAP
          vec2 tile=fract(vMapUv*2.);
          float cut=mix(vMapUv.y<.5 ? .31 : .284,.354,storefront);
          float level=tile.y<cut ? tile.y/cut : fract(2.*(tile.y-cut)/(1.-cut));
          vec2 sash=abs(vec2(fract(tile.x*3.),level)-.5);
          float glazing=(1.-smoothstep(.30,.39,sash.x))*(1.-smoothstep(.24,.34,sash.y));
          if(storefront>.5 && tile.y<cut)glazing=1.-smoothstep(.16,.29,abs(tile.x-.5));
          float brightness=dot(diffuseColor.rgb,vec3(.21,.71,.08));
          float pane=glazing*(1.-smoothstep(.13,.34,brightness));
          vec3 painted=vColor.rgb*(.23+1.21*brightness);
          diffuseColor.rgb=mix(diffuseColor.rgb,painted,(1.-glazing*.88)*smoothstep(.03,.17,brightness)*.76);
        #else
          #include <color_fragment>
        #endif
        diffuseColor.rgb*=.59+.47*rough+.17*grime+.13*runoff;
      `).replace('#include <opaque_fragment>',`
        #ifdef USE_MAP
          vec3 eyeRay=normalize(facadePoint-cameraPosition);
          vec3 reflected=reflect(eyeRay,nWall);
          vec2 skyUV=vec2(.5+reflected.x*.44,.09+clamp(reflected.y,0.,.36)*2.45);
          vec3 glint=texture2D(summits,skyUV).rgb;
          float edge=pow(1.-clamp(abs(dot(nWall,eyeRay)),0.,1.),3.);
          outgoingLight=mix(outgoingLight,glint*vec3(.62,.79,.82),pane*(.13+edge*.35));
        #endif
        #include <opaque_fragment>
      `)
    }
  }
}

// Score street-facing edges so shops and entrances face the road.
function streets(roads){
  const segments=[]
  for(const [type,name,p] of roads){
    if(type==='river'||type==='runway') continue
    const major=['trunk','primary','secondary','tertiary'].includes(type)||name.includes('Lakeside Foot')
    for(let i=2;i<p.length;i+=2){
      const x=p[i-2],z=p[i-1],dx=p[i]-x,dz=p[i+1]-z
      const l=Math.hypot(dx,dz)
      if(l)segments.push({x,z,dx:dx/l,dz:dz/l,l,major})
    }
  }
  return segments
}

function roofDetails({box,round},x,y,z,r,yaw,seed) {
  if(r<.85)return
  if(r>1.95&&seed%3!==1){
    box(0xe5d3b7,x,y+1.05,z,2.3,2.1,2.3,yaw)
    box(0xa49a8c,x,y+2.1,z,2.65,.18,2.65,yaw)
    box(0x49372b,x+1.16*Math.sin(yaw),y+.94,z+1.16*Math.cos(yaw),.88,1.88,.05,yaw)
    y+=2.19
  }
  if(seed%4===1&&r>1.4){
    for(const a of [-.74,.74])box(0x787d7c,x+a,y+.34,z-.37,.05,.75,.05)
    box(0x929797,x,y+.53,z,2.17,.09,1.65,0,.51)
    for(const a of [-.52,.52])box(0x19324e,x+a,y+.58,z+.03,1,.05,1.56,0,.51)
    round(0xadbac0,x,y+1,z-.59,.19,2.1,.19,0,0,Math.PI/2)
  } else {
    const tint=seed%6?0x24252a:0x226678
    round(tint,x,y+.7,z,.61,1.4,.61)
    round(iron,x,y+1.43,z,.42,.12,.42)
    for(let i=0;i<4;i++)round(iron,x,y+.2+i*.33,z,.63,.055,.63)
  }
  if(seed%5===0){
    box(iron,x+.76,y+1.65,z,.032,3.35,.032)
    box(iron,x+.76,y+3.12,z,1.5,.037,.037)
    for(const i of [-1,0,1])box(iron,x+.76+i*.58,y+3.15,z,.027,.027,.68+i*.18)
  }
}

const businesses=new Set(['restaurant','cafe','hotel','motel','shop','bank','bar','bakery','retail','commercial','pharmacy','supermarket'])
const wallTones=[0xe2c4a1,0xe6b995,0xd9d3c1,0xc77859,0xc1dbd5,0x98bcaa,0xe9c979,0xffdeb2,0xdbafa2,0xeccdb5]

// Split roof triangles along a shared ridge to preserve irregular footprints.
function pitchedRoof(roof,faces,edges,rise,emit){
  const {nx,nz}=edges.reduce((a,b)=>a.length>b.length?a:b)
  const project=p=>nx*p.x+nz*p.y
  const across=roof.map(project),lo=Math.min(...across),hi=Math.max(...across)
  const ridge=(lo+hi)/2,half=Math.max(.01,(hi-lo)/2)
  function split(points){
    const a=[],b=[]
    for(let i=0,j=points.length-1;i<points.length;j=i++){
      const p=points[j],q=points[i]
      const u=project(p)-ridge,v=project(q)-ridge
      if(u*v<0){
        const mid=p.clone().lerp(q,u/(u-v))
        a.push(mid);b.push(mid)
      }
      if(v<=0)a.push(q)
      if(v>=0)b.push(q)
    }
    return [a,b]
  }
  function point(p){
    emit(p,rise*(1-Math.abs(project(p)-ridge)/half))
  }
  for(const face of faces){
    for(const side of split(face.map(i=>roof[i]))){
      for(let i=2;i<side.length;i++){
        point(side[0]);point(side[i-1]);point(side[i])
      }
    }
  }
  for(let i=0,j=roof.length-1;i<roof.length;j=i++){
    const p=roof[j],q=roof[i],u=project(p)-ridge,v=project(q)-ridge
    function gable(a,b){
      emit(a,0);emit(b,0);point(a)
      emit(b,0);point(a);point(b)
    }
    if(u*v<0){
      const mid=p.clone().lerp(q,u/(u-v))
      gable(p,mid);gable(mid,q)
    }else gable(p,q)
  }
}

export function addBuildings(buildings,group,textures,elevation,roads=[]) {
  surfaces(textures)
  const storefronts=group.userData.storefronts=[]
  let signCount=0
  const {x:cx,z:cz}=group.userData.center
  const parts=batch(group)
  const segments=streets(roads)
  const sheets=[walls,residential,signs,masonry].map(material=>({material,points:[],uv:[],colors:[]}))
  const color=new T.Color()
  function vertex(sheet,x,y,z,u,v,light=1){
    sheet.points.push(x,y,z)
    sheet.uv.push(u,v)
    sheet.colors.push(color.r*light,color.g*light,color.b*light)
  }
  for(const [known,p,meta={}] of buildings) {
    const seed=Math.abs(Math.round(p[0]*213+p[1]*337))
    const roof=[], edges=[]
    let x=0,z=0,area=0
    for(let i=0;i<p.length;i+=2){
      x+=p[i]; z+=p[i+1]
      area+=p[i]*p[(i+3)%p.length]-p[i+1]*p[(i+2)%p.length]
      roof.push(new T.Vector2(p[i],p[i+1]))
    }
    x/=roof.length;z/=roof.length
    if(meta.type==='temple' && landmark(parts,meta.name,x,elevation(x,z),z,p))continue
    const sign=Math.sign(area)||1
    let best=-Infinity, front
    for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
      const dx=p[i]-p[j],dz=p[i+1]-p[j+1],length=Math.hypot(dx,dz)
      if(length<.01)continue
      const nx=sign*dz/length,nz=-sign*dx/length,mx=p[j]+dx*.5,mz=p[j+1]+dz*.5
      const edge={length,nx,nz,mx,mz,major:false}
      edges.push(edge)
      if(length<2.5)continue
      let score=-70
      for(const s of segments){
        const u=mx-s.x,v=mz-s.z
        const t=Math.max(0,Math.min(s.l,u*s.dx+v*s.dz))
        const a=s.dx*t-u,b=s.dz*t-v,face=a*nx+b*nz,d2=a*a+b*b
        if(face<1||d2>35*35||face*face<.35*d2)continue
        const rating=(s.major?9:0)+face*face/d2*16-Math.sqrt(d2)
        if(rating>score){score=rating;edge.major=s.major}
      }
      score+=Math.min(10,length)*.6
      if(score>best){best=score;front=edge}
    }
    const size=Math.abs(area)*.5
    const near=Math.hypot(cx-x,cz-z)<96
    const store=front?.length>=4 && (meta.type ? businesses.has(meta.type) :
      best>-25&&size>30&&(front.major?seed%5!==1:seed%5===0))
    if(near&&store&&front.length>5&&best>-20)storefronts.push(front)
    const style=(seed%4)+(store?4:0)
    const tint=meta.color||wallTones[Math.floor(seed/13)%wallTones.length]
    const accent=meta.color||plaster[style],trim=trims[(style+Math.floor(seed/23))%trims.length]
    const measured=meta.height>=1
    const floors=known || (measured?Math.max(1,Math.round(meta.height/3.1)):
      size<28?1:size<55?1+seed%2:2+seed%3+(store&&front.major&&seed%7<3?1:0))
    const pitch=meta.roofShape&&meta.roofShape!=='flat'
    const rise=pitch?Math.min(2,Math.sqrt(size)*.19,measured?meta.height*.24:2):0
    const top=measured?meta.height-rise:floors*(3.06+seed%6*.067)
    const base=elevation(x,z),step=top/floors
    let radius=0,rx,rz
    color.set(meta.roofColor||(pitch?0x824935:0x9f9382))
    const faces=T.ShapeUtils.triangulateShape(roof,[])
    if(pitch)pitchedRoof(roof,faces,edges,rise,(v,h)=>vertex(sheets[3],v.x,base+top+h,v.y,0,0))
    else for (const face of faces) {
      for (const i of face)vertex(sheets[3],p[2*i],base+top,p[2*i+1],0,0)
      if(measured||!near||size<48)continue
      // Anchor the equipment on a contained roof triangle, even on concave footprints.
      const [a,b,c]=face.map(i=>roof[i]),u=b.distanceTo(c),v=c.distanceTo(a),w=a.distanceTo(b),sum=u+v+w
      const r=Math.abs((b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x))/sum
      if(r>radius){radius=r;rx=(a.x*u+b.x*v+c.x*w)/sum;rz=(a.y*u+b.y*v+c.y*w)/sum}
    }
    if(radius&&front)roofDetails(parts,rx,base+top,rz,radius,Math.atan2(front.nx,front.nz),seed)
    for (const edge of edges){
      const {mx,mz,nx,nz,length}=edge,half=length*.5
      const yaw=Math.atan2(nx,nz),entry=front===edge
      const detail=near&&entry,shop=entry&&store
      const sheet=sheets[store?0:1]
      function block(tone,x,y,d,w,h,depth,tilt=0){
        parts.box(tone,mx+nz*x+nx*d,base+y,mz-nx*x+nz*d,w,h,depth,yaw,tilt)
      }
      function panel(target,l,r,low,high,d,u=0,v=0,du=0,dv=0,shade=1){
        const ax=mx+nz*l+nx*d,az=mz-nx*l+nz*d,bx=mx+nz*r+nx*d,bz=mz-nx*r+nz*d
        vertex(target,ax,base+low,az,u,v,shade)
        vertex(target,bx,base+low,bz,u+du,v,shade)
        vertex(target,bx,base+high,bz,u+du,v+dv)
        vertex(target,ax,base+low,az,u,v,shade)
        vertex(target,bx,base+high,bz,u+du,v+dv)
        vertex(target,ax,base+high,az,u,v+dv)
      }
      const floor=Math.min(elevation(mx-half*nz,mz+half*nx),elevation(mx+half*nz,mz-half*nx),base)-base-.48
      color.set(sandstone)
      panel(sheets[3],-half,half,floor,.07,0,0,0,0,0,.55)
      if(length<1.8||step<1.8){
        color.set(accent)
        panel(sheets[3],-half,half,.07,top,0)
        continue
      }
      if(near){
        const lip=measured||pitch?top-.445:top
        block(accent,0,lip+.17,0,length+.12,.37,.25)
        block(trim,0,lip+.385,.04,length+.28,.095,.43)
        block(sandstone,0,.095,.045,length,.18,.21)
      }
      const count=Math.max(1,Math.round(length/9.6)),width=length/count
      const u=(style%2)*.5+.003,v=style%4<2?.503:.003
      const split=store?.354:style<2?.284:.31
      for(let i=0;i<count;i++){
        const left=i*width-half,right=left+width,mid=(left+right)/2
        const door=entry&&(shop||i===Math.floor(count/2))
        const window=width<5?.333:width<7?.667:1
        color.set(tint)
        if(door){
          const sw=shop?1:window===1?1:.333
          // Crop the baked signs from the storefront atlas.
          const storefrontTop=shop?step*.76:step
          panel(sheet,left,right,.07,storefrontTop,0,u+.247*(1-sw),v,.494*sw,.494*(shop?.21:split),.7)
          if(shop){
            color.set(accent)
            panel(sheets[3],left,right,storefrontTop,step,0)
          }
        } else {
          const cols=Math.max(1,Math.round(width/3))
          for(let k=0;k<cols;k++){
            const a=left+k*width/cols
            panel(sheet,a,a+width/cols,.07,step,0,u+(k%2)*.33,v+(store?.174:0),.164,.494*(store?(1-split)/2:split),.58)
          }
        }
        for(let f=1;f<floors;f++){
          const y=f*step
          const sy=split+(1-split)*.5*((f+seed+i)%2)
          color.set(tint)
          panel(sheet,left,right,y,y+step,0,u+.247*(1-window),v+.494*sy,.494*window,.247*(1-split),.82)
          if(!detail)continue
          const full=seed%3===1&&width<12
          const ledge=full?width-.38:Math.min(4.8,width*.37+.38)
          const open=width>4.1&&(seed%5!==2||!store)
          block(trim,mid,y+.035,.10,width,.145,.32)
          if(open){
            block(accent,mid,y,.52,ledge,.20,1.12)
            block(trim,mid,y+.11,.55,ledge+.08,.075,1.16)
            const rail=style===4?0x432b23:iron
            const bars=Math.ceil(ledge/1.1)
            for(let k=0;k<=bars;k++)block(rail,mid+(.5-k/bars)*(ledge-.12),y+.63,1.04,.055,.98,.055)
            for(const h of [.32,.68,1.1])block(rail,mid,y+h,1.04,ledge-.07,h>1?.065:.035,.055)
            for(const side of [-1,1])block(rail,mid+side*(ledge/2-.06),y+1.1,.53,.065,.065,1.06)
          }
          if(width>=7&&!full){
            for(const side of [-1,1]){
              const a=mid+side*width*.317
              block(trim,a,y+step*.823,.12,width*.26,.107,.31)
              block(trim,a,y+step*.24,.067,width*.252,.078,.21)
            }
          }
        }
        if(!detail)continue
        if(door) {
          const w=shop?width-.27:Math.min(3.2,width*.46)
          block(0xaf9984,mid,.058,.33,w+.28,.13,.7)
          block(0xd2baa1,mid,.162,.17,w,.087,.4)
        }
        const shade=shades[(seed+i*5)%shades.length]
        const label=meta.name||meta.address
        if(door && label && i===Math.floor(count/2)){
          const patch=shopSign(label,signCount++,shade)
          if(patch){
            const w=Math.min(width-.23,shop?8.8:5.6)
            const h=Math.min(step*.29,w*.158),y=step-.13
            block(iron,mid,y-h*.5,.105,w+.06,h+.06,.22)
            color.set(0xffffff)
            panel(sheets[2],mid-w/2,mid+w/2,y-h,y,.221,...patch)
          }
        }
        if(shop){
          for(const s of [-1,1])block(iron,mid+s*(width*.5-.11),step*.38,.075,.14,step*.76,.16)
          block(trim,mid,step*.76,.09,width,.085,.18)
          // Small market displays beside the entrance, inside the existing step.
          if(!meta.type&&width>5&&i===0&&seed%3===0){
            const offset=mid-width*.29
            for(const side of [-1,1]){
              const u=offset+side*.42
              block(0x523321,u,.47,.44,.81,.69,.45)
              for(let n=0;n<6;n++)block(n%2?0xb7783d:0xa76837,u,.2+n*.12,.68,.8,.1,.044)
              for(let n=0;n<15;n++){
                const x=u+(n%5-2)*.151,d=.31+Math.floor(n/5)*.134
                const tint=side<0?(n%3?0xd63d25:0xbb3626):(n%3?0xff9820:0xf8bc31)
                parts.add(produce,tint,mx+nz*x+nx*d,base+.845,mz-nx*x+nz*d,.075,.072,.074)
              }
            }
          }
          if(seed%3!==2){
            block(shade,mid,step-.06,.75,width-.23,.08,1.58,.19)
            block(shade,mid,step-.3,1.51,width-.23,.23,.06)
            for(const side of [-1,1])block(iron,mid+side*(width*.5-.26),step-.28,.65,.044,.055,1.38,-.18)
          }
        }
      }
      if(detail){
        for(const s of [-1,1])block(trim,s*(half-.1),top*.5,.04,.19,top,.18)
        block(0x7d7768,half-.29,top*.5,.073,.072,top,.092)
      }
    }
  }
  if(signCount)signs.map.needsUpdate=true
  parts.finish(fittings)
  for(const {points,material,uv,colors} of sheets){
    if (!points.length)continue
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(points,3))
    if(material.map)geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    geometry.computeVertexNormals()
    const obj=new T.Mesh(geometry,material)
    obj.castShadow=obj.receiveShadow=true
    group.add(obj)
  }
}
