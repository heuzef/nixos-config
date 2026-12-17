// Electric Blue: a warm high-tech blue look whose electricity grows as the
// context window fills.
//
// - Desktop and mobile apps: a blue palette and an animated circuit backdrop,
//   redrawn with more lightning at each charge level (0 to 5).
// - Terminal (fullscreen layout): sparks and strikes drawn under the interface.
// - Terminal status line: a charge gauge in the same colors.
import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, ThemeResult, ThemeSetArgs } from 'claude-code'

import { makeColors } from './make-colors.js'
import { buildScene, levelOf } from './scene'

const PLUGIN = 'electric-blue'
const charge = atom({ plugin: 'electric-blue', key: 'charge' } as const, 0)

const { theme, problems } = makeColors({
  label: 'Electric Blue',
  roles: { accent: '#2f8cff', danger: '#ff5a6e', success: '#35c98f', warning: '#ffad42', pro: '#8b7bff' },
  light: {
    gray: {
      anchors: {
        'surface-0': '#e4ecf7',
        'surface-1': '#ebf1fa',
        'surface-2': '#f4f7fc',
        'text-primary': '#0c1830',
        'text-secondary': '#2b3d5c',
        'text-muted': '#475a7a',
      },
    },
  },
  dark: {
    gray: {
      anchors: {
        'surface-0': '#08111f',
        'surface-1': '#0d1829',
        'surface-2': '#122033',
        'surface-3': '#16263c',
        'text-primary': '#e8f1ff',
        'text-secondary': '#bcd0ec',
        'text-muted': '#8fa6c8',
      },
    },
  },
})

const look = (level: number): ThemeSetArgs => ({
  colors: theme,
  backdrop: { scene: `charge-${level}` },
})

// A gauge color for each charge level: cool blue, cyan, white-hot, then warm amber.
const GAUGE = ['#2f8cff', '#3ba7ff', '#5ec8ff', '#a9e4ff', '#ffc27a', '#ff9f45']

// The level the look was last set for; starts over at each (re)load.
let shownLevel = -1

async function applyLook($: EngineInterface, percent: number, force = false): Promise<ThemeResult | undefined> {
  const level = levelOf(percent)

  if (level === shownLevel && !force) {
    return undefined
  }
  shownLevel = level

  try {
    return await $.theme.set(look(level))
  } catch (error) {
    $.ui.log(`electric-blue: ${String(error)}`)

    return undefined
  }
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const unpainted = problems.find(line => line.startsWith("Desktop won't paint"))

    if (unpainted !== undefined) {
      $.ui.log(unpainted)
    }
    const percent = (await $.session.usage()).context.percent ?? 0
    await update($, charge, () => percent)
    await applyLook($, percent)
    await $.command.register({
      name: 'electric-blue',
      description: 'Re-apply the Electric Blue look and show the current charge',
    })

    return next(e)
  })

  // A desktop or mobile client joining later (Remote Control, the app opening
  // the session) gets the look sent again, so it draws there too.
  on('session.attach', async ($, e, next) => {
    const joined = await next(e)

    if (e.surface === 'desktop' || e.surface === 'mobile') {
      await applyLook($, await read($, charge), true)
    }

    return joined
  })

  on('command.run', { command: 'electric-blue' }, async $ => {
    const percent = await read($, charge)
    const set = await applyLook($, percent, true)
    const surfaces = (await $.session.surfaces()).join(', ') || 'none'
    const drawn =
      set === undefined ? 'the theme was refused (see the debug log)'
      : set.isDrawn ? 'theme sent to a drawing client'
      : `not drawn: ${set.reason}`

    return { text: `⚡ Charge ${Math.round(percent)}% (level ${levelOf(percent)}/5). Surfaces: ${surfaces}. ${drawn}.` }
  })

  // Pushed whenever the context fill moves; compaction brings it back down.
  on('session.measure', async ($, e, next) => {
    if (e.changed.includes('context')) {
      const percent = e.context.percent ?? 0
      await update($, charge, () => percent)
      await applyLook($, percent)
    }

    return next(e)
  })

  on('ui.render', { component: 'Backdrop' }, ($, e, next) => {
    if (e.surface !== 'desktop' && e.surface !== 'mobile') {
      return next(e)
    }
    const match = /^charge-(\d)$/.exec(e.props.scene)

    if (e.props.plugin !== PLUGIN || match === null) {
      return next(e)
    }
    const { Svg } = $.ui.resolve(e)
    const level = Number(match[1])

    return <Svg source={buildScene(level)} alt={`Blue circuit board with electric arcs, charge level ${level} of 5`} />
  })

  on('ui.render', { component: 'Underlay' }, async ($, e, next) => {
    if (e.surface !== 'terminal' || e.plugin !== PLUGIN) {
      return next(e)
    }
    const { Client } = $.ui.resolve(e)
    const percent = await read($, charge)

    return (
      <Client
        key="storm"
        module="./storm.tsx"
        props={{ charge: percent, isWorking: e.props.isWorking }}
        width={e.props.columns}
        height={e.props.rows}
      />
    )
  })

  on('ui.render', { component: 'StatusLine' }, async ($, e, next) => {
    const percent = Math.round(await read($, charge))
    const level = levelOf(percent)

    if (e.surface !== 'terminal') {
      return next(e)
    }
    // The person's own status line command, and other mods, keep their rows above the gauge.
    const beneath = await next(e)
    const { Box, Text } = $.ui.resolve(e)
    const width = 12
    const filled = Math.round((percent / 100) * width)
    const color = GAUGE[level] ?? '#5ec8ff'

    return (
      <Box flexDirection="column">
        {beneath}
        <Box>
          <Text color={color}>{'⚡ '}</Text>
          <Text color={color}>{'▰'.repeat(filled)}</Text>
          <Text color="#1d4685">{'▱'.repeat(width - filled)}</Text>
          <Text color="#8fa6c8">{` ${percent}% charge`}</Text>
        </Box>
      </Box>
    )
  })
}
