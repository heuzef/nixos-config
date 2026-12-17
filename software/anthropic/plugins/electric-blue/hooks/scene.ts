// The desktop and mobile backdrop: a deep blue circuit board warmed by an amber
// glow, with lightning arcs whose number grows with the charge level (0 to 5).
//
// Pure vector, CSS animation only, no filters. Every strike rises and fades once
// per cycle of several seconds, so no spot flashes more than once a second.

export const LEVELS = 6

/** Context fill (0 to 100) to a charge level (0 to 5). */
export function levelOf(percent: number): number {
  const thresholds = [15, 30, 50, 70, 85]

  return thresholds.filter(t => percent >= t).length
}

// Deterministic generator, so a level always draws the same scene.
function random(seed: number): () => number {
  let a = seed >>> 0

  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)

    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const W = 1600
const H = 1000

const round = (n: number) => Math.round(n * 10) / 10

// An x position kept to the left or right third, away from the words.
function sideX(rnd: () => number, i: number): number {
  return i % 2 === 0 ? 30 + rnd() * 400 : W - 30 - rnd() * 400
}

// A right-angled circuit trace starting at an edge.
function trace(rnd: () => number, i: number): { d: string; end: [number, number] } {
  let x = sideX(rnd, i)
  let y = rnd() < 0.5 ? 0 : H
  const dirY = y === 0 ? 1 : -1
  const points = [`M${round(x)} ${round(y)}`]
  const steps = 3 + Math.floor(rnd() * 3)

  for (let s = 0; s < steps; s += 1) {
    y += dirY * (60 + rnd() * 160)
    points.push(`V${round(y)}`)
    const toward = x < W / 2 ? 1 : -1
    x += (rnd() < 0.7 ? toward : -toward) * (40 + rnd() * 140)
    x = Math.max(10, Math.min(W - 10, x))
    points.push(`H${round(x)}`)
  }

  return { d: points.join(''), end: [round(x), round(y)] }
}

// A jagged lightning path from the top edge, with one branch.
function bolt(rnd: () => number, i: number, reach: number): { main: string; branch: string; tip: [number, number] } {
  let x = sideX(rnd, i + 1)
  let y = -10
  const main = [`M${round(x)} ${round(y)}`]
  const segments = 7 + Math.floor(rnd() * 6)
  const step = reach / segments
  let branch = ''

  for (let s = 0; s < segments; s += 1) {
    x += (rnd() - 0.5) * 90
    y += step * (0.6 + rnd() * 0.8)
    main.push(`L${round(x)} ${round(y)}`)

    if (s === Math.floor(segments / 2)) {
      let bx = x
      let by = y
      const dir = rnd() < 0.5 ? -1 : 1
      const b = [`M${round(bx)} ${round(by)}`]

      for (let k = 0; k < 4; k += 1) {
        bx += dir * (15 + rnd() * 40)
        by += step * (0.4 + rnd() * 0.6)
        b.push(`L${round(bx)} ${round(by)}`)
      }
      branch = b.join('')
    }
  }

  return { main: main.join(''), branch, tip: [x, y] }
}

