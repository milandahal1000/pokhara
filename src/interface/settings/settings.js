import {settingsFor} from '../../rendering/graphics/profiles.js'

const key='pokhara.display'
export function readSettings(){
  let saved
  try{saved=JSON.parse(localStorage.getItem(key))}catch{}
  return settingsFor(saved,matchMedia('(pointer:coarse), (max-width:660px)').matches)
}

export function settingsMenu(settings,apply){
  const dialog=document.querySelector('#settings')
  const hour=dialog.querySelector('#hour'),clock=dialog.querySelector('output')
  const cycle=dialog.querySelector('#cycle')
  const description=dialog.querySelector('#qualityNote')
  function refresh(){
    const minutes=Math.floor(settings.hour*60)
    clock.value=[Math.floor(minutes/60),minutes%60].map(n=>String(n).padStart(2,'0')).join(':')
    hour.value=settings.hour
    hour.setAttribute('aria-valuetext',clock.value)
    cycle.checked=settings.cycle
    for(const radio of dialog.querySelectorAll('input[type=radio]'))radio.checked=radio.value===settings[radio.name]
    for(const select of dialog.querySelectorAll('select')){
      select.value=settings[select.name]
      select.options[0].textContent='Auto · '+select.querySelector('[value="'+settings.quality+'"]').textContent
    }
    const {range,detail}=settings.profile
    description.textContent=detail+' m of close detail · '+range+' m building distance'
    dialog.dataset.light=settings.hour<5.5||settings.hour>=19?'night':settings.hour<7.5||settings.hour>17?'dusk':'day'
    dialog.dataset.weather=settings.weather
  }
  function save(){
    const {quality,crowds,contacts,reflections,weather,hour,cycle}=settings
    try{localStorage.setItem(key,JSON.stringify({quality,crowds,contacts,reflections,weather,hour,cycle}))}catch{}
    refresh()
  }
  document.querySelector('#settingsButton').onclick=()=>{
    refresh()
    dialog.showModal()
  }
  hour.oninput=()=>{
    settings.hour=Number(hour.value)
    settings.cycle=false
    save()
  }
  dialog.onchange=e=>{
    const el=e.target
    if(el===cycle)settings.cycle=cycle.checked
    else if(el.type==='radio'||el.tagName==='SELECT')settings[el.name]=el.value
    save()
    if(el.name==='quality')apply()
  }
  dialog.querySelector('#resume').onclick=()=>dialog.close()
}
