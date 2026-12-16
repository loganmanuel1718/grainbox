import './style.css'
import { World } from './engine'
import { Input } from './input'
import { M, type Material, type Category, materials, newMaterials, catalog } from './materials'
import { materialIcon } from './icons'
import { shell, tools, type Tool, playIcon, pauseIcon, fullIcon, exitIcon, closeIcon, removeIcon } from './layout'
import { Renderer } from './renderer'
import { scenes, loadScene } from './scenes'
import { History, snapshot, restore, saveWorld, listWorlds, deleteWorld, type SavedWorld } from './history'

const $ = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector)!
const $$ = (selector:string) => Array.from(document.querySelectorAll<HTMLButtonElement>(selector))
const button = (id:string) => $<HTMLButtonElement>('#'+id)
const app = $('#app')
app.innerHTML = shell()

const canvas = $<HTMLCanvasElement>('#world')
const world = new World(canvas.width,canvas.height)
const renderer = new Renderer(canvas)
const history = new History()
const dialog = $<HTMLDialogElement>('dialog')
const query = $<HTMLInputElement>('#query')
const size = $<HTMLInputElement>('#size')
let scene = scenes[0].id
let speed = 1, paused = false, dirty = true, count = 0
type Filter = Category | 'New'
let category: Filter = 'All'
let toastTimer = 0, tipTimer = 0
const markDirty = () => { dirty = true }
const input = new Input(world,canvas,$('#preview'),record,markDirty,pick)
loadScene(world,scene)

function toast(message:string) {
  clearTimeout(toastTimer)
  const el = $('#toast')
  el.textContent = message
  el.hidden = false
  toastTimer = window.setTimeout(() => el.hidden = true, 1850)
}
function updateHistory() {
  button('undo').disabled = !history.canUndo
  button('redo').disabled = !history.canRedo
}
function record() {
  history.record(snapshot(world,scene))
  updateHistory()
}
function updateScene() {
  $('#scene-name').textContent = scenes.find(s=>s.id === scene)!.name
  updateHistory()
  markDirty()
}
function undo(redo=false) {
  input.cancel()
  const state = history.move(redo,snapshot(world,scene))
  if (!state) return
  scene = state.scene
  restore(world,state)
  updateScene()
}
function openScene(id:string) {
  input.cancel(true)
  record()
  scene = id
  loadScene(world,id)
  updateScene()
  if (dialog.open) dialog.close()
}
button('undo').onclick = () => undo()
button('redo').onclick = () => undo(true)
button('restart').onclick = () => { openScene(scene); toast('Scene restarted') }
button('clear').onclick = () => { openScene('blank'); toast('Canvas cleared') }

function setPaused(value: boolean) {
  paused = value
  $('#toggle').innerHTML = paused ? playIcon : pauseIcon
  const label = paused ? 'Play' : 'Pause'
  $('#toggle').setAttribute('aria-label',label)
  $('#toggle').dataset.tip = label + ' (Space)'
  $('#dot').classList.toggle('paused', paused)
  $('#fps').textContent = paused ? 'Paused' : 'Live'
  markDirty()
}
button('toggle').onclick = () => setPaused(!paused)
button('step').onclick = () => { setPaused(true); world.step() }
function toggleSpeeds(open: boolean) {
  $('#speeds').hidden = !open
  $('#speed').setAttribute('aria-expanded',String(open))
}
function setSpeed(value: number) {
  speed = value
  $('#rate').textContent = speed + '×'
  for (const b of $$('[data-speed]')) b.setAttribute('aria-pressed', String(+b.dataset.speed! === speed))
  toggleSpeeds(false)
}
button('speed').onclick = () => toggleSpeeds(Boolean($('#speeds').hidden))
for (const b of $$('[data-speed]')) b.onclick = () => setSpeed(+b.dataset.speed!)
document.addEventListener('pointerdown', e => {
  if (!(e.target as Element).closest('#speed,#speeds')) toggleSpeeds(false)
  hideTip()
})
button('snapshot').onclick = () => {
  draw()
  const link = document.createElement('a')
  link.download = 'grainbox-' + scene + '.png'
  link.href = renderer.image(4)
  link.click()
}
function focusMode(value: boolean) {
  app.classList.toggle('focus-mode',value)
  const label = value ? 'Exit fullscreen' : 'Fullscreen'
  button('expand').setAttribute('aria-label',label)
  button('expand').dataset.tip = label + ' (G)'
  button('expand').innerHTML = value ? exitIcon : fullIcon
}
button('expand').onclick = async () => {
  if (document.fullscreenElement) { await document.exitFullscreen(); return }
  if (app.classList.contains('focus-mode')) { focusMode(false); return }
  focusMode(true)
  try { await app.requestFullscreen?.() } catch { /* The in-window view is available in embedded browsers. */ }
}
document.onfullscreenchange = () => focusMode(!!document.fullscreenElement)

