import * as T from '../../../vendor/three.module.min.js'
import {shrine} from '../landmarks/landmarks.js'
import {buildingShrine} from '../landmarks/temples.js'
import {walls,residential,masonry,fittings,signAtlas,surfaces} from './materials.js'
import {batch} from '../../shared/batch.js'

const produce = new T.SphereGeometry(1,7,5)
const plaster=[0xc87d65,0xeeb779,0xa0c1a1,0xd4b198,0x903e2c,0xedbe60,0xe4dbc8,0x78bbb7]
const trims=[0xf4dec0,0xe7e0d5,0xd6c8aa,0xf1d7b3,0x522d25,0xe8d392,0xe7e2d6,0xc1e7e0]
const iron=0x273037, sandstone=0x89796a
const shades=['#73322b','#085650','#364d67','#284782','#474934','#87261b','#583354','#174766']
const timber=0x553127
const fabrics=[0xe1d5bf,0x296686,0x8e3b30,0x35425c,0xd1a039]

function entrance(block,x,width,top,recess,shop,seed,high){
  const frame=shop?iron:timber
  const h=Math.min(top-.18,shop?2.16:2.32),w=Math.min(width*.25,shop?1.58:1.04)
  const depth=.06-recess
  for(const s of [-1,1])block(frame,x+s*w/2,h/2,depth,.076,h,.1)
  block(frame,x,h,depth,w+.08,.09,.11)
  if(shop){
    // Keep the glazed entrance clear of the raised roller shutter.
    block(iron,x,h/2,depth,.046,h,.06)
    const drop=Math.min(top-h-.05,.19+seed%4*.08)
    block(0x687476,x,top-drop/2,-.04,width-.3,drop,.065)
    if(high)for(let i=.055;i<drop;i+=.075)block(0x404643,x,top-i,0,width-.32,.018,.024)
  }else{
    block(0x734433,x,h/2,depth,w-.072,h-.05,.05)
    if(high)for(const y of [.31,.74])block(timber,x,h*y,depth+.03,w*.74,h*.32,.028)
  }
  block(0xd1ae70,x+(shop ? .1 : w*.34),h*.47,depth+.075,.046,shop ? .39 : .15,.055)
}

function balcony(block,x,y,w,seed){
  const side=seed%2?-1:1
  if(seed%4===0){
    // A sheet and two narrower towels draped over the top rail.
    for(let i=-1;i<=1;i++){
      const h=.46+.09*((i+seed)%4)
      block(fabrics[(seed+i+5)%5],x+i*.53,y+1.14-h*.5,1.1,.48,h,.034,.09)
    }
  }else if(seed%3===1){
    const a=x+side*(w*.5-.45)
    block(0x983e2b,a,y+.97,1.07,.78,.24,.3)
    for(let i=-1;i<=1;i++){
      block(i?0x385733:0x639139,a+i*.24,y+1.14,1.07,.24,.15,.26,.15*i)
      block(i?0xcb4948:0xfdad37,a+i*.24,y+1.24,1.09,.12,.09,.12)
    }
  }else if(seed%3===2){
    const a=x+side*(w*.5-.66)
    block(0xc7c1ad,a,y+.5,.24,.98,.65,.48)
    block(iron,a-.11,y+.5,.49,.61,.51,.025)
    for(let i=-2;i<=2;i++)block(0xa4a9a7,a-.11,y+.5+i*.089,.514,.63,.028,.026)
  }
}

function display(block,x,w,seed,cafe){
  if(cafe){
    block(timber,x,.46,-.15,w,.72,.53)
    block(0xedcd93,x,.85,-.15,w+.08,.08,.59)
    for(const sign of [-1,1]){
      block(0xf2dfcd,x+sign*w*.31,.99,-.11,.14,.19,.14)
      block(0x274230,x+sign*w*.31,1.18,-.11,.26,.25,.19)
    }
  }else{
    for(let row=0;row<3;row++){
      const y=.55+row*.4
      block(timber,x,y,-.18,w,.07,.48)
      for(let i=0;i<5;i++){
        const h=.14+((i+row+seed)%4)*.05
        block(fabrics[(seed+3*row+i)%5],x+(i-2)*w*.19,y+.035+h/2,-.22,w*.16,h,.24)
      }
    }
  }
}

