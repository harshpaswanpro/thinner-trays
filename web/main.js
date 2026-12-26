import { $, calm, makeStage, makeSound, veil } from './stage.js'
import { makeLab, FAR, CM, SACK } from './lab.js'
import D from './data.json'
import { RULES, DT, batch, flux, coreFor, ice, after, kilos, play } from './model.js'

const C = D.config, SEEDS = [537, 501, 535], NAME = { full: 'Full trays, one fixed shelf', thin: 'Best fill, one fixed shelf', follow: 'Best fill, shelf follows the food', read: 'Same, and predict the end' }
const st = makeStage($('gl'), 'dryer.jpg'), snd = makeSound($('sound')); let H = null, mode = 'intro', round = 0, now = null, rule = 'follow', turn = C.turn
const tall = () => innerWidth < innerHeight, deg = x => `${Math.round(x) < 0 ? '−' : ''}${Math.abs(Math.round(x))} °C`, kg = x => Math.round(x) + ' kg'
const VIEW = { intro: () => tall() ? [[.4, 2.3, 6.2], [.2, 1.2, -2.2], 60] : [[-1.5, 2.15, 4.4], [-1.6, 1.62, -2.2], 58], play: () => tall() ? [[FAR + .1, 1.75, 6.2], [FAR + .1, -.75, 0], 54] : [[FAR - .75, 1.35, 4.5], [FAR - .85, .62, 0], 54], cmp: () => tall() ? [[0, 3.6, 9.4], [0, -.9, 1], 56] : [[0, 2.7, 6.2], [0, .55, .4], 58] }
const show = m => { for (const k of ['intro', 'play', 'cmp']) $(k).hidden = k !== m; st.pins([]); H?.show(m === 'play' ? 'tray' : m) }, goto = (v, t = 0) => { mode = v; st.fly(...VIEW[v](), t, v === 'intro' ? .15 : .05) }

