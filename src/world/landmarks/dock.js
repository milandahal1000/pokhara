import {start} from '../city.js'

// Metres in the promenade's local frame. Negative X points out over the lake.
export const dock={inner:-4.04,outer:-12.25,center:-6,halfWidth:2,bays:-8.35}
const c=Math.cos(start.yaw),s=Math.sin(start.yaw)
const mid=(dock.bays+dock.outer)/2
export const dockStop=['Lakeside Boat Dock',start.x+c*mid-s*dock.center,start.z+s*mid+c*dock.center,
  'landmark','Phewa Lake boating platform|Boat Dock|Fewa boating']

export function onDock(x,z,normal){
  const a=x-start.x,b=z-start.z
  const u=c*a+s*b,v=c*b-s*a
  const end=dock.outer+.3-u,side=Math.abs(v-dock.center)-dock.halfWidth+.32
  if(u>dock.inner)return false
  if(end<=0&&side<=0)return true
  // At the deck's edge slide along the rail, regardless of the bank's direction.
  if(normal&&end<.2&&side<.2){
    const sign=Math.sign(v-dock.center)
    normal.x=end>side?c:sign*s
    normal.z=end>side?s:-sign*c
  }
  return false
}
