const subtitle=document.querySelector('#subtitle')
let timer

export function conversation(text,gender='female'){
  subtitle.textContent=text
  subtitle.hidden=false
  clearTimeout(timer)
  timer=setTimeout(()=>subtitle.hidden=true,3600)
  const speech=window.speechSynthesis
  if(!speech||typeof SpeechSynthesisUtterance==='undefined')return
  const utterance=new SpeechSynthesisUtterance(text)
  utterance.lang='ne-NP'
  utterance.rate=.94
  utterance.voice=speech.getVoices().find(voice=>voice.lang.toLowerCase().startsWith('ne')&&
    (gender==='female'?/female|hemkala/i:/male|sagar/i).test(voice.name))||
    speech.getVoices().find(voice=>voice.lang.toLowerCase().startsWith('ne'))||null
  speech.speak(utterance)
}
