import {start} from '../city.js'

export function getHeight(grid) {
  const {values,width,height,spacing}=grid
  function sample(x,z) {
    const u=Math.max(0,Math.min(width-1.001,(x-grid.x)/spacing))
    const v=Math.max(0,Math.min(height-1.001,(z-grid.z)/spacing))
    const i=Math.floor(u)+Math.floor(v)*width
    const s=u%1,t=v%1
    return (values[i]*(1-s)+values[i+1]*s)*(1-t)+(values[i+width]*(1-s)+values[i+width+1]*s)*t
  }
  const lake=sample(start.x,start.z)
  return (x,z)=>sample(x,z)-lake
}
