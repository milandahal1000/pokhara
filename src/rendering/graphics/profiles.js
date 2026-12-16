export const profiles={
  low:    {pixels:960000, texture:1024, shadow:1024, reflection:0,    detail:75,  range:250, drops:400,  grass:32, samples:0},
  medium: {pixels:1850000,texture:2048, shadow:2048, reflection:640,  detail:140, range:450, drops:1400, grass:64, samples:2},
  high:   {pixels:3700000,texture:4096, shadow:4096, reflection:1024, detail:250, range:800, drops:3200, grass:88, samples:4}
}

export function qualityFor(settings,feature){
  const level=settings[feature]
  return level&&level!=='auto'?level:settings.quality||'medium'
}

export function settingsFor(saved,mobile){
  const override=value=>Object.hasOwn(profiles,value)?value:'auto'
  return {
    quality:Object.hasOwn(profiles,saved?.quality)?saved.quality:mobile?'low':'medium',
    crowds:override(saved?.crowds),contacts:override(saved?.contacts),reflections:override(saved?.reflections),
    get profile(){return profiles[this.quality]},
    hour:Number.isFinite(saved?.hour)&&saved.hour>=0&&saved.hour<24?saved.hour:16,
    cycle:saved?.cycle!==false,
    weather:['clear','cloudy','rain'].includes(saved?.weather)?saved.weather:'clear',
    environment:{night:{value:0},rain:{value:0},wet:{value:0},cloud:{value:0},twilight:{value:0}}
  }
}

export function viewport(renderer,camera,settings){
  let scale=1,seconds=0,frames=0
  function resize(){
    const limit=Math.sqrt(settings.profile.pixels/(innerWidth*innerHeight))
    renderer.setPixelRatio(scale*Math.min(devicePixelRatio,settings.quality==='high'?2:1.6,limit))
    renderer.setSize(innerWidth,innerHeight,false)
    camera.aspect=innerWidth/innerHeight
    camera.fov=camera.aspect<.85?65:54
    camera.updateProjectionMatrix()
  }
  window.addEventListener('resize',resize)
  resize()
  return {
    change(){scale=1;seconds=frames=0;resize()},
    sample(dt){
      // Use wall time, including dropped frames, independently of the physics step.
      if(dt<=0||dt>1)return
      seconds+=dt
      if(++frames<10||seconds<3)return
      const fps=frames/seconds
      const next=fps<26?Math.max(.66,scale-.17):fps>49?Math.min(1,scale+.17):scale
      if(Math.abs(next-scale)>.01){scale=next;resize()}
      frames=seconds=0
    }
  }
}
