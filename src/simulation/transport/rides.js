import * as T from '../../../vendor/three.module.min.js'
import {batch} from '../../shared/batch.js'

const rubber=0x222529, silver=0xc3ced1, dark=0x34404b, axle=Math.PI/2

export function vehicle(parent,bike,motor=false) {
  const frame=new T.Group(), parts=batch(frame)
  const color=motor?0xb62926:bike?0x149797:0xee5330
  const front=bike?-.76:-.49,rear=bike ? .44:.41,r=bike ? .34:.125
  const wheels=[front,rear].map(z=>{
    const pivot=new T.Group(), w=batch(pivot)
    pivot.position.set(0,r,z)
    frame.add(pivot)
    const tube=motor ? .065 : bike ? .026:.034
    w.add(new T.TorusGeometry(r-tube,tube,10,40),rubber,0,0,0,1,1,1,axle)
    w.add(new T.TorusGeometry(r-2*tube,.012,6,40),silver,0,0,0,1,1,1,axle)
    w.round(dark,0,0,0,.04,.125,.04,0,0,axle)
    for(let i=0;i<10;i++)w.box(bike?silver:dark,0,0,0,.009,2*r-.095,.006,0,i*Math.PI/10)
    w.box(0xf5a12a,0,.69*r,0,.019,.042,.026)
    w.finish()
    return pivot
  })
  function tube(x,y,z,h,d,radius,paint=color) {
    parts.round(paint,x,(y+h)/2,(z+d)/2,radius,Math.hypot(h-y,d-z),radius,0,Math.atan2(d-z,h-y))
  }
  const z=motor?-.52:bike?-.62:-.465, y=motor?1.03:bike?1.05:1.15
  parts.round(dark,0,y,z,.016,.57,.016,0,0,axle)
  parts.box(0xfff7cc,0,y-.024,z-.026,.066,.046,.061)
  for(const s of [-1,1]){
    parts.round(rubber,.235*s,y,z,.023,.125,.023,0,0,axle)
    parts.box(silver,.24*s,y-.022,z-.045,.086,.012,.012)
    tube(.065*s,r,front,bike ? .7:.31,bike?-.65:front,.018,dark)
    tube(.066*s,r,rear,bike ? .86:.105,bike?0:.22,.013)
  }
  const pedals=[]
  if(motor){
    parts.box(dark,0,.47,-.07,.38,.37,.47)
    parts.box(color,0,.74,-.26,.42,.34,.49,0,-.23)
    parts.box(color,0,.686,.25,.35,.19,.70,0,.15)
    parts.box(rubber,0,.798,.225,.34,.087,.58,0,.11)
    parts.box(0xe63623,0,.77,.61,.26,.096,.072,0,.26)
    parts.round(0xfff6b5,0,.91,-.72,.127,.091,.127,0,axle)
    parts.round(silver,.19,.38,.414,.057,.66,.057,0,axle+.24)
    parts.round(rubber,.19,.46,.749,.036,.032,.036,0,axle+.24)
    for(let i=0;i<5;i++)parts.box(silver,0,.4+i*.052,-.08,.39,.018,.37)
    for(const s of [-1,1]){
      tube(s*.08,.32,.44,.52,0,.03,dark)
      tube(s*.08,.32,-.76,.99,-.56,.031,silver)
      tube(s*.22,.99,-.52,1.17,-.56,.01,dark)
      parts.box(rubber,s*.22,1.17,-.56,.133,.084,.03)
      parts.box(silver,s*.16,.245,-.12,.17,.04,.07)
    }
  }else if(bike){
    tube(0,.32,-.1,.91,.012,.023)
    tube(0,.32,-.1,.79,-.63,.026)
    tube(0,.79,-.012,.84,-.63,.021)
    tube(0,.66,-.66,y,z,.02,dark)
    parts.box(0x672e21,0,.903,.013,.18,.06,.24)
    parts.box(0xeb382b,0,.852,.059,.08,.034,.037)
    parts.round(dark,0,.32,-.1,.088,.044,.088,0,0,axle)
    for(const s of [-1,1]){
      tube(s*.06,.32,-.1,r,rear,.013)
      tube(.065,.32+s*.075,-.1,r+s*.035,rear,.005,rubber)
      const crank=new T.Group(), p=batch(crank)
      crank.position.set(s*.096,.32,-.1)
      p.box(silver,0,.075*s,0,.025,.15,.025)
      p.finish()
      frame.add(crank)
      const pedal=new T.Group(), platform=batch(pedal)
      platform.box(rubber,0,-.01,0,.118,.024,.095)
      platform.finish()
      pedal.position.set(.05*s,.15*s,0)
      crank.add(pedal)
      pedals.push(pedal)
    }
  }else{
    parts.box(dark,0,.082,0,.237,.074,.66)
    parts.box(rubber,0,.124,0,.234,.012,.65)
    parts.box(color,0,.074,0,.24,.022,.64)
    tube(0,.09,-.29,.27,front,.041)
    tube(0,.27,front,y,z,.028)
    parts.box(0xe72919,0,.162,.475,.097,.038,.052)
    parts.box(dark,0,y+.01,z+.038,.079,.025,.083,0,.28)
    parts.add(new T.TorusGeometry(.15,.016,6,20,Math.PI*.72),dark,0,r,rear,1,1,1,axle,.45)
  }
  parts.finish()
  parent.add(frame)
  frame.visible=false
  return {frame,front,rear,spin(distance,angle){
    for(const wheel of wheels)wheel.rotation.x-=distance/r
    for(const pedal of pedals){
      pedal.parent.rotation.x=-angle
      pedal.rotation.x=angle
    }
  }}
}

