import * as T from '../../../vendor/three.module.min.js'

export async function loadTextures(settings) {
  const loader = new T.TextureLoader()
  const textures={}
  const names=['himalaya','foothills','paving','facades','homes','leaves',
    'stone_pavers.jpg','stone_normal.jpg','stone_rough.jpg','asphalt_04.jpg','leafy_grass.jpg','brick_pavement_03.jpg',
    'asphalt_normal.jpg','brick_normal.jpg','grass_normal.jpg','plaster.jpg']
  await Promise.all(names.map(async file=>{
    const name=file.split('.')[0]
    const tex=await loader.loadAsync(window.images?.[name] || 'assets/'+(file.includes('.')?file:file+'.png'))
    if(!name.endsWith('_normal') && name!=='stone_rough')tex.colorSpace=T.SRGBColorSpace
    if(file.endsWith('.jpg')||name==='paving')tex.wrapS=tex.wrapT=T.RepeatWrapping
    tex.anisotropy=4
    textures[name]=tex
  }))
  const noise=new T.DataTexture(Uint8Array.from({length:256*256},()=>Math.random()*255),256,256,T.RedFormat)
  noise.wrapS=noise.wrapT=T.RepeatWrapping
  noise.minFilter=noise.magFilter=T.LinearFilter
  noise.needsUpdate=true
  textures.noise=noise
  const originals=new Map(Object.values(textures).filter(tex=>tex!==noise).map(tex=>[tex,tex.image]))
  const highSource=window.images?.asphalt_4k||'assets/asphalt_4k.webp'
  let high
  function change(){
    const {texture}=settings.profile
    for(const [tex,original] of originals){
      const source=tex===textures.asphalt_04&&high?.complete&&high.naturalWidth&&texture>=4096?high:original
      const scale=Math.min(1,texture/Math.max(source.width,source.height))
      const width=Math.round(source.width*scale)
      if(tex.image.width===width)continue
      let image=source
      if(scale<1){
        image=document.createElement('canvas')
        image.width=width
        image.height=Math.round(source.height*scale)
        image.getContext('2d').drawImage(source,0,0,width,image.height)
      }
      tex.dispose()
      tex.image=image
      tex.needsUpdate=true
    }
    if(texture>=4096&&!high){
      high=new Image()
      high.onload=change
      high.src=highSource
    }
  }
  change()
  return {textures,change}
}
