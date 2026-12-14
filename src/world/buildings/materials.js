import * as T from '../../../vendor/three.module.min.js'

const day={value:0}
export const walls=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true})
export const residential=walls.clone(), masonry=walls.clone(), fittings=new T.MeshLambertMaterial()

// Local UVs keep signs stable when adjacent blocks stream in and out.
export function signAtlas(group,buildings,quality,night=day){
  const count=buildings.filter(([,,m])=>m?.name||m?.address).length
  if(!count||typeof document==='undefined')return
  const cols=Math.min(4,count),rows=Math.min(24,Math.ceil(count/cols))
  const width=quality==='high'?512:quality==='low'?240:384,height=Math.round(width/6)
  const canvas=document.createElement('canvas')
  canvas.width=cols*width
  canvas.height=rows*height
  const c=canvas.getContext('2d')
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  const material=new T.MeshLambertMaterial({map,side:T.DoubleSide})
  material.onBeforeCompile=shader=>{
    shader.uniforms.night=night
    shader.fragmentShader='uniform float night;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      outgoingLight+=diffuseColor.rgb*night*vec3(.96,.81,.62);
      #include <opaque_fragment>
    `)
  }
  group.userData.dispose=()=>{map.dispose();material.dispose()}
  let index=0
  function label(name,background){
    if(index>=cols*rows)return
    const x=index%cols,y=Math.floor(index/cols)
    index++
    c.setTransform(width/512,0,0,height/86,x*width,y*height)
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
  return {material,label}
}

export function surfaces({plaster,noise,himalaya,facades,homes},{night=day,wet=day}={}){
  walls.map=facades
  residential.map=homes
  for(const material of [walls,residential,masonry,fittings]){
    material.onBeforeCompile=shader=>{
      shader.uniforms.night=night
      shader.uniforms.wet=wet
      shader.uniforms.stucco={value:plaster}
      shader.uniforms.grain={value:noise}
      shader.uniforms.summits={value:himalaya}
      shader.uniforms.storefront={value:material===walls?1:0}
      const varying='varying vec3 facadePoint, facadeNormal;\n#ifdef USE_MAP\nvarying float roomNumber;\n#endif\n'
      shader.vertexShader=varying+'#ifdef USE_MAP\nattribute float room;\n#endif\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        #ifdef USE_MAP
          roomNumber=room;
        #endif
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
        uniform float storefront,night,wet;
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
          if(storefront>.5 && tile.y<cut)glazing=(1.-smoothstep(.41,.48,abs(tile.x-.5)))*smoothstep(.02,.12,level);
          float brightness=dot(diffuseColor.rgb,vec3(.21,.71,.08));
          float pane=glazing*(1.-smoothstep(.13,.34,brightness));
          vec3 painted=vColor.rgb*(.23+1.21*brightness);
          diffuseColor.rgb=mix(diffuseColor.rgb,painted,(1.-glazing*.88)*smoothstep(.03,.17,brightness)*.76);
        #else
          #include <color_fragment>
        #endif
        float damp=wet*smoothstep(.14,.93,.64*runoff+.18*rough+.32*max(nWall.y,0.));
        diffuseColor.rgb*=(.57+.47*rough+.17*grime+.13*runoff)*(1.-.32*damp);
      `).replace('#include <opaque_fragment>',`
        #ifdef USE_MAP
          vec3 eyeRay=normalize(facadePoint-cameraPosition);
          vec3 reflected=reflect(eyeRay,nWall);
          vec2 skyUV=vec2(.5+.46*reflected.x+.05*reflected.z,.09+clamp(reflected.y,0.,.36)*2.45);
          vec3 glint=texture2D(summits,skyUV).rgb;
          float edge=pow(1.-clamp(abs(dot(nWall,eyeRay)),0.,1.),3.);
          outgoingLight=mix(outgoingLight,glint*vec3(.62,.79,.82)*(1.-.96*night),pane*(.13+edge*.35));
          // Keep a window's light fixed to its room as the camera moves.
          vec2 room=vec2(roomNumber,floor(tile.x*3.));
          float lamp=texture2D(grain,(room+.5)/256.).r;
          float lit=smoothstep(.37,.51,lamp+.26*storefront);
          vec3 glow=mix(vec3(1.,.46,.145),vec3(.78,.85,1.),smoothstep(.82,.96,lamp));
          outgoingLight+=night*glow*lit*pane*(.22+.59*brightness+.13*storefront);
        #endif
        outgoingLight+=vec3(.035,.055,.076)*damp*(1.-.75*night);
        #include <opaque_fragment>
      `)
    }
  }
}