// ---------- one batch ----------
function begin() { veil(() => { now = { b: batch(C, SEEDS[round++ % SEEDS.length]), thick: 2.6, shelf: 20, phase: 'fill', t: 0, gone: 0, core: -40, over: 0 }; show('play'); goto('play'); snd.room(.05, 180); H?.warm(-25, 0); fillStep() }) }
const slider = (id, lab, min, max, step, v, out) => `<label for="${id}"><span>${lab}</span><b id="${id}o">${out}</b></label><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${v}">`
function fillStep() {
  $('head').textContent = 'Fill the tray'; $('msg').textContent = 'More food in the tray means fewer batches. But the vapour must escape through everything that is already dry above the ice.'; $('nums').innerHTML = ''; $('end').innerHTML = ''; $('ctl').innerHTML = slider('th', 'Food in the tray', .8, 2.6, .1, now.thick, '')
  const f = () => { now.thick = +$('th').value; $('tho').textContent = `${now.thick.toFixed(1)} cm, ${Math.round(kilos(C, now.thick))} kg in the dryer`; H?.tray(now.thick, 0); st.shadows(); st.pins([{ at: [FAR - 2.1, now.thick * CM + .16, .7], html: `${now.thick.toFixed(1)} cm`, cls: 'tag' }]) }; $('th').oninput = f; f(); $('acts').innerHTML = '<button class="go" id="on">Close the door and pump</button>'; $('on').onclick = dryStep; $('th').focus({ preventScroll: true })
}
function dryStep() {
  now.phase = 'dry'; now.acc = 0; snd.hiss(1.2, 700, .08); $('head').textContent = 'Drying'; $('ctl').innerHTML = slider('sh', 'Shelf', -20, 45, 1, now.shelf, deg(now.shelf)); $('sh').oninput = () => { now.shelf = +$('sh').value; $('sho').textContent = deg(now.shelf) }; $('acts').innerHTML = '<button class="go" id="open">Open the door</button>'; $('open').onclick = () => finish('open'); $('sh').focus({ preventScroll: true }); now.core = coreFor(C, now.shelf, 0, now.thick, now.b.r); paint()
}
// one tenth of an hour
function step() {
  const n = now; if (n.gone < n.thick) { n.core = coreFor(C, n.shelf, n.gone, n.thick, n.b.r); n.f = flux(C, n.core, n.gone, n.b.r); n.gone = Math.min(n.thick, n.gone + n.f / ice(C) * DT); n.over = n.core > C.limit ? n.over + DT : 0 } else { n.f = 0; n.core += (n.shelf - n.core) * .12; n.idle = (n.idle ?? 0) + DT }
  n.t += DT; if (n.over > .75) return finish('soft'); if (n.t > 60) return finish('open'); paint()
}
function paint() {
  const n = now, warn = n.core > C.limit && n.gone < n.thick, near = !warn && n.core > C.limit - 2 && n.gone < n.thick; $('nums').innerHTML = `<div class="${warn ? 'bad' : ''}"><b>${deg(n.core)}</b><span>in the food</span></div><div><b>${Math.floor(n.t)} h</b><span>drying time</span></div>`
  const m = warn ? 'Too warm! The frozen core goes soft. Turn the shelf down.' : n.core > C.limit + 3 ? 'The food is warming up fast. What does that tell you?' : near ? 'Close to the limit. The dry layer is getting thicker, so the core warms up.' : `Keep the food colder than ${deg(C.limit)} while there is ice in it. A warmer shelf dries faster. Open the door when no ice is left.`; if ($('msg').textContent !== m) { $('msg').textContent = m; if (warn) snd.bad() }
  if (H) { if (H.tray(n.thick, n.gone)) st.shadows(); H.warm(n.shelf, n.f ?? 0); st.pins([{ at: [FAR + 1.05, 2.12, .45], html: deg(n.core), cls: `tag ${warn ? 'warm' : ''}` }, ...(n.gone < n.thick ? [{ at: [FAR - 2.1, Math.max(.12, (n.thick - n.gone) * CM), .7], html: 'ice', cls: 'tag ice' }] : [])]) }
}
function finish(how) {
  const n = now; if (n.phase !== 'dry') return; n.phase = 'done'; const left = n.thick - n.gone, ok = how === 'open' && left < .02, total = n.t + after(C, n.thick) + C.turn, day = ok ? kilos(C, n.thick) * (1 - C.water) * 24 / total : 0; H?.tray(n.thick, n.gone, how === 'soft' ? 1 : 0); H?.warm(-25, 0); st.shadows(); ok ? snd.good() : snd.bad(); st.pins([])
  const rows = [['You', day, 1], ...RULES.slice(0, 3).map(r => { const x = play({ ...C }, D.plans[C.turn][r], n.b); return [NAME[r], x.bad ? 0 : x.dry * 24 / x.hours] })].sort((a, b) => b[1] - a[1])
  $('head').textContent = ok ? 'Dry and crisp' : how === 'soft' ? 'The batch went soft' : 'Still ice inside'; $('msg').textContent = ok ? `The ice was gone${n.idle > 1.5 ? ` ${n.idle.toFixed(0)} hours before you opened` : ' and you opened in time'}. With freezing, the last drying and cleaning, this batch kept the dryer busy for ${Math.round(total)} hours.${n.thick > 2 ? ' Try a thinner layer: it needs far less time.' : ''}` : how === 'soft' ? 'The core was too warm for too long, so the pieces shrank. As the dry layer grows, the shelf must get cooler.' : `About ${Math.round(left / n.thick * 100)}% of the ice was left. The core will thaw and spoil. When the food suddenly warms up, the ice is gone.`
  $('nums').innerHTML = ''; $('ctl').innerHTML = ''; $('end').innerHTML = `<p class="small">Dry food a day at this pace, in the same batch</p><table>${rows.map(q => `<tr class="${q[2] ? 'me' : ''}"><td>${q[0]}</td><td>${q[1] ? kg(q[1]) : 'lost'}</td></tr>`).join('')}</table>`; $('acts').innerHTML = '<button class="go" id="more">Compare 400 batches</button><button id="again">Another batch</button>'; $('more').onclick = compare; $('again').onclick = begin; $('more').focus({ preventScroll: true })
}

