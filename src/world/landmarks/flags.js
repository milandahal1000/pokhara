import * as T from '../../../vendor/three.module.min.js'
import {windGLSL,windClock} from '../vegetation/foliage.js'

const cord=new T.LineBasicMaterial({color:0x263337})
let fabric
const dyes=[0x1757b4,0xf1e9ca,0xe7352b,0x099352,0xffbd13]

function flagMaterial() {
  const canvas=document.createElement('canvas')
  canvas.width=192;canvas.height=256
  const ctx=canvas.getContext('2d')
  ctx.fillStyle='#fff'
  ctx.fillRect(0,0,192,256)
  ctx.strokeStyle='#858279'
  ctx.lineWidth=3
  ctx.strokeRect(9,13,174,229)
  ctx.strokeRect(14,18,164,219)
  ctx.fillStyle='#96918b'
  for(let y=25;y<232;y+=8){
    for(let x=19;x<170;x+=6){
      if(Math.hypot(x-96,y-128)<40)continue
      ctx.fillRect(x,y,5,1)
      ctx.fillRect(x+2,y,Math.random()*3+1,1+Math.random()*6)
    }
  }
  for(let i=0;i<3;i++){
    ctx.beginPath();ctx.arc(96,128,21+7*i,0,2*Math.PI);ctx.stroke()
  }
  for(let i=0;i<12;i++){
    ctx.translate(96,128);ctx.rotate(Math.PI/6)
    ctx.fillRect(-1,-28,2,28)
    ctx.translate(-96,-128)
  }
  const ink=new T.CanvasTexture(canvas)
  ink.colorSpace=T.SRGBColorSpace
  const cloth=new T.MeshLambertMaterial({map:ink,vertexColors:true,side:T.DoubleSide,emissive:0x27170c})
  cloth.onBeforeCompile=shader=>{
    shader.uniforms.seconds=windClock
    shader.vertexShader=windGLSL+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float gust=gustAt((modelMatrix*vec4(position,1.)).xz);
      float flutter=sin(position.x*6.-seconds*3.8+uv.y*2.)*.07+sin(position.x*28.-seconds*6.+uv.y*3.)*.026;
      float sway=(1.-uv.y)*gust;
      transformed.xz+=sway*(windDirection*.14+vec2(0.,.07+flutter));
      transformed.y+=sway*(.055+flutter*.41);
    `)
  }
  return cloth
}

export function flags(group,x,z,y,ex,ez,ey) {
  const pos=[],colors=[],uv=[],index=[],c=new T.Color()
  const count=Math.floor(Math.hypot(ex-x,ez-z)/.35)
  const at=t=>[x+t*(ex-x),y+(ey-y)*t-.75*Math.sin(t*Math.PI),z+t*(ez-z)]
  for(let i=0;i<count;i++){
    c.set(dyes[i%5]).multiplyScalar(.82+.2*Math.cos(i))
    const drop=.395+.045*Math.sin(i*36)
    for(let j=0;j<=4;j++)for(let k=0;k<=5;k++){
      const u=k/5,v=j/4
      const [a,b,d]=at((i+u*.92)/count)
      const m=pos.length/3
      pos.push(a+.04*v,b-drop*v,d+.032*Math.sin(8*u+i)*v)
      uv.push(u,1-v)
      colors.push(c.r,c.g,c.b)
      if(k&&j)index.push(m-7,m-6,m,m-7,m,m-1)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(index)
  geo.computeVertexNormals()
  fabric??=typeof document==='undefined'?new T.MeshLambertMaterial({vertexColors:true}):flagMaterial()
  const cloth=new T.Mesh(geo,fabric)
  cloth.castShadow=true
  group.add(cloth)
  const line=new T.BufferGeometry().setFromPoints(Array.from({length:32},(_,i)=>new T.Vector3(...at(i/31))))
  group.add(new T.Line(line,cord))
}
