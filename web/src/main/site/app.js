import { Camera, gestures, forecastText } from './board.js'
import { SaveStore, modes } from './storage.js'
import { effect, unlock } from './audio.js'

const $=id=>document.getElementById(id)
const dialog=$('dialog')
const label=mode=>mode==='classic'?'Classic':'Expedition'
const modeOf=state=>state.classic?'classic':'expedition'
const revision=document.querySelector('meta[name=revision]').content
const repo='https://github.com/speccy88/pixel-dungeon-tactics'
const source=repo+'/tree/'+revision
const icon=i=>'<i class="icon i'+i+'" aria-hidden="true"></i>'
const btn=(id,name,style='frame')=>'<button data-act="'+id+'" class="'+style+'">'+name+'</button>'
const line=(key,value)=>'<div class="line"><span>'+key+'</span><span>'+value+'</span></div>'
const time=ms=>Math.floor(ms/60000)+'m '+String(Math.floor(ms/1000)%60).padStart(2,'0')+'s'
const short=(state)=>catalog.heroes[state.hero]+' · Floor '+state.depth+' · '+state.hp+'/'+state.max+' HP'
const locs=['Moonwell Gate','Silt Archive','The Kilns','Hollow Court','The Sunken Throne']
const surface=$('touch')
let api, camera, store, catalog, cancelGesture=()=>{}, current, view, raw, slotKey, running=false
let paused=false, preview=null, looking=false, traveling=0, pendingSeed=0, elapsed=0, since=0
let cancelDialog, handlers={}, reportTimer, offline='Preparing offline files…'
let sound=false, motion=true, leaving=false, saveWarning=false, conflict=false, interrupted=false
let registration
function call(op,a=0,b=0,data='') { return api(op,a,b,data) }
function read(op,a,b) { return JSON.parse(call(op,a,b)) }
function on(id,fn) { $(id).addEventListener('click',fn) }
function msg(text,warn=false) {
  $('message').textContent=text
  $('message').classList.toggle('warning',warn)
  if(camera && running && camera.height!==surface.clientHeight)camera.resize()
}
function report(text) {
  clearTimeout(reportTimer)
  $('report').textContent=text
  $('report').hidden=false
  reportTimer=setTimeout(()=>$('report').hidden=true,4200)
}
function audible(type) { if(sound) effect(type) }
function clock() { return elapsed+(since?Math.max(0,performance.now()-since):0) }
function suspend() { elapsed=clock(); since=0 }
function resume() {
  if (!since && running && !document.hidden && current.state<=1 && !paused) since=performance.now()
}
function interrupt() {
  const wasMoving=!!traveling
  clearTimeout(traveling); traveling=0
  return wasMoving
}
function persist() {
  if (!running || !raw || conflict) return
  const mode=modeOf(current)
  const disk=store.get(mode)
  if (disk!==slotKey) {
    conflict=true
    report('Another tab changed this run. Export this copy in the menu before leaving.')
    return
  }
  try { slotKey=store.commit(mode,raw,clock()) }
  catch(error) { report(error.message); return }
  if (store.failed && !saveWarning) {
    saveWarning=true
    report('Storage unavailable. Export your run before closing this tab.')
  }
}
function sleepGame() {
  cancelGesture(); interrupt(); suspend(); persist()
}
window.addEventListener('pagehide',e=>{
  leaving=true; sleepGame()
  // Keep the live GL context in a back/forward-cache entry.
  if (e.persisted) e.stopImmediatePropagation()
},true)
window.addEventListener('pageshow',()=>{leaving=false;resume()})
document.addEventListener('visibilitychange',e=>{
  if(document.hidden) {
    if(leaving) e.stopImmediatePropagation()
    else sleepGame()
  } else resume()
},true)
window.addEventListener('blur',()=>{ cancelGesture();interrupt() })
window.addEventListener('storage',e=>{
  if (store && !interrupted && !running && !dialog.open && e.key?.startsWith('io.github.speccy88.tactics.')) title()
})
function resize() {
  cancelGesture()
  const vv=window.visualViewport
  if (!vv || vv.scale===1) {
    const h=(vv?.height || innerHeight)+'px'
    $('app').style.height=h
    document.documentElement.style.setProperty('--visible',h)
  }
  if(camera && !$('game').hidden) {
    camera.resize()
    if(running && $('recenter').hidden) center()
  }
}
window.addEventListener('resize',resize)
window.visualViewport?.addEventListener('resize',resize)
new ResizeObserver(()=>{ if(camera && !$('game').hidden) camera.resize() }).observe($('stage'))
resize()

