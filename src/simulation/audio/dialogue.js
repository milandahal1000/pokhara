const greetings=['hello','excuse','welcome','wave','later','sorry']
const chat=[['tea','ginger'],['bus','walk'],['market','mango'],['friends','corner']]
const lakeside=[['boat','island'],['lake','picture'],...chat]
const vendors={
  'Lakeside Momo Cart':['momo1','momo2'],
  'Lakeside Juice Cart':['juice1','juice2'],
  'Lakeside Tea Cart':['chiya1','chiya2']
}

export function dialogue(ctx,load,voice){
  let current,reply,previous,next=ctx.currentTime+.7
  let greeting=0,exchange=0,repeatAfter=0
  const clips=[...greetings,...lakeside.flat(),'rain','cover',...Object.values(vendors).flat()]
  for(const clip of clips)load('say-'+clip)

  function stop(){
    if(current){
      current.person.userData.speaking=false
      current.person.userData.mouth=0
      current.audio.source.stop()
      current=null
    }
    reply=null
    next=ctx.currentTime+1
  }
  // Follow the energy of the next 30 ms of speech, including pauses between words.
  function animate(){
    if(!current)return
    const {person,buffer,started}=current
    const data=buffer.getChannelData(0)
    const from=Math.floor((ctx.currentTime-started)*buffer.sampleRate)
    const until=Math.min(from+buffer.sampleRate*.03,data.length)
    let energy=0
    for(let i=from;i<until;i+=8)energy+=data[i]*data[i]
    person.userData.mouth=Math.min(1,6*Math.sqrt(energy*8/Math.max(1,until-from)))
  }
  function update(nearby,lake,rain){
    const now=ctx.currentTime
    if(current){
      const location=nearby.get(current.person)
      if(!location){stop();return}
      current.audio.pan.setTargetAtTime(location.pan,now,.08)
      current.audio.gain.setTargetAtTime(location.gain,now,.1)
      return
    }
    if(now<next)return
    let person,line
    if(reply){
      if(reply.person.userData.companion===previous&&nearby.has(reply.person)){
        person=reply.person
        line=reply.line
      }
      reply=null
    }
    if(!person){
      let best=0
      for(const [candidate,{gain}] of nearby){
        if(candidate.userData.crossing)continue
        if(now<repeatAfter&&(candidate===previous||candidate.userData.companion===previous))continue
        const score=gain*(candidate.userData.companion?1.35:1)
        if(score>best){person=candidate;best=score}
      }
      if(!person)return
      const calls=vendors[person.name],data=person.userData
      if(calls){
        line=calls[data.callIndex||0]
        data.callIndex=data.callIndex?0:1
      }else if(nearby.has(data.companion)){
        const topics=lake?lakeside:chat
        const pair=rain>.5&&exchange%3===0?['rain','cover']:topics[exchange%topics.length]
        exchange++
        line=pair[0]
        reply={person:data.companion,line:pair[1]}
      }else line=greetings[greeting++%greetings.length]
    }
    const {gain,pan}=nearby.get(person)
    const audio=voice('say-'+line,false,gain,pan)
    if(!audio){reply=null;next=now+1;return}
    previous=person
    repeatAfter=now+24
    current={person,audio,started:now,buffer:audio.source.buffer}
    person.userData.speaking=true
    audio.source.onended=()=>{
      if(current?.audio!==audio)return
      person.userData.speaking=false
      person.userData.mouth=0
      current=null
      next=ctx.currentTime+(reply ? .28 : 6+Math.random()*6)
    }
  }
  return {update,animate,stop}
}