function setTool(tool: Tool) {
  input.cancel()
  input.tool = tool
  for (const b of $$('[data-tool]')) b.setAttribute('aria-pressed',String(tool === b.dataset.tool))
  input.cursor()
}
for (const b of $$('[data-tool]')) b.onclick = () => setTool(b.dataset.tool as Tool)
function slider(input: HTMLInputElement) {
  input.style.setProperty('--value', (100*(+input.value-Number(input.min))/(Number(input.max)-Number(input.min)))+'%')
}
function resize(value:number) {
  size.value = String(value)
  input.size = +size.value
  slider(size)
  $('.brush-size output').textContent = size.value+' px'
  input.cursor()
}
size.oninput = () => resize(+size.value)
canvas.addEventListener('wheel',e=>{
  if (e.ctrlKey) return
  e.preventDefault()
  resize(input.size-Math.sign(e.deltaY))
},{passive:false})

function chooseMaterial(m: Material) {
  input.material = m
  if (input.tool === 'eraser' || input.tool === 'pick') setTool('brush')
  for (const tile of $$('.material')) tile.setAttribute('aria-pressed',String(+tile.dataset.m! === m))
}
function pick(m: M) {
  if (!m) { toast('Pick a particle on the canvas'); return }
  if (!$('#search-area').hidden) search(false)
  filter('All')
  chooseMaterial(m)
  $('[data-m="'+m+'"]').scrollIntoView({block:'nearest'})
  toast(M[m]+' selected')
}
function filter(next:Filter) {
  category = next
  for (const b of $$('[data-category]')) b.setAttribute('aria-pressed', String(b.dataset.category===category))
  const source = category === 'New' ? newMaterials : materials
  const results = source.filter(m => (category === 'All' || category === 'New' || catalog[m][0] === category) &&
    M[m].toLowerCase().includes(query.value.trim().toLowerCase()))
  $('#total').textContent = String(results.length)
  const palette = $('#palette')
  palette.innerHTML = results.map(m=>`<button class="material" data-m="${m}" aria-pressed="${input.material===m}" aria-description="${catalog[m][2]}">${materialIcon(m)}<span>${M[m]}</span></button>`).join('') || '<p class="empty">No matching materials</p>'
  palette.scrollTop = 0
  for (const tile of $$('.material')) {
    const m = +tile.dataset.m! as Material
    // WebKit can dispatch a plain MouseEvent for a touch-generated click.
    let touched = false
    tile.onpointerdown = e => { touched = e.pointerType === 'touch' }
    tile.onclick = e => {
      chooseMaterial(m)
      if (touched || e.detail === 0 || matchMedia('(hover: none)').matches) toast(catalog[m][2])
    }
  }
}
filter('All')
for (const b of $$('[data-category]')) b.onclick = () => {
  const next = b.dataset.category as Filter
  filter(next === 'New' && category === 'New' ? 'All' : next)
}
function search(open:boolean) {
  $('#search-area').hidden = !open
  button('search').hidden = open
  button('new-materials').hidden = open
  query.value = ''
  filter('All')
  if (open) query.focus()
}
button('search').onclick = () => search(true)
button('stop-search').onclick = () => search(false)
query.oninput = () => filter(category)
query.onkeydown = e => {
  if (e.key === 'Escape') search(false)
  if (e.key === 'Enter') {
    const first = $$('.material')[0]
    if (first) { first.click(); search(false); $('.material[aria-pressed=true]').scrollIntoView({block:'nearest'}) }
  }
}

