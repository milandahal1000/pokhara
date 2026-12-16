import * as T from '../../vendor/three.module.min.js'

function coinFace(){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=256
  const ctx=canvas.getContext('2d')
  const gold=ctx.createLinearGradient(60,0,196,256)
  gold.addColorStop(0,'#fff2a5')
  gold.addColorStop(.55,'#ffbf29')
  gold.addColorStop(1,'#ed8610')
  ctx.fillStyle=gold
  ctx.fillRect(0,0,256,256)
  ctx.beginPath()
  ctx.arc(128,128,116,0,Math.PI*2)
  ctx.strokeStyle='#b4640a'
  ctx.lineWidth=5
  ctx.stroke()
  ctx.font='bold 142px Georgia, serif'
  ctx.textAlign='center'
  ctx.fillStyle='#fff1a3'
  ctx.fillText('Rs',128,180)
  ctx.fillStyle='#6d3207'
  ctx.fillText('Rs',128,174)
  const texture=new T.CanvasTexture(canvas)
  texture.colorSpace=T.SRGBColorSpace
  return texture
}

export function createCoins(scene,wallet,elevation){
  const profile=[[.35,-.04],[.37,-.055],[.4,-.033],[.4,.033],[.37,.055],[.35,.04]]
  const rim=new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x,y)),40)
  rim.rotateX(Math.PI/2)
  const coin=new T.Mesh(rim,new T.MeshPhongMaterial({color:0xffbf32,emissive:0xba6300,specular:0xffed9f}))
  const face=new T.Mesh(new T.CircleGeometry(.355,40),new T.MeshBasicMaterial({map:coinFace()}))
  const reverse=face.clone()
  face.position.z=.041
  reverse.position.z=-.041
  reverse.rotation.y=Math.PI
  coin.add(face,reverse)

  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=64
  const ctx=canvas.getContext('2d'),halo=ctx.createRadialGradient(32,32,0,32,32,32)
  halo.addColorStop(0,'#3a1b0099')
  halo.addColorStop(.56,'#ffb82077')
  halo.addColorStop(1,'#ffb82000')
  ctx.fillStyle=halo
  ctx.fillRect(0,0,64,64)
  const glow=new T.Mesh(new T.PlaneGeometry(1.28,1.28),new T.MeshBasicMaterial({
    map:new T.CanvasTexture(canvas),transparent:true,depthWrite:false
  }))
  const markers=[]
  return (time,player)=>{
    let active=0
    for(const [,x,z] of wallet.around(player.x,player.z,72)){
      const dx=player.x-x,dz=player.z-z
      if(dx*dx+dz*dz>72*72)continue
      if(!markers[active]){
        const marker=new T.Group()
        marker.add(coin.clone(),glow.clone())
        markers.push(marker)
        scene.add(marker)
      }
      const marker=markers[active++],[token,light]=marker.children
      marker.visible=true
      marker.position.set(x,elevation(x,z),z)
      light.position.y=.025
      light.rotation.x=-Math.PI/2+Math.atan(elevation(x,z-.5)-elevation(x,z+.5))
      light.rotation.z=Math.atan(elevation(x+.5,z)-elevation(x-.5,z))
      const phase=time*2.3+x+z
      token.position.y=1.05+.075*Math.sin(phase)
      token.rotation.y=Math.atan2(dx,dz)+.52*Math.sin(phase*.61)
    }
    for(let i=active;i<markers.length;i++)markers[i].visible=false
  }
}