// Native modal focus trapping plus a visible exit, including in standalone mode.
function dismiss() {
  if(dialog.open) dialog.close()
  handlers={}; cancelDialog=null
  paused=false; resume()
}
function show(screen,title,content,actions={},commands='',close='Close',back=dismiss) {
  interrupt();cancelGesture()
  if(running && ['pause','settings','help','credits','saves','import'].includes(screen)) {
    suspend(); paused=true
  }
  dialog.dataset.screen=screen
  $('dialog-title').textContent=title
  $('content').innerHTML=content
  $('commands').innerHTML=commands
  $('close').textContent=close
  handlers=actions; cancelDialog=back
  if(!dialog.open) dialog.showModal()
  $('content').scrollTop=0
  $('dialog-title').focus({preventScroll:true})
}
on('close',()=>cancelDialog?.())
dialog.addEventListener('cancel',e=>{e.preventDefault();cancelDialog?.()})
dialog.addEventListener('click',e=>{
  const control=e.target.closest('button[data-act]')
  if (control && !control.disabled) handlers[control.dataset.act]?.()
})
function title() {
  dismiss(); interrupt(); cancelGesture()
  running=false; current=view=raw=null; since=0
  call('home')
  $('home').hidden=false; $('game').hidden=true; $('start-buttons').hidden=false
  $('startup').hidden=true
  const preferred=store.get('recent')
  const saved=modes.map(mode=>store.read(mode)).filter(s=>s && s.state.state<=1)
  const primary=saved.find(s=>s.mode===preferred) || saved[0]
  $('start-buttons').classList.toggle('saved',!!primary)
  $('continue').hidden=!primary
  $('expedition').className=primary?'frame':'gold'
  $('expedition').innerHTML=(primary?'':icon(9))+'Expedition'
  if (primary) {
    $('continue').innerHTML='Continue<small>'+label(primary.mode)+' · '+catalog.heroes[primary.state.hero]+' · Floor '+primary.state.depth+'</small>'
    $('continue').onclick=()=>load(primary)
  }
}
function goHome() {
  suspend();persist();title()
}
function selectMode(mode) {
  const saved=store.read(mode)
  if (saved && saved.state.state<=1) {
    show('slot',label(mode),'<p class="center">'+short(saved.state)+'</p><p class="center">Turn '+saved.state.turn+' · Seed '+saved.state.seed+'</p>',
      {resume:()=>load(saved),new:()=>selectHero(mode,true)},btn('resume','Continue','gold')+btn('new','New run'),'Cancel')
  } else selectHero(mode,false)
}
function selectHero(mode,replace,hero=0) {
  dismiss();running=false
  $('home').hidden=true; $('game').hidden=false
  const seed=pendingSeed || Math.floor(Math.random()*999999999)+1
  const rows=catalog.heroes.map((h,i)=>'<button data-act="hero'+i+'" class="frame choose hero-choice" aria-pressed="'+(i===hero)+'">'+
    '<img class="portrait" alt="" src="./art/hero'+i+'.webp"><span>'+h+'<small>'+catalog.skills[i]+' • '+['Push a foe','Pierce a line','Ignite an area'][i]+'</small></span></button>').join('')
  function pick(n) {
    hero=n
    call('new',seed,n,mode)
    current=read('save'); view=read('view')
    camera.zoom=1; camera.resize(); camera.center(current.p)
    hud('Tap a tile to move.')
    document.querySelectorAll('.hero-choice').forEach((el,i)=>el.setAttribute('aria-pressed',String(n===i)))
  }
  function begin() {
    if(!replace) return start(0)
    show('replace','Replace this run?','<p>Starting a new '+label(mode)+' will replace its current save. The other mode is unaffected.</p>',
      {yes:()=>start(0)},btn('yes','Replace and begin','gold'),'Cancel',()=>selectHero(mode,true,hero))
  }
  show('select','Choose a hero',rows,{hero0:()=>pick(0),hero1:()=>pick(1),hero2:()=>pick(2),begin},btn('begin','Begin','gold'),'Cancel',title)
  pick(hero)
}
function load(saved) {
  call('load',0,0,saved.data)
  start(saved.ms,true)
  if(saved.recovered) report('Recovered the previous valid turn from the backup.')
}
function start(ms,restored=false) {
  dismiss(); clearTarget(); conflict=false
  $('effects').replaceChildren(); $('home').hidden=true; $('game').hidden=false
  $('recenter').hidden=true
  raw=call('save'); current=JSON.parse(raw); view=read('view')
  slotKey=store.get(modeOf(current)); running=true
  elapsed=ms; since=0; resume()
  camera.zoom=1;camera.resize();center()
  hud(restored?'Run restored.':current.hero===0?'Try Ram on the lime drop.':'Tap a foe to attack.')
  persist()
  if (current.state===1) upgrade()
  if (current.state>=2) summary()
}
function hud(message=view.log) {
  const r=current
  const portrait='./art/hero'+r.hero+'.webp'
  if($('hero').firstChild.getAttribute('src')!==portrait) $('hero').firstChild.src=portrait
  $('hp').textContent=r.hp+' / '+r.max
  $('life').setAttribute('aria-valuenow',r.hp)
  $('life').setAttribute('aria-valuemax',r.max)
  $('bar').style.width=(100*r.hp/r.max)+'%'
  $('life').classList.toggle('critical',r.hp<=r.max*.3)
  $('focus').setAttribute('aria-label',r.focus+' of 3 focus')
  ;[...$('focus').children].forEach((i,n)=>i.classList.toggle('dim',n>=r.focus))
  $('floor').textContent=r.depth+' / '+view.limit
  $('skillname').textContent=catalog.skills[r.hero]
  $('ability-icon').className='icon i'+[0,4,5][r.hero]
  $('skill').classList.toggle('charging',!!r.cooldown)
  $('cooldown').textContent=r.cooldown || ''
  const danger=view.warning
  markers()
  $('conditions').innerHTML=(r.guard?'<span>'+icon(13)+r.guard+'</span>':'')+(r.classic?'<span>Food '+r.food+'</span>':'')+
    (danger?'<span class="threat">Move! '+danger+' incoming</span>':'')
  $('descend').hidden=!!r.state || r.tiles[r.p]!=='>' || !(r.classic || r.runes===2)
  $('actions').hidden=!!r.state
  $('decision').hidden=!r.state
  if(r.state) {
    $('review').textContent=r.state===1?'Choose upgrade':'Run summary'
    msg(['','Floor cleared','Victory','Defeat'][r.state]+' · Turn '+r.turn)
    return
  }
  let goal='Find the golden stairs.'
  if(r.depth===view.limit)goal='Defeat the Drowned King.'
  else if(!r.classic && r.runes<2)goal=r.runes?'One more seal · Tap floor for map':'Find two seals · Tap floor for map'
  msg(danger?'Leave the red tiles.':message || goal,!!danger)
}
function float(pos,value,style='') {
  if(!motion) return
  const [x,y]=camera.point(pos)
  const el=document.createElement('b')
  el.className='float '+style; el.textContent=value; el.style.left=x+'px';el.style.top=y+'px'
  $('effects').append(el)
  setTimeout(()=>el.remove(),780)
}
function perform(op,a,b) {
  if(!running || call(op,a,b)!=='ok') return false
  const old=current
  clearTarget()
  raw=call('save');current=JSON.parse(raw);view=read('view')
  if (current.state>=2) suspend()
  persist()
  if (op==='walk' || current.depth!==old.depth || $('recenter').hidden===false) center()
  hud()
  // A descent or talent choice changes the scene without advancing the turn.
  $('effects').replaceChildren()
  if(current.turn>old.turn) {
    if(view.previous) {
      audible(op==='commit'?'cast':'hit')
      for (const h of view.previous.hits) float(h.pos,'−'+h.damage)
    } else audible('step')
    if (view.wounded) float(current.p,'−'+view.wounded,'hurt')
    if (current.hp>old.hp) float(current.p,'+'+(current.hp-old.hp))
  }
  if(current.state===1) upgrade()
  if(current.state>=2) summary()
  return true
}
function center(){
  $('recenter').hidden=true
  const king=current.enemies.find(e=>e.type===7 && inSight(e.p))
  camera.center(current.p,king?.p)
}
function markers(){
  // The map can be narrower than the hero's line of sight. Give the nearest
  // clipped foe (or the one aiming an attack) a touchable direction marker.
  const finder=$('find')
  const marks=$('forecast')
  finder.hidden=true
  marks.replaceChildren()
  if(!running || !current || current.state!==0)return
  const width=surface.clientWidth,height=surface.clientHeight
  if(width===0 || height===0)return
  for(const h of preview?.hits || []) {
    const [x,y]=camera.point(h.pos)
    const mark=document.createElement('b')
    mark.style.left=x+'px';mark.style.top=(y-camera.tile/camera.scale*.47)+'px'
    mark.textContent='−'+h.damage
    if(h.damage>=foe(h.pos)?.hp)mark.classList.add('lethal')
    marks.append(mark)
  }
  if(!$('recenter').hidden)return
  let chosen=null
  const size=camera.tile/camera.scale
  for(const e of current.enemies) {
    if(!inSight(e.p))continue
    const [x,y]=camera.point(e.p)
    if(x>=size*.32 && x<=width-size*.32 && y>=size*.45 && y<=height-size*.32)continue
    const score=(e.aim>=0?30:0)+(e.type===7?12:0)-dist(e.p)
    if(!chosen || score>chosen.score)chosen={e,score,x,y}
  }
  if(!chosen)return
  const {x,y,e}=chosen
  const dx=x-width/2,dy=y-height/2
  const bounded=(v,d)=>Math.max(27,Math.min(d-27,v))
  const pic=e.type+20
  finder.dataset.cell=e.p
  // Slide along the edge so the marker cannot cover another foe's hit area.
  const horizontal=y<.45*size || y>height-.32*size
  const occupied=[current.p,...current.enemies.filter(m=>m!==e && inSight(m.p)).map(m=>m.p)]
  const at=occupied.map(pos=>camera.point(pos))
  let mx=bounded(x,width),my=bounded(y,height)
  for(const d of [0,-1,1,-2,2,-3,3]){
    const bx=bounded(mx+(horizontal?d*54:0),width)
    const by=bounded(my+(horizontal?0:d*54),height)
    const clear=at.every(([ax,ay])=>Math.max(Math.abs(ax-bx),Math.abs(ay-by))>32+size*.5)
    if(clear && !(bx>width-77 && by>height-77)){mx=bx;my=by;break}
  }
  finder.style.left='clamp(calc(var(--l) + 27px), '+mx+'px, calc(100% - var(--r) - 27px))'
  finder.style.top=my+'px'
  // One em is one tile. Appending atlas rows must not shift the monster crop.
  finder.firstChild.style.backgroundPosition=-(pic%8)+'em '+(-Math.floor(pic/8))+'em'
  finder.lastChild.style.transform='rotate('+Math.atan2(dx,-dy)+'rad)'
  finder.setAttribute('aria-label','Show '+catalog.monsters[e.type]+', '+dist(e.p)+' tiles away')
  finder.onclick=()=>{
    $('recenter').hidden=false
    camera.center(e.p,current.p)
    if(!preview && !looking) msg(catalog.monsters[e.type]+' · '+dist(e.p)+' tiles away')
  }
  finder.hidden=false
}
function clearTarget(){
  looking=false; preview=null; call('cancel')
  $('forecast').replaceChildren()
  $('confirm').hidden=false
  $('actions').hidden=false; $('targeting').hidden=true
}
function cancel(){
  interrupt(); cancelGesture(); clearTarget(); hud('Tap a tile to move.')
}
function inSight(pos) { return view.visible[pos]==='1' }
function foe(pos) { return inSight(pos) && current.enemies.find(e=>e.p===pos) }
function dist(pos,from=current.p) {
  const w=catalog.width
  return Math.max(Math.abs(pos%w-from%w),Math.abs(Math.floor(pos/w)-Math.floor(from/w)))
}
function aim(mode,target=-1) {
  interrupt()
  if (!running || current.state!==0) return
  const plan=read('preview',mode,target)
  preview=plan;looking=false
  const name=catalog.skills[mode===2?3:current.hero]
  const initial=target<0, ready=!current.cooldown && current.focus>=plan.cost
  $('actions').hidden=true; $('targeting').hidden=false
  $('confirm').disabled=!plan.valid
  $('confirm').textContent='Use '+name
  msg(name+' · Range '+plan.range+' · '+(mode===2?'1 pot':plan.cost+' focus')+' · '+plan.cooldown+' turn CD')
  let instruction=['Push an adjacent foe toward spikes or a wall.','Aim through foes to pierce and pin them.','Target a cluster to burn nearby foes.','Throw a fire pot at a cluster.'][mode===2?3:current.hero]
  if(!initial || (mode===1 && !ready)) instruction=plan.problem
  if(plan.valid) instruction=forecastText(plan,foe)
  $('prediction').textContent=instruction
  camera.resize()
}
function commit() {
  if(!preview?.valid || dialog.open) return
  perform('commit',preview.mode,preview.target)
}
function walk(to) {
  if(dist(to)===1 && (current.tiles[to]==='^' || view.warnings.includes(to))) {
    show('hazard','Step into danger?',current.tiles[to]==='^'?'<p>These spikes deal 7 damage.</p>':'<p>A foe will strike this tile next turn.</p>',
      {yes:()=>{dismiss();perform('walk',to,1)}},btn('yes','Step here','gold'),'Cancel')
    return
  }
  const path=read('path',to)
  if (!path.length) { msg(current.tiles[to]==='^'?'Travel avoids spikes.':'Choose a clear, explored tile.');return }
  function step() {
    traveling=0
    if(!running || dialog.open || document.hidden || current.state || !path.length) return
    const next=path.shift()
    if(!perform('walk',next) || view.stop || !path.length) return
    traveling=setTimeout(step,motion?155:94)
  }
  step()
}
function tap(c) {
  if(!running || dialog.open) return
  if(current.state) return current.state===1?upgrade():summary()
  // Even a tap in fog replaces the previous aim. Never retain a commit
  // button for a target the player just attempted to change.
  if(preview) return aim(preview.mode,c)
  if(c<0 || current.seen[c]!=='1') {msg('Outside your explored map.');return}
  if(looking) return inspect(c)
  if(foe(c)) {
    if(!perform('attack',c)) msg(dist(c)>view.reach?'Out of reach. Move closer.':'Another foe blocks the shot.')
    return
  }
  if(c===current.p) {
    if(!$('descend').hidden) descend()
    else inspect(c)
    return
  }
  walk(c)
}
function descend(){
  interrupt()
  if(current.state===1) upgrade()
  else if(current.state) summary()
  else perform('descend')
}

