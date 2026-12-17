// The terminal layer drawn under the fullscreen interface: drifting sparks and
// short lightning strikes in the blank cells. `charge` (0 to 100, the context
// window fill) sets how much electricity there is; a running turn adds a little.
import type { ClientModule, RenderElement } from 'claude-code'

type Props = { charge: number; isWorking: boolean }

type Cell = { x: number; y: number; ch: string }
type Bolt = { cells: Cell[]; age: number }
type Spark = { x: number; y: number; vy: number; ch: string; warm: boolean; life: number }
type State = { tick: number; bolts: Bolt[]; sparks: Spark[] }

const FRAME_MS = 110

// A strike's colors as it ages, from white-hot to gone: one rise and fall per strike.
const BOLT_COLORS = ['#f2fbff', '#a9e4ff', '#5ec8ff', '#3b8fe8', '#2a64b8', '#1d4685']
const SPARK_BLUE = ['#2a64b8', '#3b8fe8', '#5ec8ff', '#8fdcff']
const SPARK_WARM = ['#b8692a', '#e58a2b', '#ffb547', '#ffd08a']
const SPARK_GLYPHS = ['·', '∙', '•', '⋅', '✦', '+']

let props: Props = { charge: 0, isWorking: false }

function intensity(): number {
  const k = Math.min(1, Math.max(0, props.charge / 100))

  return Math.min(1, k + (props.isWorking ? 0.12 : 0))
}

function strike(columns: number, rows: number, k: number): Bolt {
  let x = Math.floor(Math.random() * columns)
  const length = Math.max(3, Math.floor(rows * (0.15 + Math.random() * (0.25 + k * 0.45))))
  const top = Math.floor(Math.random() * Math.max(1, rows * 0.3))
  const cells: Cell[] = []

  for (let y = top; y < Math.min(rows, top + length); y += 1) {
    const dx = Math.floor(Math.random() * 3) - 1
    const ch = dx < 0 ? '╱' : dx > 0 ? '╲' : Math.random() < 0.5 ? '│' : '┃'
    cells.push({ x, y, ch })
    x = Math.max(0, Math.min(columns - 1, x + dx))

    // A short branch now and then.
    if (Math.random() < 0.12 + k * 0.1) {
      const dir = Math.random() < 0.5 ? -1 : 1
      let bx = x

      for (let by = y + 1; by < Math.min(rows, y + 4); by += 1) {
        bx = Math.max(0, Math.min(columns - 1, bx + dir))
        cells.push({ x: bx, y: by, ch: dir < 0 ? '╱' : '╲' })
      }
    }
  }
  const last = cells[cells.length - 1]

  if (last !== undefined) {
    cells.push({ x: last.x, y: Math.min(rows - 1, last.y + 1), ch: '⚡' })
  }

  return { cells, age: 0 }
}

function spark(columns: number, rows: number, isFresh: boolean): Spark {
  return {
    x: Math.floor(Math.random() * columns),
    y: isFresh ? rows - 1 - Math.random() * 3 : Math.random() * rows,
    vy: 0.08 + Math.random() * 0.25,
    ch: SPARK_GLYPHS[Math.floor(Math.random() * SPARK_GLYPHS.length)] ?? '·',
    warm: Math.random() < 0.28,
    life: 1,
  }
}

function step(state: State, columns: number, rows: number): State {
  const k = intensity()
  const bolts = state.bolts
    .map(b => ({ ...b, age: b.age + 1 }))
    .filter(b => b.age < BOLT_COLORS.length)

  // From one strike every ~25 s when empty to one every ~2 s when full.
  if (bolts.length < 1 + Math.floor(k * 4) && Math.random() < 0.004 + k * 0.05) {
    bolts.push(strike(columns, rows, k))
  }

  const target = Math.floor(columns * rows * (0.0015 + k * 0.009))
  const sparks = state.sparks
    .map(s => ({ ...s, y: s.y - s.vy, life: s.life - 0.01 }))
    .filter(s => s.y >= 0 && s.life > 0)

  while (sparks.length < target) {
    sparks.push(spark(columns, rows, state.tick > 0))
  }

  return { tick: state.tick + 1, bolts, sparks: sparks.slice(0, target + 8) }
}

function sparkColor(s: Spark, tick: number): string {
  const palette = s.warm ? SPARK_WARM : SPARK_BLUE
  // A slow twinkle: one step of brightness every few frames.
  const phase = Math.floor((tick + s.x * 7) / 6) % palette.length

  return palette[phase] ?? '#5ec8ff'
}

function draw(state: State, surface: Parameters<ClientModule<Props, State>>[1]): RenderElement {
  const { Box, Text } = surface.elements
  const lines = new Map<number, Map<number, { ch: string; color: string }>>()
  const put = (x: number, y: number, ch: string, color: string) => {
    const row = lines.get(y) ?? new Map<number, { ch: string; color: string }>()
    row.set(x, { ch, color })
    lines.set(y, row)
  }

  for (const s of state.sparks) {
    put(s.x, Math.floor(s.y), s.ch, sparkColor(s, state.tick))
  }

  for (const b of state.bolts) {
    for (const c of b.cells) {
      put(c.x, c.y, c.ch, BOLT_COLORS[b.age] ?? '#1d4685')
    }
  }

  const rows: RenderElement[] = []

  for (const [y, row] of [...lines.entries()].sort((a, b) => a[0] - b[0])) {
    const xs = [...row.keys()].sort((a, b) => a - b)
    const runs: RenderElement[] = []
    let cursor = 0

    for (const x of xs) {
      const cell = row.get(x)

      if (cell === undefined || x < cursor) {
        continue
      }
      if (x > cursor) {
        runs.push(<Text>{' '.repeat(x - cursor)}</Text>)
      }
      runs.push(<Text color={cell.color}>{cell.ch}</Text>)
      cursor = x + 1
    }
    rows.push(
      <Box key={`r${y}`} position="absolute" top={y} left={0}>
        <Text>{runs}</Text>
      </Box>,
    )
  }

  return <Box width={surface.columns} height={surface.rows}>{rows}</Box>
}

const Storm: ClientModule<Props, State> = (next, surface) => {
  const { Box } = surface.elements
  props = next

  if (surface.state === undefined) {
    surface.every(FRAME_MS, () => {
      if (!surface.isWindowFocused || surface.isMotionReduced || surface.columns === 0) {
        return
      }
      const current = surface.state ?? { tick: 0, bolts: [], sparks: [] }
      surface.setState(step(current, surface.columns, surface.rows))
    })
    surface.setState({ tick: 0, bolts: [], sparks: [] })

    return <Box />
  }

  return draw(surface.state, surface)
}

export default Storm