function hideTip() {
  clearTimeout(tipTimer)
  $('#tip').hidden = true
}
function hover(e: PointerEvent) {
  if (e.pointerType !== 'mouse') return
  const target = (e.target as Element).closest<HTMLElement>('[data-tip],[data-m]')
  if (!target || target.contains(e.relatedTarget as Node)) return
  hideTip()
  tipTimer = window.setTimeout(()=>{
    if (!target.isConnected || !target.matches(':hover') || dialog.open) return
    const rect = target.getBoundingClientRect(), tip = $('#tip')
    if (target.dataset.m) {
      const m = +target.dataset.m as Material
      tip.innerHTML = '<strong>'+M[m]+'</strong>'+catalog[m][2]
    } else tip.textContent = target.dataset.tip || ''
    tip.hidden = false
    const top = rect.top - tip.offsetHeight - 8
    const left = rect.left + (rect.width-tip.offsetWidth)/2
    tip.style.top = (top < 8 ? rect.bottom+8 : top)+'px'
    tip.style.left = Math.max(8,Math.min(innerWidth-tip.offsetWidth-8,left))+'px'
  },420)
}
document.addEventListener('pointerover',hover)
document.addEventListener('pointerout',e=>{
  const target = (e.target as Element).closest('[data-tip],[data-m]')
  if (target && !target.contains(e.relatedTarget as Node)) hideTip()
})
$('#palette').onscroll = hideTip

function modal(title:string,content:string) {
  input.cancel(true)
  hideTip()
  toggleSpeeds(false)
  dialog.innerHTML = `<div class="modal-title"><h2 id="dialog-title">${title}</h2><button class="icon-btn" id="close" aria-label="Close">${closeIcon}</button></div>`+content
  button('close').onclick = () => dialog.close()
  if (!dialog.open) dialog.showModal()
}
dialog.onclick = e=>{
  if (e.target !== dialog) return
  const r = dialog.getBoundingClientRect()
  if (e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom) dialog.close()
}
const thumbnails = new Map<string,string>()
function thumbnail(id:string) {
  if (!thumbnails.has(id)) {
    const c = document.createElement('canvas')
    c.width = world.width
    c.height = world.height
    const sample = new World(c.width,c.height)
    loadScene(sample,id)
    new Renderer(c).draw(sample,id)
    thumbnails.set(id,c.toDataURL())
  }
  return thumbnails.get(id)!
}
button('scene').onclick = () => {
  modal('Choose a scene', '<div class="scenes">'+scenes.map(({id,name,description})=>`
    <button class="scene-preview" data-scene="${id}" aria-pressed="${id===scene}">
      <img alt="" src="${thumbnail(id)}"><strong>${name}</strong><span>${description}</span>
    </button>`).join('')+'</div>')
  for (const b of $$('[data-scene]')) b.onclick = () => openScene(b.dataset.scene!)
}
button('guide').onclick = () => {
  modal('How to play', `<div class="guide">
    <p>Choose a material and drag across the canvas. Hold still to keep pouring. Right-click to erase, or hold Shift to paint over existing particles.</p>
    <h3>Experiments</h3>
    <p>Water a seed to grow a garden. Mix salt and water for brine, then plant coral in it. Bake wet flour with fire, or send a spark through neon to light up an aurora.</p>
    <h3>Shortcuts</h3>
    ${[['Draw · Erase · Line','B · E · L'],['Box · Fill · Pick','R · F · I'],['Adjust size','[  ] or scroll'],['Pause / play','Space'],['Step one frame','.'],['Undo / redo','⌘ or Ctrl + Z / ⇧ Z'],['Find a material','/'],['Fullscreen','G']].map(([label,key])=>`<div class="row">${label}<kbd>${key}</kbd></div>`).join('')}
    <p>Clear opens a blank canvas. Undo restores the previous world. Use Save to keep a copy in this browser.</p>
  </div>`)
}

const formatCount = new Intl.NumberFormat('en-US')
function draw() {
  const next = renderer.draw(world,scene)
  if (next !== count || !$('#count').textContent) {
    count = next
    $('#count').textContent = formatCount.format(count) + (count === 1 ? ' particle' : ' particles')
  }
  dirty = false
}
let last = performance.now(), metric = last, elapsed = 0, frames = 0
function frame(now: number) {
  // A background tab may resume minutes later. Leave its world where it was
  // and measure only the new run of frames.
  const resumed = now-last > 500
  if (resumed) {
    frames = 0
    metric = now
    if (!paused) $('#fps').textContent = 'Live'
  }
  const delta = resumed ? 0 : Math.max(0, Math.min(100,now-last))
  last = now
  if (!paused && !dialog.open) {
    elapsed += delta*speed
    while (elapsed >= 1000/60) {
      input.emit()
      world.step()
      elapsed -= 1000/60
      dirty = true
    }
    frames++
    if (now - metric > 600) {
      $('#fps').textContent = Math.round(frames*1000/(now-metric))+' FPS'
      frames = 0
      metric = now
    }
  } else { frames = 0; metric = now }
  if (dirty) draw()
  requestAnimationFrame(frame)
}
draw()
requestAnimationFrame(frame)