function inspect(c) {
  if(!running || current.state || dialog.open) return
  if(c<0 || current.seen[c]!=='1') { msg('Unexplored.'); return }
  clearTarget()
  if(c===current.p) return profile()
  call('inspect',c)
  const e=foe(c), t=current.tiles[c]
  const terrain={
    '#':['Citadel wall','Solid stone blocks movement and sight.'],
    t:['Brazier','A wall torch. Its stone blocks attacks.'],
    f:['Waterfall','A cascade on a solid wall.'],
    v:['Royal standard','The banner hangs from a solid wall.'],
    '.':['Flagstone','Clear ground. Tap to travel.'],
    '~':['Shallows','Water puts out burning foes. Direct damage still applies.'],
    O:['Pillar','Use the pillar to block sight and incoming fire.'],
    '^':['Spike trap','Triggers once for 7 damage. Push a foe here or lure it onto the spikes.'],
    C:['Supply chest','Step here to collect the supplies inside.'],
    c:['Empty chest','You already collected these supplies.'],
    '*':['Tide seal','Step here to light the seal, refill focus and gain 3 guard. Light two to open the stairs.'],
    o:['Lit seal','This seal is already active.'],
    '>':['Golden stairs',current.classic || current.runes===2?'Stand here to descend.':'Light both seals to unlock these stairs.'],
    '+':['Spring','Step here while hurt to recover up to 12 health once.'],
    '-':['Dry spring','The healing water is spent.']
  }
  let [title,desc]=terrain[t]
  if(e) { title=catalog.monsters[e.type];desc=catalog.tips[e.type] }
  const status=e?line('Health',e.hp+' / '+e.max)+line('Damage',e.damage)+
    (e.aim>=0?line('Attack','Next turn'):'')+(e.burn?line('Burning',e.burn):'')+
    (e.pin?line('Pinned',e.pin):''):''
  show('inspect',title,'<p>'+desc+'</p>'+status+line('Distance',dist(c))+
    (view.warnings.includes(c)?'<p class="danger">Marked for an attack.</p>':''),
    {},'','Close',()=>{dismiss();cancel()})
}
function skills() {
  let list=''
  catalog.talents.forEach((t,i)=>{
    if(current.talents & (1<<i)) list+='<h3>'+t+'</h3><p>'+catalog.effects[i]+'</p>'
  })
  return list
}
function profile(){
  const r=current
  const description=[
    'Ram a foe up to '+(r.talents&1?'three':'two')+' tiles. Spikes add 7 damage. A collision adds 4 and staggers. Gain 2 guard.',
    'Skewer pierces a line of foes and pins them. Pinned foes can still strike in reach.',
    'Flare hits a 3 × 3 area and burns dry enemies for extra damage. You are immune.'
  ][r.hero]
  show('profile',catalog.heroes[r.hero],'<div class="hero-line"><img src="./art/hero'+r.hero+'.webp" alt=""><p>'+description+'</p></div>'+
    line('Basic reach',view.reach+' tiles')+line('Weapon bonus','+'+r.weapon)+line('Guard',r.guard)+
    line('Focus',r.focus+' / 3')+line('Cooldown',r.cooldown+' turns')+skills())
}
function pack(){
  interrupt()
  if(current.state) return descend()
  const r=current
  const item=(id,n,name,quantity,desc,enabled)=>'<button class="frame choose" data-act="'+id+'" '+(enabled?'':'disabled')+'>'+icon(n)+
    '<span>'+name+' × '+quantity+'<small>'+desc+'</small></span></button>'
  function use(op) {dismiss(); perform(op)}
  show('pack','Pack',
    item('heal',12,'Tonic',r.potions,'Restore 15 health · 1 turn',r.potions && r.hp<r.max)+
    item('bomb',5,'Fire pot',r.bombs,'Aim a blast · 8 damage + burn',r.bombs)+
    (r.classic?item('eat',14,'Ration',r.rations,'Refill food and heal 4 · 1 turn',r.rations && r.food<95):'')+
    line('Health',r.hp+' / '+r.max)+line('Weapon bonus','+'+r.weapon),
    {heal:()=>use('heal'),eat:()=>use('eat'),bomb:()=>{dismiss();aim(2)}})
}
function mapPanel() {
  const r=current,w=catalog.width
  const goal=r.depth===view.limit?'End the reign of the Drowned King.':r.classic?'Survive the descent. Find the stairs before your food runs out.':
    r.runes===2?'Both seals are lit. Find the golden stairs.':'Light the two blue seals in the west and east halls. '+r.runes+' / 2 lit.'
  show('map',r.classic?'Classic · Floor '+r.depth:locs[r.depth-1],
    '<p class="center">'+goal+'</p><canvas id="minimap" width="'+w*5+'" height="'+w*5+'" aria-label="Explored floor"></canvas>'+
    '<small class="center">White hero · Blue seals · Gold stairs · Red foes</small>'+line('Turn '+r.turn,'Seed '+r.seed))
  const context=$('minimap').getContext('2d')
  const colors={'#':'#30415d',t:'#475172',v:'#475172',f:'#475172',O:'#30415d','~':'#2587ac','^':'#d67b52','>':'#ffcb36','*':'#18edff',o:'#227480','+':'#70f397',C:'#dc9955'}
  const dot=(c,color,size)=>{context.fillStyle=color;context.fillRect(c%w*5+(5-size)/2,Math.floor(c/w)*5+(5-size)/2,size,size)}
  for(let i=0;i<r.tiles.length;i++) if (r.seen[i]==='1') dot(i,colors[r.tiles[i]] || '#7385a9',5)
  for (const e of r.enemies) if(inSight(e.p)) dot(e.p,'#ff362c',5)
  dot(r.p,'#10142c',11);dot(r.p,'#ffffff',7)
}
function upgrade() {
  const actions={}
  let html=''
  for(let n=0;n<3;n++) {
    const id=(current.depth-1)*3+n
    actions['pick'+id]=()=>{dismiss();perform('choose',id)}
    html+=btn('pick'+id,icon([13,10,11][n])+'<span>'+catalog.talents[id]+'<small>'+catalog.effects[id]+'</small></span>','choose frame')
  }
  show('upgrade','Choose an upgrade',html,actions,'','Close')
}
function summary() {
  const r=current, win=r.state===2
  show('summary',win?'Victory':'Defeat',
    '<p class="center">'+(win?'The crown sinks. Water returns to the city above.':'The citadel claims another hero.')+'</p>'+
    line(label(modeOf(r)),catalog.heroes[r.hero])+line('Floor',r.depth+' / '+view.limit)+
    line('Time in play',time(elapsed))+line('Turns',r.turn)+line('Foes defeated',r.kills)+
    line('Skills used',r.skills)+line('Chests opened',r.treasures)+line('Seed',r.seed)+
    (r.talents?'<p>'+catalog.talents.filter((_,i)=>r.talents & (1<<i)).join(' · ')+'</p>':''),
    {retry:()=>{call('new',r.seed,r.hero,modeOf(r)); start(0)},home:goHome},
    btn('retry','Restart','gold')+btn('home','Title screen'))
}
function pause(){
  cancel()
  if(current.state>=2) return summary()
  show('pause','Game menu',line(label(modeOf(current))+' · '+current.depth+'/'+view.limit,'Turn '+current.turn)+
    '<div class="row">'+btn('map','Map')+btn('hero','Hero')+'</div>'+
    btn('help','How to play')+btn('settings','Settings & saves')+btn('home','Save and quit'),
    {map:()=>{dismiss();mapPanel()},hero:()=>{dismiss();profile()},help:helpPanel,settings:settingsPanel,home:goHome},
    '','Resume')
}
function helpPanel(){
  show('help','How to play',
    '<h3>Expedition</h3><p>Light both blue seals on each floor, then descend the golden stairs. The seals lie in the west and east wings. Choose a talent after each floor. Defeat the Drowned King on floor five.</p>'+
    '<h3>Classic</h3><p>Eight floors, no seals. Find stairs, rations and tonics. Your weapon improves every two floors. The Vanguard gains reach on floor three. At zero food you lose health. This mode has its own save.</p>'+
    '<h3>Move and fight</h3><p>Tap explored ground to travel. Tap an enemy in reach to attack. A new foe or trap stops travel. Tap the floor number for your map. Hold any tile to inspect it. Drag to pan, pinch to zoom. Tap a red edge marker to find a foe outside the screen.</p>'+
    '<h3>Plan a skill</h3><p>Choose your skill and tap a target. Teal marks range. Gold marks affected tiles. A bright star marks the landing tile. KO means the hit is lethal. Confirm to spend a turn, or cancel for free. Red tiles are struck next turn.</p>'+
    '<p>Wait recovers two focus. Other ordinary actions restore one. Guard absorbs damage, fades by one each turn and caps at 12. Open Pack for supplies. A fire pot never burns you.</p>'+
    '<h3>Keyboard</h3><p>Arrows or WASD move. Space waits. Use Q for skills, I for Pack, L to inspect, M for map. Escape cancels. Pinch or use the wheel to zoom.</p>'+
    '<h3>Offline</h3><p>After the first load, check Settings for offline status. In Safari use Share, then Add to Home Screen. Export a run before switching browser or installation.</p>',
    {},'','Close',running?pause:dismiss)
}
function credits(){
  show('credits','Credits',
    '<p><strong>Pixel Dungeon Tactics</strong> is an unofficial, independent game with original rules, characters and art.</p>'+
    '<p>Pixel Dungeon by Oleg Dolya (Watabou). Shattered Pixel Dungeon by Evan Debenham and contributors. Web ports by glassesmonkey and broqdev.</p>'+
    '<p>Built with libGDX, gdx-teavm and TeaVM. Jersey 15 by the Soft Type Project Authors. Original pixel art created with OpenAI image generation.</p>'+
    '<p>GPL version 3 or later. Distributed without warranty.</p>'+
    '<a href="'+source+'" target="_blank" rel="noopener">Complete source · '+revision.slice(0,8)+'</a>'+
    '<a href="'+repo+'/blob/'+revision+'/docs/credits.md" target="_blank" rel="noopener">Attributions and changes</a>'+
    '<a href="./licenses/GPL-3.0.txt" target="_blank">GNU GPL v3</a>'+
    '<a href="./licenses/NOTICE.txt" target="_blank">Notices</a>'+
    '<a href="./licenses/Apache-2.0.txt" target="_blank">Apache License 2.0</a>'+
    '<a href="./licenses/Jersey15-OFL.txt" target="_blank">Font license</a>'+
    '<a href="./licenses/Web-runtime.txt" target="_blank">Graphics runtime licenses</a>',{},'','Close',settingsPanel)
}
function settingsPanel(){
  const toggle=(id,text,on)=>'<label class="line">'+text+'<input type="checkbox" id="'+id+'" '+(on?'checked':'')+'></label>'
  show('settings','Settings',toggle('sound','Sound effects',sound)+toggle('motion','Animation',motion)+
    (!running?'<label class="line">Next seed<input type="text" inputmode="numeric" maxlength="9" id="seed" placeholder="Random" value="'+(pendingSeed||'')+'"></label>':'')+
    btn('saves','Manage saves')+btn('credits','Credits & source')+
    '<small id="offline" class="center">'+offline+'</small>'+
    (store.failed?'<p class="danger">Browser storage is unavailable. Export your save before you close the game.</p>':''),
    {saves:savePanel,credits},'','Close',running?pause:dismiss)
  $('sound').onchange=()=>{
    sound=$('sound').checked;store.set('sound',String(sound))
    if(sound) {unlock();audible('hit')}
  }
  $('motion').onchange=()=>{
    camera.motion=motion=$('motion').checked;store.set('motion',String(motion))
    if(running) camera.update()
  }
  if($('seed')) $('seed').oninput=()=>{
    const digits=$('seed').value.replace(/[^0-9]/g,'').slice(0,9)
    $('seed').value=digits
    pendingSeed=Number(digits)
  }
}
function exportFile(mode) {
  const text=running && mode===modeOf(current) ? store.wrap(raw,clock()) : store.read(mode)?.raw
  if (!text) return
  downloadFile(mode,text)
}
function downloadFile(mode,text) {
  const url=URL.createObjectURL(new Blob([text],{type:'application/json'}))
  const a=document.createElement('a')
  a.download='tactics-'+mode+'.json'; a.href=url
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)
}
function confirmImport(save){
  if(interrupted) return
  if(!save) {
    show('import','Invalid save','<p>Choose an unmodified Pixel Dungeon Tactics export. Both slots are unchanged.</p>',{},'','Close',savePanel)
    return
  }
  const {state,mode,data,ms}=save
  show('import','Import '+label(mode)+'?',
    '<p>'+short(state)+'</p>'+line('Turn '+state.turn,'Seed '+state.seed)+
    '<p>Replace the '+label(mode)+' save with this file and return to the title screen?</p>',
    {ok:()=>{
      if (running) {suspend();persist()}
      store.commit(mode,data,ms)
      title();report(store.failed?'Imported into this tab only.':'Save imported.')
    }},btn('ok','Import','gold'),'Cancel',savePanel)
}
function savePanel(){
  if (running) persist()
  let html='',actions={pick:()=>$('import').click()}
  for (const mode of modes) {
    const last=store.read(mode)
    const backup=store.decode(store.get(mode+'.good'),mode)
    html+='<div class="group"><h3>'+label(mode)+'</h3><small>'+(last?short(last.state)+' · Turn '+last.state.turn:'No saved run')+'</small>'
    if(last) {
      html+='<div class="row">'+btn('export'+mode,'Export')+(backup?btn('recover'+mode,'Backup'):'')+'</div>'
      actions['export'+mode]=()=>exportFile(mode)
      actions['recover'+mode]=()=>confirmImport(backup)
    }
    html+='</div>'
  }
  show('saves','Manage saves',html,actions,btn('pick','Import file','gold'),'Close',settingsPanel)
}
$('import').addEventListener('change',async e=>{
  const file=e.target.files[0]
  if(!file) return
  e.target.value=''
  try { confirmImport(file.size<=56000 && store.decode(await file.text())) }
  catch {confirmImport(null)}
})
function look(){
  interrupt()
  if(current.state) return descend()
  looking=true; preview=null
  msg('Choose a tile to inspect.')
  $('actions').hidden=true; $('targeting').hidden=false
  $('prediction').textContent='Inspection takes no turns.'
  $('confirm').hidden=true
}
// A mobile browser may redirect a contact a few pixels outside an overlay to
// the nearest button. Its pointer coordinates still describe the real finger.
// Use the drawn rectangles at press time, before any camera or UI change.
function boardPress(e){
  if(e.target===surface)return true
  const overlay=e.target.closest?.('#stage button')
  if(!overlay)return false
  const r=overlay.getBoundingClientRect()
  return e.clientX<r.left || e.clientX>=r.right || e.clientY<r.top || e.clientY>=r.bottom
}
function bind(){
  on('expedition',()=>selectMode('expedition'));on('classic',()=>selectMode('classic'))
  on('settings',settingsPanel);on('help',helpPanel)
  on('menu',pause);on('hero',()=>{cancel();profile()});on('map',()=>{cancel();mapPanel()})
  on('wait',()=>{interrupt();perform('wait')});on('skill',()=>aim(1))
  on('pack',pack);on('look',look)
  on('recenter',center);on('descend',descend)
  on('toTitle',goHome);on('review',descend)
  on('cancel',cancel);on('confirm',commit)
  // WebKit may synthesize a click on a new dialog underneath the release point.
  // Board gestures are dispatched on pointerup only. A new press resets ownership.
  let fromBoard=false
  window.addEventListener('click',e=>{
    if(fromBoard && e.detail!==0) {
      e.stopImmediatePropagation()
      e.preventDefault()
    }
    fromBoard=false
  },true)
  $('stage').addEventListener('touchstart',e=>{if(fromBoard)e.preventDefault()},{passive:false})
  document.addEventListener('pointerdown',e=>{
    fromBoard=boardPress(e)
    if(sound) unlock()
    if(!fromBoard) interrupt()
  },true)
  document.addEventListener('keydown',e=>{
    if(e.repeat || e.metaKey || e.ctrlKey || e.altKey || dialog.open || !running) return
    interrupt()
    const key=e.key.toLowerCase()
    const w=catalog.width
    const dirs={arrowleft:-1,a:-1,arrowright:1,d:1,arrowup:-w,w:-w,arrowdown:w,s:w}
    const hotkeys={q:()=>aim(1),i:pack,m:mapPanel,l:look,' ':()=>perform('wait'),escape:pause,enter:descend}
    if (current.state && ['q',' ','l'].includes(key)) descend()
    else if (preview || looking) {
      if (key==='escape') cancel()
      else if(key==='enter') commit()
      else if (dirs[key]) tap(current.p+dirs[key])
      else return
    } else if (dirs[key]) tap(current.p+dirs[key])
    else if (hotkeys[key]) hotkeys[key]()
    else return
    e.preventDefault();e.stopImmediatePropagation()
  },true)
}
function offlineStatus(text) {
  offline=text
  if ($('offline')) $('offline').textContent=offline
}
async function install() {
  if(!('serviceWorker' in navigator)) return offlineStatus('Offline play requires service worker support.')
  try {
    registration=await navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'})
    const status=()=>offlineStatus(registration.waiting?'Update ready. Close all game tabs to switch versions.':'Ready for offline play.')
    registration.addEventListener('updatefound',()=>{
      const worker=registration.installing
      worker?.addEventListener('statechange',()=>{
        if(worker.state==='installed' && registration.active) offlineStatus('Update ready. Close all game tabs to switch versions.')
        if(worker.state==='redundant' && !registration.active) offlineStatus('Offline setup failed. Reload online to retry.')
      })
    })
    await navigator.serviceWorker.ready
    status()
  } catch {offlineStatus('Offline setup unavailable. Play online for now.')}
}
window.tacticsFailure=message=>{
  if(interrupted)return
  interrupted=true
  clearTimeout(timer)
  // A lost GL context can arrive over an open dialog, mid-travel, or while
  // another tab owns the slot. Freeze input and keep an export of this turn.
  sleepGame()
  const copy=running && raw ? store.wrap(raw,clock()) : null
  const mode=copy && modeOf(current)
  running=false
  dismiss()
  $('game').hidden=true
  $('report').hidden=true
  $('home').hidden=false; $('start-buttons').hidden=true
  const startup=$('startup')
  startup.hidden=false
  startup.className='recovery'
  startup.textContent=message
  const row=document.createElement('div')
  row.className='row'
  if(copy) {
    if(store.failed || conflict) startup.append(' Export this run before reloading.')
    const save=document.createElement('button')
    save.className='frame';save.textContent='Export';save.onclick=()=>downloadFile(mode,copy)
    row.append(save)
  }
  const reload=document.createElement('button')
  reload.className='gold';reload.textContent='Reload';reload.onclick=()=>location.reload()
  row.append(reload)
  startup.append(row)
}
const timer=setTimeout(()=>window.tacticsFailure('Still loading. Check the connection or WebGL support.'),20000)
window.tacticsReady=(dispatch,paint)=>{
  interrupted=false
  api=dispatch
  catalog=read('catalog')
  let storage
  try {storage=window.localStorage} catch {}
  store=new SaveStore(storage,data=>call('validate',0,0,data))
  camera=new Camera(surface,$('canvas'),catalog.width,catalog.height,paint)
  sound=store.get('sound')==='true'
  motion=camera.motion=store.get('motion')===null?!matchMedia('(prefers-reduced-motion: reduce)').matches:store.get('motion')==='true'
  camera.onUpdate=markers
  cancelGesture=gestures($('stage'),camera,{tap,inspect,interrupt,owns:boardPress,pan:()=>{$('recenter').hidden=false;$('find').hidden=true}})
  bind();title();clearTimeout(timer)
  performance.mark('title-ready')
  if(store.failed) report('Storage unavailable. You can still play and export a save.')
  install()
}
$('canvas').addEventListener('webglcontextlost',e=>{
  e.preventDefault();window.tacticsFailure('Graphics interrupted.')
})
try {window.main()} catch (err) {
  window.tacticsFailure('Unable to start the game. Check WebGL support.')
  console.error(err)
}
