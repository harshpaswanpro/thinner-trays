// The same dryer as in src/trays/model.py. A test checks that both give equal results.
export const RULES = ['full', 'thin', 'follow', 'read'], DT = .1, HEAT = 2838
class Luck {
  constructor(seed) { this.s = Math.imul(seed, 2654435761) >>> 0 }
  u() { this.s = (this.s + 0x6D2B79F5) >>> 0; let t = this.s; t = Math.imul(t ^ t >>> 15, t | 1) >>> 0; t = (t ^ t + (Math.imul(t ^ t >>> 7, t | 61) >>> 0)) >>> 0; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
  n() { const a = this.u(), b = this.u(); return Math.sqrt(-2 * Math.log(1 - a)) * Math.cos(2 * Math.PI * b) }
}
export const batch = (c, seed) => { const r = new Luck(seed), a = r.n(), b = r.n(); return { r: Math.exp(c.spread * a), err: c.noise * b } }
const vapour = t => 2.698e10 * Math.exp(-6144.96 / (t + 273.15))
export const flux = (c, t, dry, r) => Math.max(0, vapour(t) - c.pressure) / ((c.r0 + c.r1 * dry) * r)
const shelfFor = (c, t, dry, thick, r) => t + flux(c, t, dry, r) * HEAT / 3600 * 1e4 * ((thick - dry) / 100 / c.kice + 1 / c.kv)
export const coreFor = (c, shelf, dry, thick, r) => { let lo = -60, hi = 0; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (shelfFor(c, m, dry, thick, r) < shelf) lo = m; else hi = m } return (lo + hi) / 2 }
export const ice = c => c.bulk * c.water
export function dry(c, thick, r, shelf) {
  let gone = 0, t = 0, hot = -99; const trace = []
  while (gone < thick && t < 200) {
    let s = shelf, core; if (shelf === null) { const goal = c.limit - c.guard; s = Math.min(c.shelf_max, shelfFor(c, goal, gone, thick, r)); core = s < c.shelf_max ? goal : coreFor(c, s, gone, thick, r) } else core = coreFor(c, s, gone, thick, r)
    trace.push([t, gone, s, core]); hot = Math.max(hot, core); gone += flux(c, core, gone, r) / ice(c) * DT; t += DT
  }
  return { hours: t, hot, trace }
}
export const after = (c, h) => c.second[0] + c.second[1] * h ** 2
export const kilos = (c, h) => c.area * h * 10 * c.bulk
export function play(c, p, b) {
  const d = dry(c, p.thick, b.r, p.shelf); let hours = p.hours; if (p.w) { const q = d.trace[Math.min(d.trace.length - 1, Math.round(c.look / DT))], z = q[2] - q[3] + b.err; hours = p.w[0] + p.w[1] * z + p.w[2] * z * z + p.extra }
  const bad = d.hours > hours + 1e-9 || d.hot > c.limit; return { hours: hours + after(c, p.thick) + c.turn, bad, dry: kilos(c, p.thick) * (1 - c.water) }
}