function physics() {
  const { gravity, wind, edges, reactions } = world
  return { gravity, wind, edges, reactions }
}
function preferences() {
  return { background:renderer.background, motion:renderer.motion, glow:renderer.glow,
    stats:!$('.metrics').hidden, overwrite:input.overwrite }
}
function setPreferences(next: ReturnType<typeof preferences>) {
  renderer.background = next.background
  renderer.motion = next.motion
  renderer.glow = next.glow
  $('.metrics').hidden = !next.stats
  input.overwrite = next.overwrite
  markDirty()
}
const defaults = preferences()
try {
  const saved = JSON.parse(localStorage.getItem('grainbox.preferences.v1') || '{}')
  setPreferences({...defaults,...saved})
} catch { /* Private mode may disable local storage. */ }

function settings() {
  const toggles = {reactions:'Material reactions', overwrite:'Paint over existing particles',
    background:'Scene background', motion:'Ambient animation', glow:'Light bloom', stats:'Performance display'}
  const options = {...preferences(),reactions:world.reactions}
  const row = (key: keyof typeof toggles) => `<label class="row">${toggles[key]}<input type="checkbox" role="switch" id="${key}" ${options[key]?'checked':''}></label>`
  modal('Settings',`
    <div class="setting-list">
    <h3>Simulation</h3>
    <label class="row">Gravity<select id="gravity">${[0,.5,1,2].map(n=>`<option value="${n}" ${n===world.gravity?'selected':''}>${n}×</option>`).join('')}</select></label>
    <label class="row">Edges<select id="edges">${[['solid','Solid walls'],['wrap','Wrap sides'],['open','Open bottom']].map(([v,title]) => `<option value="${v}" ${v===world.edges?'selected':''}>${title}</option>`).join('')}</select></label>
    <label class="row">Wind<span class="wind-control"><input type="range" min="-1" max="1" step=".1" value="${world.wind}" id="wind"><output id="wind-label" for="wind"></output></span></label>
    ${row('reactions')}${row('overwrite')}
    <h3>Display</h3>
    ${row('background')}${row('motion')}${row('glow')}${row('stats')}
    </div>
    <div class="dialog-actions"><button id="defaults" class="secondary action">Reset defaults</button><button id="done" class="primary action">Done</button></div>`)
  const wind = $<HTMLInputElement>('#wind')
  const displayWind = () => {
    slider(wind)
    $('#wind-label').textContent = !world.wind ? 'Off' : (world.wind>0?'→ ':'← ')+Math.round(Math.abs(world.wind)*100)+'%'
  }
  displayWind()
  const remember = () => {
    try { localStorage.setItem('grainbox.preferences.v1',JSON.stringify(preferences())) } catch { /* Settings still work in memory. */ }
  }
  $('.setting-list').oninput = () => {
    const checked = (key:string) => $<HTMLInputElement>('#'+key).checked
    setPreferences({background:checked('background'),motion:checked('motion'),glow:checked('glow'),stats:checked('stats'),overwrite:checked('overwrite')})
    world.gravity = Number($<HTMLSelectElement>('#gravity').value)
    world.wind = +wind.value
    world.edges = $<HTMLSelectElement>('#edges').value as World['edges']
    world.reactions = checked('reactions')
    displayWind()
    remember()
  }
  button('done').onclick = () => dialog.close()
  button('defaults').onclick = () => {
    setPreferences(defaults)
    Object.assign(world,{gravity:1,wind:0,edges:'solid',reactions:true})
    remember()
    settings()
  }
}
button('settings').onclick = settings