// ---------- four ways to run it ----------
const row = (r, t = turn) => D.table[`${r}-${t}`]
function compare() { veil(() => { show('cmp'); goto('cmp'); snd.room(.03, 300); table() }) }
function table() {
  $('tabs').innerHTML = RULES.map(r => `<button data-r="${r}" aria-pressed="${r === rule}"><span>${NAME[r]}</span><b>${kg(row(r).day)}</b><span>dry food a day</span></button>`).join(''); $('tabs').querySelectorAll('button').forEach(b => b.onclick = () => { rule = b.dataset.r; table(); $('tabs').querySelector(`[data-r=${rule}]`).focus() })
  const p = D.plans[turn], q = row(rule), up = r => Math.round((row(r).day / row('full').day - 1) * 100); $('say').textContent = { full: `${p.full.thick} cm of food, and a shelf cool enough for the worst batch. Each batch holds the dryer for ${Math.round(q.hours)} hours.`, thin: `Only ${p.thin.thick} cm in the tray, but ${Math.round(q.hours)} hours instead of ${Math.round(row('full').hours)}. That is ${up('thin')}% more dry food a day from the same machine.`, follow: `A thermometer in the food sets the shelf: hot at first, cooler as the dry layer grows. Together with the right fill it gives ${up('follow')}% more than full trays.`, read: `A small model looks at the first two hours and predicts when the ice will be gone. It adds ${Math.round((row('read').day / row('follow').day - 1) * 100)}% on top.` }[rule] + ' One sack is 5 kg.'
  $('knob').innerHTML = `<span>Hours between batches</span>${D.turns.map(t => `<button data-t="${t}" aria-pressed="${t === turn}">${t}</button>`).join('')}<button id="back">Play again</button>`; $('knob').querySelectorAll('[data-t]').forEach(b => b.onclick = () => { turn = +b.dataset.t; table(); $('knob').querySelector(`[data-t="${turn}"]`).focus() }); $('back').onclick = begin
  H?.stacks(RULES.map(r => Math.round(row(r).day / 5)), calm); st.shadows(); st.pins(RULES.map((r, i) => ({ at: [SACK[i], .42 + Math.ceil(Math.round(row(r).day / 5) / 4) * .165, 1.12], html: `${Math.round(row(r).day)} kg<span>${p[r].thick} cm</span>`, cls: `tag ${r === rule ? 'on' : ''}` })))
}
let f = 0; st.frame = (n, dt) => { if (now?.phase === 'dry' && mode === 'play' && !$('info').open) { now.acc += dt; while (now.acc > .1 && now.phase === 'dry') { now.acc -= .1; step() } } if (H && H.frame(n, dt, calm) && ++f % 2 === 0) st.shadows() }
st.resized = () => { if (!H || !st.home) return; st.fly(...VIEW[mode](), 0, .05); if (mode === 'cmp') table() }
$('start').onclick = begin; $('skip').onclick = compare; $('about').onclick = () => $('info').showModal(); $('shut').onclick = () => $('info').close(); st.free = .45
document.fonts.load('600 40px Head').finally(() => { if (st.gl) { H = makeLab(); H.show('intro'); st.scene(H.scene, { exposure: .86, bloom: .1, threshold: 1.25, vignette: .45 }) } st.start(); st.fly(...VIEW.intro(), 0, .15); if (H) { st.bake(H.scene, H.room, [0, 2, 1.6], .5); st.shadows() } })
window.__go = { step: n => { for (let i = 0; i < n && now.phase === 'dry'; i++) step() }, shelf: v => { now.shelf = v; $('sh').value = v; $('sho').textContent = deg(v) }, get now() { return now } }
