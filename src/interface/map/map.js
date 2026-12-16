import {dock,dockStop,onDock} from '../../world/landmarks/dock.js'
import {trace} from '../../world/terrain/landscape.js'
import {roadWidths,pathWidth} from '../../world/roads/street.js'
import {start,names,onPath} from '../../world/city.js'
import {directory,coordinates,approach} from './places.js'
import {message} from '../controls.js'

const $=q=>document.querySelector(q)
const TAU=2*Math.PI
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n))
function canvas(w,h){
  const sheet=document.createElement('canvas')
  sheet.width=w;sheet.height=h
  return sheet.getContext('2d')
}

function paintMap(city,grid) {
  const {data}=city
  const [west,north,east,south]=data.bounds
  const factor=3200/Math.max(east-west,south-north)
  const overview=canvas(Math.ceil((east-west)*factor),Math.ceil((south-north)*factor))
  const relief=canvas(grid.width,grid.height)
  const pixels=relief.createImageData(grid.width,grid.height)
  const {width,values,spacing}=grid
  for(let i=width;i<values.length-width;i++){
    const shade=clamp((values[i+1]-values[i-1]+values[i+width]-values[i-width])/spacing,-.9,.9)
    const high=clamp((values[i]-800)/420,0,1)
    pixels.data.set([201+shade*41-high*33,222+shade*42-high*13,183+shade*40-high*22,255],i*4)
  }
  relief.putImageData(pixels,0,0)

  function streets(ctx,local,x,z,scale,detail){
    ctx.save()
    ctx.scale(scale,scale)
    ctx.translate(-x,-z)
    ctx.lineJoin=ctx.lineCap='round'
    trace(ctx,data.boundary)
    ctx.clip()
    ctx.drawImage(relief.canvas,grid.x,grid.z,grid.width*spacing,grid.height*spacing)
    const roads=local.roads.filter(([t])=>t!=='river')
    ctx.strokeStyle='#e8e5da'
    for(const [type,,p] of roads){
      if(!roadWidths[type])continue
      trace(ctx,p)
      ctx.lineWidth=type==='track'?17:55
      ctx.stroke()
    }
    for(const [color,polygons] of [['#a5d49d',local.parks],['#79bedb',local.water],['#acd296',local.islands]]){
      ctx.fillStyle=color
      for(const p of polygons){trace(ctx,p);ctx.fill()}
    }
    for(const [type,,p] of local.roads)if(type==='river'){
      trace(ctx,p);ctx.strokeStyle='#79bedb';ctx.lineWidth=15;ctx.stroke()
    }
    for(const edge of [true,false]){
      for(const [type,,p] of roads) {
        const w=roadWidths[type] || (type==='runway'?40:2)
        if(!detail && w<=2)continue
        trace(ctx,p)
        ctx.lineWidth=Math.max(w,1.5/scale)+(edge?Math.max(1.4,1.5/scale):0)
        ctx.strokeStyle=edge?'#c2bcad':w>=10?'#ffde93':w===2?'#fffcdf':'#fffefa'
        ctx.stroke()
      }
    }
    if(detail) {
      ctx.save()
      ctx.translate(start.x,start.z)
      ctx.rotate(start.yaw)
      ctx.fillStyle='#925a30'
      ctx.fillRect(dock.outer,dock.center-dock.halfWidth,dock.inner-dock.outer,2*dock.halfWidth)
      ctx.restore()
      ctx.fillStyle='#c7bcb2'
      ctx.strokeStyle='#ac9f94'
      ctx.lineWidth=1.5/scale
      for(const [,p] of local.buildings){
        trace(ctx,p)
        ctx.closePath()
        ctx.fill()
        if(scale>2)ctx.stroke()
      }
    }
    ctx.restore()
  }
  streets(overview,data,west,north,factor,false)
  const caches=new Map()
  return (target,cx,cz,ratio)=>{
    const {width,height}=target.canvas
    target.fillStyle='#d5dfdd'
    target.fillRect(0,0,width,height)
    if(ratio<.5){
      target.drawImage(overview.canvas,width/2+(west-cx)*ratio,height/2+(north-cz)*ratio,overview.canvas.width*ratio/factor,overview.canvas.height*ratio/factor)
      return
    }
    // Cache a little beyond the viewport to keep walking and dragging cheap.
    let tile=caches.get(target)
    const margin=180
    if(!tile||tile.width!==width||tile.height!==height||tile.ratio!==ratio||
      Math.max(Math.abs(tile.x-cx),Math.abs(tile.z-cz))*ratio>=margin){
      const sheet=tile?.sheet||canvas(1,1)
      sheet.canvas.width=width+2*margin
      sheet.canvas.height=height+2*margin
      const r=Math.max(sheet.canvas.width,sheet.canvas.height)/(2*ratio)
      const local=city.nearby(cx,cz,r)
      streets(sheet,local,cx-sheet.canvas.width/(2*ratio),cz-sheet.canvas.height/(2*ratio),ratio,true)
      tile={sheet,width,height,x:cx,z:cz,ratio,roads:local.roads}
      caches.set(target,tile)
    }
    target.drawImage(tile.sheet.canvas,Math.round((tile.x-cx)*ratio)-margin,Math.round((tile.z-cz)*ratio)-margin)
    return tile.roads
  }
}