// Score street-facing edges so shops and entrances face the road.
function streets(roads,buildings){
  // The spatial index returns whole road polylines, often several kilometres long.
  let west=Infinity,east=-Infinity,north=Infinity,south=-Infinity
  for(const [,p] of buildings){
    for(let i=0;i<p.length;i+=2){
      west=Math.min(west,p[i]);east=Math.max(east,p[i])
      north=Math.min(north,p[i+1]);south=Math.max(south,p[i+1])
    }
  }
  const segments=[]
  for(const [type,name,p] of roads){
    if(type==='river'||type==='runway') continue
    const major=['trunk','primary','secondary','tertiary'].includes(type)||name.includes('Lakeside Foot')
    for(let i=2;i<p.length;i+=2){
      const x=p[i-2],z=p[i-1],dx=p[i]-x,dz=p[i+1]-z
      if(Math.min(x,p[i])>east+35||Math.max(x,p[i])<west-35||
         Math.min(z,p[i+1])>south+35||Math.max(z,p[i+1])<north-35)continue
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

const utility=new Set(['garage','shed','cowshed','hut','farm','farm_auxiliary','warehouse','industrial'])
const metalRoofs=[0x3a7779,0x778894,0x713d2c,0x9c4231,0x3e6590]

// Both skyline and street models use the same estimates when the map lacks heights.
function profile([known,p,meta={}],x,z,base,area){
  const seed=Math.abs(Math.round(p[0]*213+p[1]*337))
  const hill=base>170 || x < -1800
  const lake=!hill&&x>-600&&x<470&&z>-1350&&z<850
  const center=!hill&&(Math.hypot(x-2512,z-48)<650||Math.hypot(x-2735,z+1532)<720)
  const shed=utility.has(meta.type)
  const measured=meta.height>=1
  const floors=known || (measured?Math.max(1,Math.round(meta.height/3.1)):
    area<28||shed?1:area<55||hill?1+seed%2:
    center||meta.type==='hotel'?3+seed%3:lake?2+seed%3:2+seed%2)
  const pitch=meta.roofShape ? meta.roofShape!=='flat' : shed||hill&&seed%4!==0||!center&&!lake&&floors<=2&&seed%6===1
  const rise=pitch?Math.min(2,Math.sqrt(area)*.19,measured?meta.height*.24:2):0
  const top=measured?meta.height-rise:floors*(3.06+seed%6*.067)
  return {seed,hill,lake,center,shed,measured,floors,pitch,rise,top}
}

export function buildingHeight(building,x,z,base=0){
  const [,p,meta]=building
  if(meta?.height>=1)return meta.height
  let area=0
  for(let i=0,j=p.length-2;i<p.length;j=i,i+=2)area+=p[j]*p[i+1]-p[i]*p[j+1]
  const {top,rise}=profile(building,x,z,base,Math.abs(area)*.5)
  return top+rise
}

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

export function addBuildings(buildings,group,textures,elevation,roads=[],temples,obstacles=[],options={}) {
  const {quality='medium',environment}=options
  const low=quality==='low',high=quality==='high'
  surfaces(textures,environment)
  const signs=options.detail===false?null:signAtlas(group,buildings,quality,environment?.night)
  const storefronts=group.userData.storefronts=[]
  const {x:cx,z:cz}=group.userData.center
  const parts=batch(group)
  const segments=streets(roads,buildings)
  const sheets=[walls,residential,signs?.material,masonry].map(material=>({material,points:[],uv:[],colors:[],rooms:[]}))
  const color=new T.Color()
  function vertex(sheet,x,y,z,u,v,light=1){
    sheet.points.push(x,y,z)
    sheet.uv.push(u,v)
    sheet.colors.push(color.r*light,color.g*light,color.b*light)
  }
  if(temples){
    for(const site of temples.sites){
      const {x,z,r,p}=site
      if(Math.abs(cx-x)>235+r||Math.abs(cz-z)>235+r)continue
      shrine(parts,site,elevation)
      if(!p)obstacles.push([x,z,r])
    }
  }
  for(const building of buildings) {
    if(temples?.hosts.has(building))continue
    const [,p,meta={}]=building
    const roof=[], edges=[]
    let x=0,z=0,area=0
    for(let i=0;i<p.length;i+=2){
      x+=p[i]; z+=p[i+1]
      area+=p[i]*p[(i+3)%p.length]-p[i+1]*p[(i+2)%p.length]
      roof.push(new T.Vector2(p[i],p[i+1]))
    }
    x/=roof.length;z/=roof.length
    if(meta.type==='temple'){
      shrine(parts,buildingShrine(building),elevation)
      continue
    }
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
    const near=options.detail??(Math.hypot(cx-x,cz-z)<96)
    const base=elevation(x,z)
    const {seed,hill,lake,center,shed,measured,floors,pitch,rise,top}=profile(building,x,z,base,size)
    const step=top/floors
    const store=front?.length>=4 && (meta.type ? businesses.has(meta.type) :
      best>-25&&size>30&&(front.major?(hill?seed%4===0:seed%5!==1):(lake||center)&&seed%4===0))
    if(store&&front.length>5&&best>-20)storefronts.push(front)
    const variant=Math.floor(seed/7)%4
    const style=store?(lake&&variant===3?5:4+variant):(hill&&variant===1?3:variant)
    const tint=meta.color||wallTones[Math.floor(seed/13)%wallTones.length]
    const accent=meta.color||(hill?0xe0cdad:plaster[style]),trim=hill?timber:trims[(style+Math.floor(seed/23))%trims.length]
    let radius=0,rx,rz
    color.set(meta.roofColor||(pitch?metalRoofs[seed%metalRoofs.length]:0x9f9382))
    const faces=T.ShapeUtils.triangulateShape(roof,[])
    if(pitch&&edges.length)pitchedRoof(roof,faces,edges,rise,(v,h)=>vertex(sheets[3],v.x,base+top+h,v.y,0,0))
    else for (const face of faces) {
      for (const i of face)vertex(sheets[3],p[2*i],base+top,p[2*i+1],0,0)
      if(measured||!near||size<48)continue
      // Anchor the equipment on a contained roof triangle, even on concave footprints.
      const [a,b,c]=face.map(i=>roof[i]),u=b.distanceTo(c),v=c.distanceTo(a),w=a.distanceTo(b),sum=u+v+w
      const r=Math.abs((b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x))/sum
      if(r>radius){radius=r;rx=(a.x*u+b.x*v+c.x*w)/sum;rz=(a.y*u+b.y*v+c.y*w)/sum}
    }
    if(radius&&front&&(!low||seed%3===0))roofDetails(parts,rx,base+top,rz,radius,Math.atan2(front.nx,front.nz),seed)
    for (const edge of edges){
      const {mx,mz,nx,nz,length}=edge,half=length*.5
      const yaw=Math.atan2(nx,nz),entry=front===edge
      const detail=near&&entry,shop=entry&&store
      const bay=detail&&!low&&!shed
      const sheet=sheets[store?0:1]
      function block(tone,x,y,d,w,h,depth,tilt=0){
        parts.box(tone,mx+nz*x+nx*d,base+y,mz-nx*x+nz*d,w,h,depth,yaw,tilt)
      }
      function panel(target,l,r,low,high,d,u=0,v=0,du=0,dv=0,shade=1){
        if(target===sheet){
          const room=(seed+Math.round(low*7+l*31+mx))%256
          for(let i=0;i<6;i++)target.rooms.push(room)
        }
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
      if(near&&(!low||entry)){
        const lip=measured||pitch?top-.445:top
        block(accent,0,lip+.17,0,length+.12,.37,.25)
        if(!low)block(trim,0,lip+.385,.04,length+.28,.095,.43)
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
          const recess=bay?(shop ? .55 : .24):0
          panel(sheet,left,right,.07,storefrontTop,-recess,u+.247*(1-sw),v,.494*sw,.494*(shop?.21:split),.7)
          if(recess){
            // Close all reveals so oblique views into the shop see its floor and ceiling.
            for(const side of [-1,1]){
              block(accent,mid+side*(width/2-.085),storefrontTop*.5,-recess/2,.18,storefrontTop,recess+.04)
            }
            block(sandstone,mid,.116,-recess/2,width,.17,recess+.02)
            block(trim,mid,storefrontTop-.065,-recess/2,width,.13,recess+.05)
            entrance(block,mid,width,storefrontTop,recess,shop,seed+i,high)
            if(shop&&width>4.6&&i===0){
              const cafe=meta.type==='cafe'||meta.type==='restaurant'||style===5
              display(block,mid+width*.313,Math.min(2.32,width*.259),seed,cafe)
            }
          }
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
          const inset=bay ? .13 : 0
          panel(sheet,left,right,y,y+step,-inset,u+.247*(1-window),v+.494*sy,.494*window,.247*(1-split),.82)
          if(inset){
            block(trim,mid,y+step-.071,-.06,width,.14,.22)
            for(const side of [-1,1])block(accent,mid+side*(width/2-.088),y+step/2,-.06,.18,step,.22)
          }
          if(!detail)continue
          const full=(lake||seed%3===1)&&width<12
          const ledge=full?width-.38:Math.min(4.8,width*.37+.38)
          const open=width>4.1&&!shed&&(seed%5!==2||!store)
          block(trim,mid,y+.035,.10,width,.145,.32)
          if(open){
            block(accent,mid,y,.52,ledge,.20,1.12)
            block(trim,mid,y+.11,.55,ledge+.08,.075,1.16)
            const rail=hill||style===4?timber:iron
            const bars=Math.ceil(ledge/(low?2.3:1.1))
            for(let k=0;k<=bars;k++)block(rail,mid+(.5-k/bars)*(ledge-.12),y+.63,1.04,.055,.98,.055)
            for(const h of low?[.55,1.1]:[.32,.68,1.1])block(rail,mid,y+h,1.04,ledge-.07,h>1?.065:.035,.055)
            if(!low&&i===0&&(high||f===1))balcony(block,mid,y,ledge,seed+f)
            for(const side of [-1,1])block(rail,mid+side*(ledge/2-.06),y+1.1,.53,.065,.065,1.06)
          }
          if(!low&&width>=7&&!full){
            for(const side of [-1,1]){
              const a=mid+side*width*.317
              block(trim,a,y+step*.823,.12,width*.26,.107,.31)
              block(trim,a,y+step*.24,.067,width*.252,.078,.21)
              if(high)for(const side of [-1,1])block(trim,a+side*width*.121,y+step*.54,.014,.06,step*.59,.09)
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
          const patch=signs?.label(label,shade)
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
          if(!low&&!meta.type&&width>5&&i===0&&seed%3===0){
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
            if(!low)block(0xf2ce8a,mid,step-.38,1.544,width-.23,.033,.018)
            if(high&&lake){
              const n=Math.ceil(width/1.1)
              for(let k=0;k<n;k++)block(0xe6d3a3,left+(k+.5)*width/n,step-.015,.75,width/(n*2),.018,1.56,.19)
            }
            for(const side of [-1,1])block(iron,mid+side*(width*.5-.26),step-.28,.65,.044,.055,1.38,-.18)
          }
        }
      }
      if(detail&&!low){
        for(const s of [-1,1])block(trim,s*(half-.1),top*.5,.04,.19,top,.18)
        block(0x7d7768,half-.29,top*.5,.073,.072,top,.092)
      }
    }
  }
  parts.finish(fittings)
  for(const {points,material,uv,colors,rooms} of sheets){
    if (!points.length)continue
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(points,3))
    if(material.map)geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    if(rooms.length)geometry.setAttribute('room',new T.Float32BufferAttribute(rooms,1))
    geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    geometry.computeVertexNormals()
    const obj=new T.Mesh(geometry,material)
    obj.castShadow=obj.receiveShadow=true
    group.add(obj)
  }
}