export function createMotion(parent) {
  const bike=vehicle(parent,true),scooter=vehicle(parent,false)
  const takeoffTime=.12,recoveryTime=.24
  return {
    mode:'walk',air:0,land:0,vertical:0,takeoff:0,speed:0,skid:0,crank:0,impact:0,
    vx:0,vz:0,turn:0,drive:0,look:0,queuedJump:false,
    get jumping(){return !!(this.takeoff||this.air||this.vertical)},
    get windup(){return this.takeoff/takeoffTime},
    stopWalking(){
      this.vx=this.vz=this.turn=this.drive=this.speed=this.look=this.takeoff=0
      this.queuedJump=false
    },
    setMode(mode){
      this.mode=mode
      this.meal=null
      this.recoil=null
      this.stopWalking()
      this.vertical=this.skid=this.crank=this.air=this.land=this.impact=0
      bike.frame.visible=mode==='bike'
      if(bike.frame.visible)bike.spin(0,0)
      scooter.frame.visible=mode==='scooter'
      this.vehicle=mode==='bike'?bike:mode==='scooter'?scooter:null
    },
    jump(){
      if(this.mode!=='walk'||this.meal)return false
      if(this.jumping){
        if(this.vertical<0&&this.air<.30)this.queuedJump=true
        return false
      }
      // A landing already bends the knees for a second jump.
      if(this.land)this.queuedJump=true
      else this.takeoff=takeoffTime
      return true
    },
    step(dt,groundChange){
      if(!dt)return
      this.impact=Math.max(0,this.impact-dt*2.8)
      const planted=this.takeoff||this.land*recoveryTime
      this.land=Math.max(0,this.land-dt/recoveryTime)
      if(!this.vertical&&!this.air){
        if(!this.takeoff&&!this.queuedJump)return
        this.takeoff=Math.max(0,this.takeoff-dt)
        if(dt<planted)return
        this.queuedJump=false
        this.vertical=2.8+.55*T.MathUtils.smoothstep(this.speed,0,7.1)
        // Only the airborne fraction of this frame moves relative to the slope.
        groundChange*=(dt-planted)/dt
        dt-=planted
        if(!dt)return
      }
      this.air+=dt*(this.vertical-4.905*dt)-groundChange
      this.vertical-=9.81*dt
      if(this.air<=0){
        this.vertical=this.air=0
        this.land=1
      }
    },
    accelerate(dt,input,boost,brake){
      this.skid*=Math.exp(-(brake?15:6)*dt)
      if(Math.abs(this.skid)<.02)this.skid=0
      const pedal=this.mode==='bike'
      const top=pedal?(boost?10:6):(boost?13:8)
      const target=brake?0:input<0?input*2:input*top
      const delta=dt*(brake?18:!input?3.2:pedal?4.5:6)
      this.speed+=T.MathUtils.clamp(target-this.speed,-delta,delta)
    },
    spin(distance){
      this.crank=(this.crank+distance*1.24)%(Math.PI*2)
      this.vehicle.spin(distance,this.crank)
    }
  }
}