function arrow(c,x,y,angle,size) {
  c.save()
  c.translate(x,y)
  c.rotate(angle)
  c.scale(size,size)
  c.lineCap=c.lineJoin='round'
  c.shadowBlur=6;c.shadowColor='#162e4a99'
  c.beginPath()
  c.moveTo(0,-17);c.lineTo(12,12);c.lineTo(0,7);c.lineTo(-12,12);c.closePath()
  c.lineWidth=6;c.strokeStyle='#fff';c.stroke()
  c.shadowBlur=0
  c.lineWidth=2;c.strokeStyle='#162d38';c.stroke()
  c.fillStyle='#ffb81f';c.fill()
  c.restore()
}

function compass(yaw) {
  const c=$('#compass canvas').getContext('2d')
  c.clearRect(0,0,664,100)
  const deg=yaw*180/Math.PI
  c.textAlign='center'
  for(let i=Math.floor(deg/5)-15;i<=Math.ceil(deg/5)+15;i++){
    const x=332+(i*5-deg)*4.7
    c.globalAlpha=clamp((330-Math.abs(x-332))/95,0,1)
    c.fillStyle=i%72===0?'#ffdb68':'#fff'
    c.fillRect(x-1.5,48,3,i%9===0?20:i%3===0?13:8)
    if(i%9===0){
      c.font=i%18===0?'bold 32px Arial':'bold 24px Arial'
      c.fillText(['N','NE','E','SE','S','SW','W','NW'][(i/9%8+8)%8],x,35)
    }
  }
  c.globalAlpha=1
  c.fillStyle='#ffcf5b'
  c.beginPath();c.moveTo(332,68);c.lineTo(344,85);c.lineTo(320,85);c.fill()
}


function distance(meters) {
  return meters>=1000?(meters/1000).toFixed(1)+' km':Math.round(meters)+' m'
}

// Keep a nearby pickup's bearing visible just outside the player arrow.
function coinOffset(dx,dz,radius){
  const d=Math.hypot(dx,dz)
  if(!d)return [0,-radius]
  const f=Math.max(1,radius/d)
  return [dx*f,dz*f]
}

function category(type) {
  return type[0].toUpperCase()+type.slice(1).replaceAll('_',' ')
}

const colors={water:'#14678b',park:'#227346',temple:'#a2492c',hospital:'#ae373d',hotel:'#765199',
  shop:'#00655f','food cart':'#a23c17',
  restaurant:'#b45420',cafe:'#a45329',museum:'#765199',airport:'#396e9b',attraction:'#31784b',viewpoint:'#287046'}