button('save').onclick = () => {
  draw()
  const preview = renderer.image()
  modal('Save world', `<form id="save-form">
    <img class="save-image" alt="Current world" src="${preview}">
    <label for="name">World name</label>
    <input id="name" type="text" maxlength="48" required autocomplete="off" placeholder="Name your world">
    <p id="save-info">Saved on this device in your current browser.</p>
    <div class="dialog-actions"><button class="action secondary" type="button" id="cancel">Cancel</button><button class="action primary" id="confirm-save">Save world</button></div>
  </form>`)
  const name = $<HTMLInputElement>('#name')
  name.value = $('#scene-name').textContent || 'My world'
  name.select()
  name.oninput = () => button('confirm-save').disabled = !name.value.trim()
  button('cancel').onclick = () => dialog.close()
  $('#save-form').onsubmit = async e => {
    e.preventDefault()
    if (!name.value.trim()) return
    const confirm = button('confirm-save')
    confirm.disabled = true
    try {
      await saveWorld({name:name.value.trim(),saved:Date.now(),preview,state:snapshot(world,scene),physics:physics(),speed})
      if (confirm.isConnected) dialog.close()
      toast('World saved')
    } catch {
      if (confirm.isConnected) $('#save-info').textContent = 'Couldn’t save. Check available space and browser storage permissions.'
      confirm.disabled = false
    }
  }
}
function applySave(save: SavedWorld) {
  record()
  restore(world,save.state)
  scene = save.state.scene
  Object.assign(world,save.physics)
  setSpeed(save.speed)
  updateScene()
  dialog.close()
  toast('Loaded '+save.name)
}
async function library() {
  modal('Load world','<div class="saves"><p>Loading…</p></div>')
  const list = $('.saves')
  try {
    const saves = await listWorlds()
    if (!list.isConnected) return
    list.replaceChildren()
    if (!saves.length) {
      list.innerHTML = '<p class="empty">No saved worlds yet.<br>Choose Save to keep a world in this browser.</p>'
    }
    for (const save of saves.reverse()) {
      const row = document.createElement('div')
      row.className = 'save-row'
      row.innerHTML = `<button class="load-save"><img alt=""><span><strong></strong><small></small></span></button><button class="icon-btn remove" aria-label="Delete save">${removeIcon}</button>`
      row.querySelector('img')!.src = save.preview
      row.querySelector('strong')!.textContent = save.name
      row.querySelector('small')!.textContent = new Date(save.saved).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'})
      row.querySelector<HTMLButtonElement>('.load-save')!.onclick = () => applySave(save)
      const remove = row.querySelector<HTMLButtonElement>('.remove')!
      remove.setAttribute('aria-label','Delete '+save.name)
      remove.onclick = () => {
        modal('Delete saved world?',`<p id="delete-question"></p><div class="dialog-actions"><button id="cancel" class="secondary action">Cancel</button><button id="delete" class="action delete">Delete</button></div>`)
        $('#delete-question').textContent = '“'+save.name+'” will be removed from this browser. This cannot be undone.'
        button('cancel').onclick = library
        button('delete').onclick = async () => {
          try {
            await deleteWorld(save.saved)
            await library()
          } catch {
            $('#delete-question').textContent = 'Couldn’t remove this save. Check browser storage permissions.'
          }
        }
      }
      list.appendChild(row)
    }
  } catch {
    list.innerHTML = '<p>Browser storage is unavailable. Check storage permissions to load saved worlds.</p>'
  }
}
button('load').onclick = library

let keyboardNavigation = false
document.addEventListener('pointerdown',()=>{ keyboardNavigation = false })
document.addEventListener('keydown',e=>{
  if (e.key === 'Tab') keyboardNavigation = true
  if (dialog.open || e.target === query) return
  if (e.key === 'Escape') {
    if (!$('#speeds').hidden) toggleSpeeds(false)
    else if (!$('#search-area').hidden) search(false)
    else if (app.classList.contains('focus-mode') && !document.fullscreenElement) focusMode(false)
    else input.cancel(true)
    return
  }
  const key = e.key.toLowerCase()
  if (e.metaKey || e.ctrlKey) {
    if (key==='z' || key==='y') { e.preventDefault(); undo(e.shiftKey || key === 'y') }
    if (key==='s') { e.preventDefault(); button('save').click() }
    return
  }
  if (e.altKey) return
  if (key===' ' && e.target instanceof HTMLButtonElement && keyboardNavigation) return
  const tool = tools.find(t=>t[2].toLowerCase()===key)
  if (tool) setTool(tool[0])
  else if (key===' ') { if (!e.repeat) setPaused(!paused) }
  else if (key==='.') button('step').click()
  else if (key==='[' || key===']') resize(input.size+(key===']'?1:-1))
  else if (key==='g') button('expand').click()
  else if (key==='/') search(true)
  else if (key==='?') button('guide').click()
  else return
  e.preventDefault()
})
