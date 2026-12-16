import * as T from '../../../vendor/three.module.min.js'
import {start,onPath} from '../city.js'
import {batch} from '../../shared/batch.js'
import {createAvatar} from '../../simulation/character/avatar.js'
import {pathWidth} from '../roads/street.js'

const menus=[
  ['Lakeside Momo Cart','मोमो','MOMO','steamed dumplings','#a12922','#f4e5c1',-6,{item:'momo',name:'momos',price:50}],
  ['Lakeside Juice Cart','फलफूल','JUICE','fresh fruit','#096b5e','#ffbb38',-24.9,{item:'juice',name:'fresh juice',price:25}],
  ['Lakeside Tea Cart','चिया','CHIYA','masala tea','#21456c','#ffdf99',-44.7,{item:'tea',name:'masala tea',price:25}]
]
const cream=0xffead1,steel=0xb9c1be,rubber=0x232325,brass=0xce963f
const {PI,sin,cos}=Math

function placard(parent,[,local,english,,paint]){
  const canvas=document.createElement('canvas')
  canvas.width=768
  canvas.height=192
  const c=canvas.getContext('2d')
  c.fillStyle=paint
  c.fillRect(0,0,768,192)
  c.strokeStyle='#fcc968'
  c.lineWidth=5
  c.strokeRect(8,8,752,176)
  c.lineWidth=2
  c.strokeRect(17,17,734,158)
  c.textAlign='center'
  c.textBaseline='middle'
  c.fillStyle='#fff4cf'
  c.font='bold 98px "Noto Sans Devanagari", sans-serif'
  c.fillText(local,182,106,284)
  c.font='900 104px sans-serif'
  c.fillText(english,550,104,345)
  c.fillStyle='#ffc562'
  c.fillText('✦',355,103,40)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=8
  const sign=new T.Mesh(new T.PlaneGeometry(1.54,.385),new T.MeshLambertMaterial({map}))
  sign.position.set(0,.674,.369)
  sign.receiveShadow=true
  parent.add(sign)
}