export function setupMap(city,player,travel,grid,wallet,sound) {
  const {data}=city
  const raster=paintMap(city,grid)
  const mini=$('#mini canvas').getContext('2d')
  const atlas=$('#atlas canvas'),ctx=atlas.getContext('2d')
  const dialog=$('#map'),hint=$('#mapHint')
  const query=$('#query'),results=$('#results'),card=$('#selection')
  const {places,landmarks,search}=directory(data)
  const filters=$('#filters'),types=['','shop','food cart','money']
  const money=wallet.places
  const remaining=()=>money.length.toLocaleString('en-US')+' left'
  const rupees=n=>'Rs '+n.toLocaleString('en-US')
  function balance(){
    const amount=rupees(wallet.balance)
    $('#wallet output').textContent=amount
    $('#wallet').setAttribute('aria-label','Wallet, '+amount+'. Find money on the map')
  }
  balance()
  const shops=places.filter(p=>p[3]==='shop')
  const carts=places.filter(p=>p[3]==='food cart')
  const placeholder=query.placeholder
  let filter='',fittingCarts=false
  const priority=new Set(['museum','attraction','airport','cave','temple','viewpoint','hospital','water','park'])
  const localities=places.filter(p=>p[3]==='locality')
  const known=new Set(landmarks.map(p=>p[0]))
  const pins=places.filter(p=>!known.has(p[0])&&p[3]!=='street'&&p[3]!=='river'&&p[3]!=='address')
  pins.sort((a,b)=>Number(priority.has(b[3]))-Number(priority.has(a[3])))
  const [west,north,east,south]=data.bounds
  let x,z,scale,home,press,selected,house,goal
  let lastX,lastZ,lastYaw
  function collect(place){
    const added=wallet.collect(place)
    balance()
    lastX=undefined
    if(!added)return 'Already collected'
    sound.collect()
    return '+'+rupees(place[4])+' · Wallet '+rupees(wallet.balance)
  }
  const labels=[]
  const dist=([,a,b])=>(player.x-a)**2+(player.z-b)**2
  const px=(a,b)=>[atlas.width/2+(a-x)*scale,atlas.height/2+(b-z)*scale]
  const world=(a,b)=>[x+(a*2-atlas.width/2)/scale,z+(b*2-atlas.height/2)/scale]
  function dot(c,u,v,r,color){
    c.beginPath();c.arc(u,v,r,0,TAU)
    c.fillStyle=color;c.fill()
    c.lineWidth=3;c.strokeStyle='white';c.stroke()
  }
  function moneyPins(pu,pv){
    ctx.font='bold 24px Arial'
    const radius=Math.max(atlas.width,atlas.height)/(2*scale)
    const points=radius<1500?wallet.around(x,z,radius).sort((a,b)=>dist(a)-dist(b)):money
    // Limit city-wide views to one tappable pin per grid cell.
    const used=new Set(),cell=scale<2?136:56
    for(const place of points){
      if(place===selected)continue
      const [a,b]=px(place[1],place[2])
      const [dx,dz]=coinOffset(a-pu,b-pv,66)
      const u=pu+dx,v=pv+dz
      const key=Math.floor(u/cell)*1000+Math.floor(v/cell)
      if(u<25||u>atlas.width-25||v<25||v>atlas.height-25||
        used.has(key)||labels.some(p=>Math.abs(u-p.u)<p.w+30&&Math.abs(v-p.v)<p.h+30))continue
      used.add(key)
      dot(ctx,u,v,23,'#75471a')
      ctx.beginPath();ctx.arc(u,v,19,0,TAU)
      ctx.fillStyle='#ffd568';ctx.fill()
      ctx.fillStyle='#573210';ctx.fillText('Rs',u,v+1)
      labels.push({u,v,w:30,h:30,place,market:true})
    }
  }
  // Keep tappable shop names clear of controls and other pins. A crowded
  // location still gets a selectable dot when there is room for one.
  function marketPins(){
    const food=filter==='food cart'
    const points=food?carts:shops
    const visible=points.filter(([,a,b])=>Math.abs(a-x)*scale<atlas.width/2 && Math.abs(b-z)*scale<atlas.height/2)
    const dist=([,a,b])=>(a-x)**2+(b-z)**2
    visible.sort((a,b)=>dist(a)-dist(b))
    const color=colors[filter]
    ctx.font='bold 24px Arial'
    for(const place of visible){
      const [name,a,b]=place
      const [u,v]=px(a,b)
      const clear=(cx,w,h)=>cx>=w && cx<=atlas.width-w && v>=h && v<=atlas.height-h &&
        !labels.some(p=>Math.abs(cx-p.u)<w+p.w+5 && Math.abs(v-p.v)<h+p.h+5)
      if(!clear(u,16,16))continue
      let text=food && atlas.width<1280?name.replace(/^Lakeside /,''):name
      const limit=Math.max(u,atlas.width-u)-50
      if(ctx.measureText(text).width>limit){
        while(text.length>1 && ctx.measureText(text+'…').width>limit)text=text.slice(0,-1)
        text+='…'
      }
      const w=ctx.measureText(text).width*.5+32
      let side=0
      if(clear(u+w-20,w,23))side=1
      else if(clear(u-w+20,w,23))side=-1
      const cx=u+side*(w-20)
      if(side){
        ctx.fillStyle='#fffffff5'
        ctx.strokeStyle=color
        ctx.lineWidth=2
        ctx.beginPath()
        ctx.roundRect(cx-w,v-22,2*w,44,22)
        ctx.fill();ctx.stroke()
        ctx.fillStyle=color
        ctx.fillText(text,cx+side*14,v)
      }
      dot(ctx,u,v,side?13:10,color)
      labels.push({u:cx,v,w:side?w:16,h:side?23:16,place,market:true})
    }
  }
  function label(place,angle=0) {
    const [name,a,b,type]=place
    const [u,v]=px(a,b)
    if(u<0||u>atlas.width||v<0||v>atlas.height||name.length>56)return
    const street=type==='street',water=type==='water'||name==='Phewa Lake'
    const major=type==='landmark'||type==='locality'
    ctx.font=street?'500 21px Arial':water?'italic 600 27px Georgia':major?'700 25px Arial':'600 22px Arial'
    const textWidth=ctx.measureText(name).width
    const lift=street?0:water?3:25
    const w=Math.abs(textWidth*Math.cos(angle))*.5+13
    const h=Math.abs(textWidth*Math.sin(angle))*.5+20
    if(u<w||v<h+lift||u>atlas.width-w||v>atlas.height-h)return
    if(labels.some(p=>Math.abs(u-p.u)<p.w+w&&Math.abs(v-p.v)<p.h+h+8))return
    labels.push({u,v,w,h,place})
    const color=colors[type]||'#293d48'
    if(!water&&!street)dot(ctx,u,v,major?8:7,color)
    ctx.save()
    ctx.translate(u,v-lift)
    ctx.rotate(angle)
    ctx.fillStyle=water?'#18536b':street?'#645b4a':color
    ctx.strokeStyle=water?'#ffffff80':'#ffffffec'
    ctx.lineWidth=street?5:6
    ctx.strokeText(name,0,0);ctx.fillText(name,0,0)
    ctx.restore()
  }
  function roadNames(roads){
    for(const [type,name,p] of roads){
      if(!name || type==='river'||(scale<1.8 && !(roadWidths[type]>=8)))continue
      let best,span=0
      for(let i=2;i<p.length;i+=2){
        const a=(p[i]+p[i-2])*.5,b=(p[i+1]+p[i-1])*.5
        if(Math.abs(a-x)*scale>atlas.width/2||Math.abs(b-z)*scale>atlas.height/2)continue
        const dx=p[i]-p[i-2],dz=p[i+1]-p[i-1],len=Math.hypot(dx,dz)
        if(len>span){
          span=len
          best=[a,b,Math.atan2(dz,dx)]
        }
      }
      if(!best||span*scale<Math.min(85,name.length*5))continue
      const [a,b,angle]=best
      label([name,a,b,'street'],Math.abs(angle)>Math.PI/2?angle+Math.PI:angle)
    }
  }
  function draw() {
    x=clamp(x,west,east)
    z=clamp(z,north,south)
    const roads=raster(ctx,x,z,scale)
    labels.length=0
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    ctx.lineJoin='round'
    const [pu,pv]=px(player.x,player.z)
    for(const el of [filters,$('#zoom'),$('.mapCredit'),$('.osmCredit'),card]){
      if(!el.hidden)labels.push({u:el===card?atlas.width*.5:2*el.offsetLeft+el.offsetWidth,
        v:2*el.offsetTop+el.offsetHeight,w:el.offsetWidth,h:el.offsetHeight})
    }
    const underPins=filter==='food cart'||filter==='money'
    if(underPins)arrow(ctx,pu,pv,player.yaw,1.85)
    else labels.push({u:pu,v:pv,w:26,h:26})
    if(selected){
      const [u,v]=px(selected[1],selected[2])
      labels.push({u,v,w:26,h:32,place:selected,market:true})
      if(house){
        ctx.save()
        ctx.translate(atlas.width/2-x*scale,atlas.height/2-z*scale)
        ctx.scale(scale,scale)
        trace(ctx,house[1]);ctx.closePath()
        ctx.fillStyle='#ffbd4b';ctx.fill()
        ctx.lineWidth=4/scale;ctx.strokeStyle='#97581a';ctx.stroke()
        ctx.restore()
      }
    }
    if(filter==='money'){
      moneyPins(pu,pv)
      labels.push({u:pu,v:pv,w:30,h:36})
    }else if(filter)marketPins()
    for(const point of landmarks)label(point)
    if(roads)roadNames(roads)
    if(!filter)for(const p of pins){
      if(scale<.12 && p[3]!=='water' && p[3]!=='airport')continue
      if(scale<.9 && !priority.has(p[3]) && p[3]!=='locality')continue
      if(Math.abs(x-p[1])*scale<atlas.width/2 && Math.abs(z-p[2])*scale<atlas.height/2)label(p)
    }
    if(!underPins)arrow(ctx,pu,pv,player.yaw,1.85)
    if(selected){
      const [u,v]=px(selected[1],selected[2])
      dot(ctx,u,v,17,'#da482b')
      dot(ctx,u,v,5,'#fff')
    }
  }
  function size() {
    atlas.width=atlas.clientWidth*2;atlas.height=atlas.clientHeight*2
    home=Math.min(atlas.width/(east-west),atlas.height/(south-north))*.95
    scale=Math.max(home,scale||0)
    if(fittingCarts)fitCarts()
    draw()
  }
  function fitCarts(){
    const a=carts.map(p=>p[1]),b=carts.map(p=>p[2])
    const top=atlas.width>1000?40:148,bottom=78
    const height=Math.max(108,atlas.height-top-bottom)
    scale=clamp(height/(Math.max(...b)-Math.min(...b)),home,16)
    x=(Math.min(...a)+Math.max(...a))*.5
    z=(Math.min(...b)+Math.max(...b))*.5+(bottom-top)/(2*scale)
  }
  function fitMoney(cx=player.x,cz=player.z){
    if(!money.length)return
    const local=wallet.around(cx,cz,200)
    const dist=p=>(p[1]-cx)**2+(p[2]-cz)**2
    const nearest=(local.length?local:money).reduce((a,b)=>dist(a)<dist(b)?a:b)
    const d=Math.sqrt(dist(nearest))
    scale=clamp(72/d,3,12)
    const near=d*scale<Math.min(atlas.width,atlas.height)*.3
    x=near?cx:nearest[1]
    z=near?cz:nearest[2]
  }
  function setFilter(type){
    filter=type
    fittingCarts=filter==='food cart' && carts.length>0
    types.forEach((t,i)=>filters.children[i].setAttribute('aria-pressed',String(t===type)))
    query.placeholder=filter==='money'?'Find money by location':filter==='food cart'?'Search street food':filter?'Search shops':placeholder
    reset()
  }
  types.forEach((type,i)=>filters.children[i].onclick=()=>{
    setFilter(type)
    if(filter==='money')fitMoney()
    else if(fittingCarts)fitCarts()
    else if(filter==='shop' && shops.length){
      const dist=([,a,b])=>(a-x)**2+(b-z)**2
      const nearest=shops.reduce((a,b)=>dist(a)<dist(b)?a:b)
      x=nearest[1];z=nearest[2]
      scale=3
    }
    draw()
  })
  function reset(){
    results.hidden=true
    query.value=''
    card.hidden=true
    selected=house=null
    $('#visit').textContent='Visit'
    if(filter==='money'){
      hint.textContent=money.length?'Select a gold pin to collect · '+remaining()+' · Wallet '+rupees(wallet.balance):
        'All coins collected · Wallet '+rupees(wallet.balance)
      return
    }
    hint.textContent=filter==='shop'?'Select a shop or zoom in for more names':
      filter==='food cart'?'Select a street food cart on Lakeside':'Select a place, street or building'
  }
  function open(type=''){
    dialog.showModal()
    setFilter(type)
    x=player.x;z=player.z
    scale=atlas.clientWidth<600?1.2:.8
    size()
    if(type==='money'){fitMoney();draw()}
    if(innerWidth>660)query.focus()
    else dialog.querySelector('.close').focus()
  }
  function choose(place,building) {
    fittingCarts=false
    reset()
    query.blur()
    const [,a,b,type,aliases='']=place
    if(type==='money'){
      selected=place
      x=a;z=b;scale=Math.max(1.5,scale)
      $('#chosen').textContent=place[0]
      $('#details').textContent=distance(Math.hypot(a-player.x,b-player.z))+' from you'
      $('#coords').textContent=coordinates(a,b)
      $('#visit').textContent='Collect '+rupees(place[4])
      card.hidden=false
      draw()
      return
    }
    house=building||city.buildingAt(a,b)
    const info=house && city.buildingInfo(house)
    const name=place[0]||info.label
    selected=[name,a,b,type]
    x=a;z=b
    scale=name===dockStop[0]?16:house?Math.max(6,scale):Math.max(1.5,scale)
    $('#chosen').textContent=name
    const meta=house?.[2]
    const details=[category(type)]
    if(info?.address && info.address!==name)details.push(info.address)
    if(info?.tenants.length===1 && info.tenants[0][0]!==name)details.push(info.tenants[0][0])
    if(house?.[0])details.push(house[0]+' floor'+(house[0]===1?'':'s'))
    if(meta?.height>=1)details.push(meta.height+' m tall')
    else if(house)details.push('Height estimated')
    if(aliases)details.push(aliases.split('|')[0])
    $('#details').textContent=details.join(' · ')
    $('#coords').textContent=coordinates(a,b)
    card.hidden=false
    hint.textContent=distance(Math.hypot(a-player.x,b-player.z))+' from you'
    draw()
  }
  function go(place,quick=false) {
    const target=approach(city,place,quick)
    if(target){
      if(travel(target,place)){
        goal=[place[0],player.x,player.z]
        lastX=undefined
        dialog.close()
        return
      }
    }
    hint.textContent='No clear approach found. Select a nearby path.'
  }
  $('#visit').onclick=()=>{
    if(selected[3]!=='money')return go(selected)
    const note=collect(selected)
    reset()
    if(money.length)hint.textContent=note+' · '+remaining()
    draw()
    if(money.length&&!labels.some(p=>p.place?.[3]==='money')){
      fitMoney(x,z)
      draw()
    }
  }
  $('#dismiss').onclick=()=>{reset();draw()}
  const matches=[]
  function showResults(){
    const term=query.value.trim().toLowerCase()
    results.replaceChildren()
    results.hidden=!term
    matches.length=0
    if(results.hidden)return
    const list=filter==='money'?money.filter(p=>p[0].toLowerCase().includes(term)).map(place=>{
      const name=place[0].toLowerCase()
      const rank=name===term?0:known.has(place[0])&&name.startsWith(term)?1:2
      return {place,rank,distance:Math.sqrt(dist(place))}
    }).sort((a,b)=>a.rank-b.rank||a.distance-b.distance):
      search(query.value,player).filter(({place})=>!filter||place[3]===filter)
    if(!list.length){
      const empty=document.createElement('p')
      empty.textContent=filter?'No matches in this category. Select All to search Pokhara.':'No match in the Pokhara map.'
      results.append(empty)
      return
    }
    function more(){
      for(const {place,distance:d} of list.slice(matches.length,matches.length+24)){
        const [name,,,type,aliases]=place
        const button=document.createElement('button'),label=document.createElement('span')
        const detail=document.createElement('small'),away=document.createElement('em')
        const icon=document.querySelector('.location svg').cloneNode(true)
        label.textContent=name
        detail.textContent=type==='money'?rupees(aliases):category(type)+(aliases?' · '+aliases.split('|')[0]:'')
        label.append(detail)
        away.textContent=distance(d)
        button.append(icon,label,away)
        button.onclick=()=>choose(place)
        results.append(button)
        matches.push(button)
      }
      if(matches.length<list.length){
        const next=document.createElement('button')
        next.textContent='More results ('+(list.length-matches.length)+')'
        next.onclick=()=>{next.remove();more()}
        results.append(next)
      }
    }
    more()
    results.scrollTop=0
  }
  query.oninput=showResults
  query.onfocus=showResults
  $('#lookup').onkeydown=e=>{
    if(results.hidden)return
    if(e.key==='Escape'){
      e.preventDefault()
      query.value='';results.hidden=true
      query.focus()
    }else if(e.key==='Enter' && e.target===query){
      e.preventDefault()
      matches[0]?.click()
    }else if(e.key==='ArrowDown'||e.key==='ArrowUp'){
      e.preventDefault()
      const i=matches.indexOf(e.target)+(e.key==='ArrowUp'?-1:1)
      if(i<0)query.focus()
      else matches[i]?.focus()
    }
  }
  function zoom(factor,a=atlas.width/4,b=atlas.height/4) {
    fittingCarts=false
    const [u,v]=world(a,b)
    scale=clamp(scale*factor,home,16)
    const [l,t]=world(a,b)
    x+=u-l;z+=v-t
    if(scale===home){x=(west+east)/2;z=(north+south)/2}
    draw()
  }
  const zooms=$('#zoom').children
  zooms[0].onclick=()=>zoom(1.65)
  zooms[1].onclick=()=>zoom(1/1.65)
  zooms[2].onclick=()=>{
    if(filter==='money'){reset();fitMoney()}
    else{setFilter('');x=player.x;z=player.z;scale=1.6}
    draw()
  }
  atlas.onwheel=e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*.0015),e.offsetX,e.offsetY)}
  atlas.onpointerdown=e=>{
    results.hidden=true
    query.blur()
    atlas.setPointerCapture(e.pointerId)
    press=[e.clientX,e.clientY,x,z]
  }
  atlas.onpointermove=e=>{
    if(!press)return
    fittingCarts=false
    x=press[2]-(e.clientX-press[0])*2/scale
    z=press[3]-(e.clientY-press[1])*2/scale
    draw()
  }
  atlas.onpointerup=e=>{
    if(press && Math.hypot(e.clientX-press[0],e.clientY-press[1])<6){
      const [a,b]=world(e.offsetX,e.offsetY)
      const label=labels.find(p=>p.place&&Math.abs(p.u-e.offsetX*2)<p.w&&
        Math.abs(p.v-e.offsetY*2+(p.market?0:11))<p.h+(p.market?4:16))
      const building=scale>=2 && city.buildingAt(a,b)
      if(filter==='money'){
        if(label?.place?.[3]==='money')choose(label.place)
        else if(selected){reset();draw()}
      }else if(label?.market)choose(label.place)
      else if(building){
        choose(['',a,b,'building'],building)
      }else if(label)choose(label.place)
      else if(!city.inCity(a,b))hint.textContent='Choose a point inside Pokhara'
      else if(travelToStreet(a,b))dialog.close()
      else hint.textContent='No street nearby. Select a road or footpath.'
    }
    press=null
  }
  function travelToStreet(a,b){
    const target=city.nearest(a,b,Math.min(110,Math.max(12,32/scale)))
    if(!target||!travel(target))return false
    goal=null
    lastX=undefined
    return true
  }
  atlas.onpointercancel=()=>press=null
  window.addEventListener('resize',()=>{if(dialog.open)size()})
  for(const name of [names[0],dockStop[0],"Devi's Falls",'Tal Barahi Temple','World Peace Pagoda','Bindhyabasini Temple','Sarangkot',...names.slice(1)]) {
    const point=landmarks.find(([label])=>label===name)
    const btn=document.createElement('button')
    btn.textContent=name
    btn.onclick=()=>go(point,true)
    $('#trips').append(btn)
  }
  $('#mini').onclick=$('#mapButton').onclick=()=>open()
  $('#wallet').onclick=()=>open('money')
  const districts=[...landmarks.filter(p=>p!==dockStop&&p[0]!=='Phewa Lake'),...localities]
  return ()=>{
    if(lastX===player.x&&lastZ===player.z&&lastYaw===player.yaw)return
    const moved=lastX!==player.x||lastZ!==player.z
    lastX=player.x;lastZ=player.z;lastYaw=player.yaw
    compass(player.yaw)
    const roads=raster(mini,player.x,player.z,.68)
    if(moved){
      const pickup=wallet.nearby(player)
      if(pickup)message(collect(pickup))
      const closest=districts.reduce((a,b)=>dist(a)<dist(b)?a:b)
      const here=onDock(player.x,player.z)?dockStop:goal&&goal[0]!==dockStop[0]&&dist(goal)<120**2?goal:closest
      $('#district').textContent=player.boating?'Phewa Lake':dist(here)<1400**2?here[0]:'Pokhara'
      const street=roads.find(([type,name,path])=>name&&type!=='river'&&onPath(player.x,player.z,path,pathWidth(type,name)/2+2))
      $('#street').textContent=street?.[1]||''
      $('#street').hidden=player.boating||here===dockStop||!street || street[1]===here[0]
    }
    for(const point of landmarks) {
      const x=190+(point[1]-player.x)*.68,y=190+(point[2]-player.z)*.68
      if(Math.hypot(x-190,y-190)<40)continue
      dot(mini,x,y,9,'#234960')
    }
    const shown=[]
    const coins=wallet.around(player.x,player.z,260).sort((a,b)=>dist(a)-dist(b))
    for(const place of coins){
      if(dist(place)>260**2||shown.length===18)break
      const [dx,dz]=coinOffset((place[1]-player.x)*.68,(place[2]-player.z)*.68,52)
      if(shown.some(([a,b])=>(a-dx)**2+(b-dz)**2<32**2))continue
      shown.push([dx,dz])
      dot(mini,190+dx,190+dz,dist(place)<65**2?12:8,'#f2a30b')
    }
    if(Math.abs(player.x-start.x)<130 && Math.abs(player.z-start.z)<310){
      mini.fillStyle='#185672'
      mini.textAlign='center'
      mini.font='italic 23px Georgia'
      mini.fillText('Phewa',104-(player.x-start.x)*.68,187)
      mini.fillText('Lake',104-(player.x-start.x)*.68,213)
    }
    if(goal && dist(goal)>240**2)goal=null
    if(goal && dist(goal)>24**2){
      const f=Math.min(.68,163/Math.sqrt(dist(goal)))
      dot(mini,190+(goal[1]-player.x)*f,190+(goal[2]-player.z)*f,13,'#da482b')
    }
    arrow(mini,190,190,player.yaw,2)
  }
}
