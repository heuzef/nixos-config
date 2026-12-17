/** Context window fill, 0 to 100. */
export type Charge = number

declare module 'claude-code' {
  interface PluginState {
    'electric-blue': { charge: Charge }
  }
}