// A gently bowed panel, stitched edge and scalloped valance repeated around the pole.
function parasolPanel(){
  const v=[],tri=[]
  for(let n=0;n<=6;n++){
    const t=n/6,angle=PI*t/6
    for(const [r,y] of [[.025,2.7],[.69,2.56],[1.34,2.23],[1.34,2.14-.075*sin(PI*t)]]){
      v.push(sin(angle)*r,y,cos(angle)*r)
      const i=v.length/3-1
      if(n&&i%4)tri.push(i-5,i-4,i,i-5,i,i-1)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(v,3))
  geo.setIndex(tri)
  geo.computeVertexNormals()
  return geo
}

function steam(parent,time){
  const mist=new T.Mesh(new T.PlaneGeometry(.59,.72),new T.ShaderMaterial({
    uniforms:{time},transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:`
      varying vec2 v;
      void main(){
        v=uv;
        vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);
        gl_Position=projectionMatrix*(center+vec4(position.xy,0.,0.));
      }`,
    fragmentShader:`
      varying vec2 v;
      uniform float time;
      void main(){
        float density=0.;
        for(int i=0;i<3;i++){
          float a=float(i)*2.1;
          float wave=sin(v.y*7.-time*3.+a);
          float dx=v.x-.35-.13*float(i)-.05*wave-.1*v.y*sin(time+v.y*8.);
          float width=.034+.09*v.y+.012*wave;
          density+=exp(-dx*dx/(width*width))*(.15+.07*sin(12.*v.y-time*4.+a));
        }
        gl_FragColor=vec4(.95,.96,1.,density*smoothstep(0.,.15,v.y)*(1.-v.y));
      }`
  }))
  mist.position.set(.46,1.65,.04)
  parent.add(mist)
}

function counter(parent,index,fruit,time){
  const p=batch(parent)
  function oval(color,x,y,z,r,h=r,d=r){p.add(fruit,color,x,y,z,r,h,d)}
  if(index===1){
    for(let n=0;n<4;n++){
      const x=(n-1.5)*.397
      p.box(0x875228,x,.987,.106,.387,.132,.483)
      for(let j=0;j<12;j++){
        const r=.062+.005*sin(j)
        oval([0xcf3926,0xff9822,0x8bb437,0xffd852][n],x+(j%3-1)*.119,1.06+.024*sin(j),.106+(Math.floor(j/3)-1.5)*.115,r,n===3?.088:r)
      }
      for(let j=0;j<6;j++)
        oval([0xe7472e,0xffbf27,0x87b926,0xffd94a][n],x+(j%2-.5)*.12,1.154,.106+(Math.floor(j/2)-1)*.115,.065)
    }
  }else{
    steam(parent,time)
    // Rolled rim and handles on the stacked steel steamer or copper tea urn.
    for(let n=0;n<3;n++){
      const y=1.007+n*.112
      p.round(index===0?steel:0xab633a,.46,y,.04,.202,.117,.202)
      p.round(0xe4ddd2,.46,y+.053,.04,.212,.017,.212)
      for(const s of [-1,1])p.box(rubber,.46+s*.226,y+.02,.04,.078,.035,.053)
    }
    oval(steel,.46,1.285,.04,.206,.049,.206)
    p.round(rubber,.46,1.35,.04,.039,.037,.039)
    if(index===0){
      p.box(0x4e5155,-.334,.973,.14,.737,.062,.384)
      for(let j=0;j<18;j++){
        const x=-.334+(j%6-2.5)*.114,z=.025+.113*Math.floor(j/6)
        oval(cream,x,1.033,z,.052,.041,.044)
        oval(0xf8d8a8,x,1.07,z,.021,.022,.017)
      }
    }else{
      for(let j=0;j<8;j++){
        const x=-.61+.154*(j%4),z=.092+.144*Math.floor(j/4)
        p.round(cream,x,1.004,z,.054,.119,.054)
        p.round(0x824321,x,1.065,z,.046,.005,.046)
        p.round(0xa34826,x,1.027,z,.055,.015,.055)
      }
    }
  }
  for(let i=0;i<3;i++){
    const x=.02-i*.131
    p.round([0xbe3921,0xe6ab2f,0x7f9b3d][i],x,1.05,-.204,.049,.22,.049)
    oval(cream,x,1.161,-.204,.05,.03,.05)
    p.round(rubber,x,1.197,-.204,.021,.032,.021)
  }
  p.finish()
}

function cart(scene,menu,index,assets){
  const group=new T.Group()
  group.name=menu[0]
  scene.add(group)
  const [, , , ,paint,contrast]=menu
  const p=batch(group)
  p.box(paint,0,.66,0,1.66,.48,.73)
  p.box(steel,0,.921,0,1.79,.057,.816)
  p.box(0x684024,0,.881,0,1.75,.044,.781)
  p.box(rubber,0,.419,0,1.7,.078,.736)
  for(const s of [-1,1]){
    p.box(brass,s*.805,.65,0,.041,.455,.747)
    for(let n=-2;n<=2;n++)p.box(contrast,s*.836,.712,n*.134,.016,.292,.088)
    const x=s*.87
    p.add(assets.tyre,rubber,x,.31,0,1,1,1,PI/2)
    p.add(assets.rim,steel,x,.31,0,1,1,1,PI/2)
    p.round(brass,x,.31,0,.054,.15,.054,0,0,PI/2)
    for(let j=0;j<9;j++)p.box(steel,x,.31,0,.012,.532,.012,0,j*PI/9)
    p.box(steel,s*.622,.196,-.315,.048,.392,.043)
  }
  p.round(steel,0,.31,0,.038,1.79,.038,0,0,PI/2)
  p.round(steel,-.33,1.81,-.26,.026,1.79,.026)
  p.round(brass,-.33,2.719,-.26,.061,.065,.061)
  p.finish()
  const canopy=batch(group)
  for(let i=0;i<12;i++)canopy.add(assets.panel,i%2?paint:contrast,-.33,0,-.26,1,1,1,i*PI/6)
  canopy.finish(assets.cloth)
  placard(group,menu)
  const food=new T.Group()
  group.add(food)
  counter(food,index,assets.fruit,assets.time)
  const vendor=createAvatar(true)
  vendor.customize({showBackpack:false,jacket:['#ede1c0','#dc6741','#638da0'][index],
    style:['short','bun','cropped'][index],skin:['#b96d49','#c38162','#a76247'][index]})
  vendor.group.rotation.y=PI
  vendor.group.position.set(.04,0,-.625)
  group.add(vendor.group)
  return {group,vendor,food,offer:menu[7]}
}

function findSites({center,storefronts,paths},city,roads,obstacles,elevation){
  const sites=[]
  const distance=f=>Math.hypot(f.mx-center.x,f.mz-center.z)
  for(const f of storefronts.sort((a,b)=>distance(a)-distance(b))){
    const {nx,nz,mx,mz,length}=f
    for(const offset of [-.24,.24,0]){
      const x=mx+nx*2.55+nz*length*offset,z=mz+nz*2.55-nx*length*offset
      if(Math.hypot(x-center.x,z-center.z)<4||city.blocked(x,z,1.35))continue
      if(sites.some(s=>Math.hypot(s.x-x,s.z-z)<18))continue
      if(obstacles.some(([a,b,r])=>(x-a)**2+(z-b)**2<(r+1.32)**2))continue
      if(roads.some(([type,name,p])=>onPath(x,z,p,pathWidth(type,name)*.5+1.28)))continue
      if(paths.some(p=>{
        const a=x-p.x,b=z-p.z,t=Math.max(0,Math.min(p.length,a*p.dx+b*p.dz))
        return Math.hypot(a-p.dx*t,b-p.dz*t)<1.42
      }))continue
      if(Math.abs(elevation(x+nz,z-nx)-elevation(x-nz,z+nx))>.14)continue
      sites.push({x,z,y:elevation(x,z),yaw:Math.atan2(nx,nz)})
      break
    }
    if(sites.length===menus.length)break
  }
  return sites
}

// Pool one set of carts and staff across all district rebuilds.
export function markets(scene,city,elevation){
  const assets={
    time:{value:0},fruit:new T.SphereGeometry(1,10,7),panel:parasolPanel(),
    cloth:new T.MeshLambertMaterial({side:T.DoubleSide}),
    tyre:new T.TorusGeometry(.286,.026,7,30),rim:new T.TorusGeometry(.261,.012,6,30)
  }
  const carts=menus.map((menu,i)=>cart(scene,menu,i,assets))
  const customer=createAvatar(true)
  customer.customize({jacket:'#52697c',trousers:'#b58b58',backpack:'#344336',style:'short'})
  customer.group.position.set(1.19,0,.69)
  customer.group.rotation.y=.98
  carts[1].group.add(customer.group)
  const c=cos(start.yaw),s=sin(start.yaw)
  const shore=menus.map(([, , , , , ,z])=>({
    x:start.x+c*2.94-s*z,z:start.z+s*2.94+c*z,y:0,yaw:-1.28-start.yaw
  }))
  const stops=shore.map(({x,z},i)=>{
    const [name,local,english,tags]=menus[i]
    return [name,x,z,'food cart',[local+' · '+tags+' · Rs '+carts[i].offer.price,english,'street food'].join('|')]
  })
  function place(district,local,obstacles){
    const {center}=district.userData
    const sites=shore.some(({x,z})=>Math.hypot(center.x-x,center.z-z)<118)?
      shore:findSites(district.userData,city,local.roads,obstacles,elevation)
    customer.group.visible=sites===shore
    if(customer.group.visible){
      const {x,z,yaw}=shore[1],{x:u,z:v}=customer.group.position
      obstacles.push([x+cos(yaw)*u+sin(yaw)*v,z-sin(yaw)*u+cos(yaw)*v,.28])
    }
    carts.forEach((cart,i)=>{
      const site=sites[i],{group}=cart
      cart.active=!!site
      group.visible=cart.active
      if(!site)return
      const {x,y,z,yaw}=site
      group.position.set(x,y,z)
      group.rotation.y=yaw
      cart.poleX=x-.33*cos(yaw)-.26*sin(yaw)
      cart.poleZ=z+.33*sin(yaw)-.26*cos(yaw)
      for(const u of [-.58,0,.58])obstacles.push([x+cos(yaw)*u,z-sin(yaw)*u,.44])
      obstacles.push([x-sin(yaw)*.63,z-cos(yaw)*.63,.27])
    })
  }
  function update(time,dt,player){
    assets.time.value=time
    if(customer.group.visible){
      customer.update(dt)
      customer.group.rotation.y=.98+.08*sin(time*.89)
    }
    for(const {group,active,vendor,food} of carts){
      if(!active)continue
      const {x,z}=group.position,d=Math.hypot(x-player.x,z-player.z)
      group.visible=d<78
      food.visible=d<32
      vendor.group.visible=d<42
      if(!vendor.group.visible)continue
      vendor.group.userData.mouth=group.userData.mouth
      vendor.update(dt)
      if(group.userData.speaking)vendor.head.rotation.x+=.065*sin(time*7)
      for(const {s,arm,forearm} of vendor.limbs){
        const t=time*2.1+s+x
        arm.rotation.x=.44+.14*sin(t)
        forearm.rotation.x=1.09+.21*sin(t*.91)
      }
    }
  }
  function occludes(x,y,z){
    return carts.some(cart=>{
      if(!cart.active)return false
      const height=y-cart.group.position.y
      // Keep the camera below the parasol clear of its narrow support pole.
      return height<2.85&&(x-cart.poleX)**2+(z-cart.poleZ)**2<(height<1.95?.2:1.48)**2
    })
  }
  function nearby(player){
    // Carts are reused at different storefronts as districts load.
    return carts.find(({active,group:{position}})=>active&&
      (position.x-player.x)**2+(position.z-player.z)**2<=3.4**2)
  }
  return {stops,place,update,occludes,nearby}
}
