import { expect, test } from 'claude-code/testing'

import { buildScene, levelOf } from '../hooks/scene'
import { makeColors } from '../hooks/make-colors.js'

test('the charge level follows the context fill', async () => {
  expect(levelOf(0)).toBe(0)
  expect(levelOf(20)).toBe(1)
  expect(levelOf(55)).toBe(3)
  expect(levelOf(99)).toBe(5)
})

test('every scene stays within the backdrop limits', async () => {
  for (let level = 0; level < 6; level += 1) {
    const svg = buildScene(level)
    expect(svg.length < 131072).toBe(true)
    expect(svg.includes('\\')).toBe(false)
    expect(/&(?!amp;|lt;|gt;|quot;|apos;)/.test(svg)).toBe(false)
  }
  // More lightning at a higher charge.
  const bolts = (level: number) => buildScene(level).split('class="bolt"').length - 1
  expect(bolts(0)).toBe(0)
  expect(bolts(5) > bolts(2)).toBe(true)
})

test('Desktop paints the palette', async () => {
  const { problems } = makeColors({
    label: 'Electric Blue',
    roles: { accent: '#2f8cff', danger: '#ff5a6e', success: '#35c98f', warning: '#ffad42', pro: '#8b7bff' },
    light: { gray: { anchors: { 'surface-0': '#e4ecf7', 'surface-1': '#ebf1fa', 'surface-2': '#f4f7fc', 'text-primary': '#0c1830', 'text-secondary': '#2b3d5c', 'text-muted': '#475a7a' } } },
    dark: { gray: { anchors: { 'surface-0': '#08111f', 'surface-1': '#0d1829', 'surface-2': '#122033', 'surface-3': '#16263c', 'text-primary': '#e8f1ff', 'text-secondary': '#bcd0ec', 'text-muted': '#8fa6c8' } } },
  })
  expect(problems.filter((line: string) => line.startsWith("Desktop won't paint"))).toEqual([])
})

test('the look is set at start and its backdrop draws', async ($, on) => {
  const scenes: string[] = []
  on('session.usage', () => ({ value: { startedAt: 0, context: { window: 200000, tokens: 120000, percent: 60 }, rateLimits: [] } }))
  on('theme.set', (_, e) => {
    scenes.push(String((e as { backdrop?: { scene?: string } }).backdrop?.scene))
    return { value: { isDrawn: true as const, requestId: 'theme' } }
  })
  on('session.start', (_, e) => ({ cwd: e.cwd }))

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  expect(scenes).toEqual(['charge-3'])

  const ui = await $.ui.mount({
    plugin: 'electric-blue',
    surface: 'desktop',
    component: 'Backdrop',
    props: { scene: 'charge-3', plugin: 'electric-blue', glass: false },
  })
  expect(await ui.find({ type: 'Svg' })).toBeDefined()
  await ui.unmount()
})

test('the status line shows the charge gauge', async ($, on) => {
  on('state.get', () => ({ value: { value: 42, version: 1 } }))

  const ui = await $.ui.mount({
    plugin: 'electric-blue',
    surface: 'terminal',
    component: 'StatusLine',
    props: { text: null, isManaged: false, isWorking: false, maxRows: 5, columns: 80 },
  })
  expect(await ui.find({ type: 'Text', text: /42% charge/ })).toBeDefined()
  await ui.unmount()
})