/** The scene for a charge level, as an SVG string. */
export function buildScene(level: number): string {
  const rnd = random(1337 + level * 7919)
  const traces = 10 + level * 2
  const pulses = 3 + level * 2
  const bolts = [0, 1, 2, 4, 6, 9][level] ?? 9
  const sparks = 6 + level * 6
  const glow = 0.18 + level * 0.07

  const parts: string[] = []
  const traced = Array.from({ length: traces }, (_, i) => trace(rnd, i))
  const tracePaths = traced.map(t => t.d)

  // circuit traces and their end nodes
  parts.push('<g class="trace">')

  for (const d of tracePaths) {
    parts.push(`<path d="${d}"/>`)
  }
  parts.push('</g>')

  // current pulses running along some traces
  for (let i = 0; i < pulses; i += 1) {
    const d = tracePaths[i % tracePaths.length]
    const dur = round(5 + rnd() * 7)
    const delay = round(-rnd() * dur)
    parts.push(`<path class="pulse" d="${d}" style="animation-duration:${dur}s;animation-delay:${delay}s"/>`)
  }

  for (const { end } of traced) {
    const dur = round(3 + rnd() * 4)
    parts.push(`<circle class="node" cx="${end[0]}" cy="${end[1]}" r="4" style="animation-duration:${dur}s;animation-delay:${round(-rnd() * dur)}s"/>`)
  }

  // lightning arcs
  for (let i = 0; i < bolts; i += 1) {
    const { main, branch, tip } = bolt(rnd, i, 260 + rnd() * (180 + level * 60))
    const dur = round(5 + rnd() * 6)
    const delay = round(rnd() * dur)
    const timing = `animation-duration:${dur}s;animation-delay:${delay}s`
    parts.push(
      `<g class="bolt" style="${timing}">` +
        `<path class="halo" d="${main}${branch}"/>` +
        `<path class="core" d="${main}"/>` +
        `<path class="core thin" d="${branch}"/>` +
        `<circle class="impact" cx="${round(tip[0])}" cy="${round(tip[1])}" r="18"/>` +
        '</g>',
    )
  }

  // drifting sparks, mostly blue, some warm
  for (let i = 0; i < sparks; i += 1) {
    const x = round(rnd() * W)
    const y = round(H * 0.55 + rnd() * H * 0.45)
    const dur = round(9 + rnd() * 9)
    const warm = rnd() < 0.3 ? ' warm' : ''
    parts.push(
      `<circle class="spark${warm}" cx="${x}" cy="${y}" r="${round(1.2 + rnd() * 2)}" style="animation-duration:${dur}s;animation-delay:${round(-rnd() * dur)}s"/>`,
    )
  }

  const style = `
.bg0{stop-color:#14336a}.bg1{stop-color:#0a1a36}.bg2{stop-color:#050b18}
.amber0{stop-color:#ff9f45;stop-opacity:${round(0.32 + level * 0.03)}}.amber1{stop-color:#ff9f45;stop-opacity:0}
.blue0{stop-color:#2f8cff;stop-opacity:${round(glow)}}.blue1{stop-color:#2f8cff;stop-opacity:0}
.trace path{fill:none;stroke:#1f4c8a;stroke-width:2;opacity:.55}
.pulse{fill:none;stroke:#7fd3ff;stroke-width:3;stroke-linecap:round;stroke-dasharray:60 2400;stroke-dashoffset:2460;animation:run linear infinite}
.node{fill:#3ba7ff;opacity:.5;animation:breathe ease-in-out infinite alternate}
.bolt{opacity:.08;animation:strike ease-out infinite}
.halo{fill:none;stroke:#3ba7ff;stroke-width:12;stroke-linejoin:round;stroke-linecap:round;opacity:.28}
.core{fill:none;stroke:#e9f7ff;stroke-width:2.5;stroke-linejoin:round;stroke-linecap:round}
.thin{stroke-width:1.5}
.impact{fill:#7fd3ff;opacity:.25}
.spark{fill:#8fdcff;opacity:.7;animation:rise linear infinite}
.warm{fill:#ffc27a}
.charge{animation:breathe 7s ease-in-out infinite alternate}
@keyframes run{to{stroke-dashoffset:0}}
@keyframes breathe{from{opacity:.25}to{opacity:.8}}
@keyframes strike{0%{opacity:0}4%{opacity:1}18%{opacity:0}100%{opacity:0}}
@keyframes rise{from{transform:translateY(0);opacity:0}15%{opacity:.8}to{transform:translateY(-420px);opacity:0}}
@media (prefers-color-scheme: light){
.bg0{stop-color:#f4f8ff}.bg1{stop-color:#e3ecf9}.bg2{stop-color:#cfdcf0}
.amber0{stop-color:#ffb066}
.trace path{stroke:#9db8de}
.pulse{stroke:#2f7fe0}
.node{fill:#2f7fe0}
.halo{stroke:#5aa8ff;opacity:.35}
.core{stroke:#1556c2}
.impact{fill:#5aa8ff}
.spark{fill:#3b8fe8}
.warm{fill:#e58a2b}
}`

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice">` +
    `<defs>` +
    `<radialGradient id="bg" cx="70%" cy="15%" r="95%"><stop offset="0" class="bg0"/><stop offset=".55" class="bg1"/><stop offset="1" class="bg2"/></radialGradient>` +
    `<radialGradient id="amber" cx="10%" cy="100%" r="60%"><stop offset="0" class="amber0"/><stop offset="1" class="amber1"/></radialGradient>` +
    `<radialGradient id="blue" cx="85%" cy="5%" r="55%"><stop offset="0" class="blue0"/><stop offset="1" class="blue1"/></radialGradient>` +
    `</defs>` +
    `<style>${style}</style>` +
    `<rect width="${W}" height="${H}" fill="url(#bg)"/>` +
    `<rect width="${W}" height="${H}" fill="url(#amber)"/>` +
    `<rect class="charge" width="${W}" height="${H}" fill="url(#blue)"/>` +
    parts.join('') +
    `</svg>`
  )
}
