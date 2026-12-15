import {waterLevel} from './city.js'

const waves=[
  [.023,.011,.71,.075,0],
  [-.009,.052,-1.25,.045,1.7],
  [.041,-.033,.42,.031,3.1]
]

export function waveHeight(x,z,time){
  return waves.reduce((sum,[kx,kz,speed,amplitude,phase])=>
    sum+amplitude*Math.sin(kx*x+kz*z+speed*time+phase),0)
}

export function waterSurfaceAt(x,z,time){
  return waterLevel+waveHeight(x,z,time*.81)
}

export const waterWaveGLSL=`float waterHeight(vec2 p,float t){return ${waves.map(([x,z,speed,amplitude,phase])=>
  `${amplitude}*sin(p.x*${x}+p.y*${z}+t*${speed}+${phase})`).join('+')};}`
