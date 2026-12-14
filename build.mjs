import {readFileSync,writeFileSync,readdirSync} from 'node:fs'

const read=path=>readFileSync(path,'utf8')
const js=read(0)
if(!js)throw new Error("Pipe the bundled JavaScript into this script")
const images={}
for(const filename of readdirSync('assets')){
  if(!/\.(png|jpg|webp)$/.test(filename))continue
  const [name,ext]=filename.split('.')
  images[name]='data:image/'+(ext==='jpg'?'jpeg':ext)+';base64,'+readFileSync('assets/'+filename).toString('base64')
}
const sounds={}
for(const filename of readdirSync('assets/audio')){
  if(!filename.endsWith('.mp3'))continue
  sounds[filename.slice(0,-4)]='data:audio/mpeg;base64,'+readFileSync('assets/audio/'+filename).toString('base64')
}
const html=read('index.html')
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+read('style.css')+'</style>')
  .replace(/<script type="module">[\s\S]*?<\/script>/,()=>`<!-- ${read('vendor/THREE-LICENSE.txt')} -->
<script type="application/json" id="heightsData">${read('data/heights.json')}</script>
<script type="application/json" id="townData">${read('data/city.json').replaceAll('<','\\u003c')}</script>
<script type="application/json" id="textureData">${JSON.stringify(images)}</script>
<script type="application/json" id="soundData">${JSON.stringify(sounds)}</script>
<script>
function embedded(id) {
  const node=document.getElementById(id)
  const data=JSON.parse(node.textContent)
  node.remove()
  return data
}
window.heights=embedded("heightsData");
window.town=embedded("townData");
window.images=embedded("textureData");
window.sounds=embedded("soundData");
${js.replaceAll('</script','<\\/script')}
</script>`)
writeFileSync('Pokhara.html',html)
