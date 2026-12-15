import * as T from '../../../vendor/three.module.min.js'
import {createAvatar,avatarDefaults} from '../../simulation/character/avatar.js'

const colors={
  presentation:['masculine','feminine'],
  style:['short','cropped','bun'],
  skin:['#f6d1b0','#eab087','#bd7953','#9a5b42','#75422e','#502c24'],
  hair:['#18181c','#291e1e','#6a3e2b','#ae5a37','#dbaa62','#dad6c9'],
  jacket:['#f29a18','#da463e','#257b72','#2164ad','#84488a','#ebede3'],
  trousers:['#303c4a','#24252b','#345978','#626443','#92816a','#cbb795'],
  backpack:['#164758','#713333','#b1783a','#393d24','#393544','#1f2427']
}
const names={presentation:'Body and face',style:'Hairstyle',skin:'Skin tone',hair:'Hair color',jacket:'Jacket',trousers:'Trousers',backpack:'Backpack'}
const $=q=>document.querySelector(q)

export function wardrobe(avatar) {
  const dialog=$('#character'),canvas=$('.preview canvas')
  const current={...avatarDefaults}
  const storage='pokhara-avatar'
  try{
    const saved=JSON.parse(localStorage.getItem(storage))
    if(saved){
      for(const key of Object.keys(colors))if(colors[key].includes(saved[key]))current[key]=saved[key]
      if(typeof saved.showBackpack==='boolean')current.showBackpack=saved.showBackpack
    }
  }catch{}
  const model=createAvatar()
  const scene=new T.Scene()
  const camera=new T.PerspectiveCamera(33,1,.05,15)
  const sun=new T.DirectionalLight(0xfff2d9,2.6)
  sun.position.set(-4,6,5)
  const rim=new T.DirectionalLight(0xbcdcff,3.1)
  rim.position.set(2,4,-2)
  scene.add(new T.HemisphereLight(0xffffff,0xe4ddce,1.8),sun,rim,model.group)
  let renderer,turn=Math.PI-.32,drag
  const choices=[]
  function apply() {
    model.customize(current)
    avatar.customize(current)
    for(const [key,value,button] of choices)button.setAttribute('aria-pressed',current[key]===value)
    $('#pack').checked=current.showBackpack
    try{localStorage.setItem(storage,JSON.stringify(current))}catch{}
  }
  for(const [key,values] of Object.entries(colors)){
    const row=document.createElement('div'),label=document.createElement('b'),list=document.createElement('div')
    label.textContent=names[key]
    for(const [i,value] of values.entries()){
      const b=document.createElement('button')
      if(key==='style'||key==='presentation') b.textContent=value[0].toUpperCase()+value.slice(1)
      else {
        b.className='swatch'
        b.style.setProperty('--color',value)
        b.setAttribute('aria-label',names[key]+' '+(i+1))
      }
      b.onclick=()=>{
        current[key]=value
        if(key==='backpack'){
          current.showBackpack=true
          turn=.38
        }else if(key==='skin'||key==='style'||key==='presentation')turn=Math.PI-.32
        apply()
      }
      choices.push([key,value,b])
      list.append(b)
    }
    row.append(label,list)
    $('#colors').append(row)
  }
  apply()
  $('#pack').onchange=e=>{current.showBackpack=e.target.checked;turn=.38;apply()}
  $('#reset').onclick=()=>{Object.assign(current,avatarDefaults);turn=Math.PI-.32;apply()}
  $('#done').onclick=()=>dialog.close()
  $('#turn').onclick=()=>turn+=Math.PI
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=e.clientX}
  canvas.onpointermove=e=>{if(drag!=null){turn+=(e.clientX-drag)*.017;drag=e.clientX}}
  canvas.onlostpointercapture=()=>drag=null
  $('#avatarButton').onclick=()=>{
    renderer??=new T.WebGLRenderer({canvas,antialias:true,alpha:true})
    renderer.setPixelRatio(Math.min(devicePixelRatio,2))
    dialog.showModal()
  }
  return dt=>{
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(camera.aspect!==w/h || canvas.width!==Math.floor(w*renderer.getPixelRatio())){
      renderer.setSize(w,h,false)
      camera.aspect=w/h
      camera.updateProjectionMatrix()
      camera.position.set(0,1.16,Math.max(4,1.58/camera.aspect))
      camera.lookAt(0,.80,0)
    }
    model.group.rotation.y=turn
    model.update(dt,0)
    renderer.render(scene,camera)
  }
}
