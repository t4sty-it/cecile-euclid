// Pure sequencer logic, kept apart from the AudioWorkletProcessor so it can
// be tested without an audio thread.

export const MAX_STEPS = 32

// Bjorklund's algorithm: `pulses` hits spread as evenly as possible over
// `steps`, in the rotation of Toussaint's paper ("The Euclidean Algorithm
// Generates Traditional Musical Rhythms", 2005), e.g. E(3,8) = x..x..x.
export function bjorklund(steps: number, pulses: number): boolean[] {
  if (pulses <= 0) return Array(steps).fill(false)
  if (pulses >= steps) return Array(steps).fill(true)

  let a: boolean[][] = Array.from({ length: pulses }, () => [true])
  let b: boolean[][] = Array.from({ length: steps - pulses }, () => [false])

  // append the remainders to the groups until at most one remainder is left
  // (at least once: E(3,4) starts with a single remainder and is x.xx)
  do {
    const m = Math.min(a.length, b.length)
    const joined = a.slice(0, m).map((g, i) => g.concat(b[i]))
    b = a.length > m ? a.slice(m) : b.slice(m)
    a = joined
  } while (b.length > 1)

  return a.concat(b).flat()
}

// Extends every hit over the `repeats - 1` steps after it, wrapping around
// the end of the pattern: E(3,8) = x..x..x. with 2 repeats is xx.xx.xx
export function repeat(pattern: boolean[], repeats: number): boolean[] {
  const n = pattern.length
  const out = pattern.slice()
  pattern.forEach((hit, i) => {
    if (!hit) return
    for (let j = 1; j < repeats && j < n; j++) out[(i + j) % n] = true
  })
  return out
}

// Spreads `accents` as evenly as possible over the hits of `pattern`, with
// the same algorithm: E(5,8) = x.xx.xx. with 2 accents is accented on x..x....
export function accent(pattern: boolean[], accents: number): boolean[] {
  const hits = pattern.filter(Boolean).length
  const spread = bjorklund(hits, accents)
  let j = 0
  return pattern.map(hit => hit && spread[j++])
}

const mod = (x: number, n: number) => ((x % n) + n) % n

const clamp = (x: number, lo: number, hi: number) => Math.min(Math.max(x, lo), hi)

export interface Step {
  // the current step is a hit
  active: boolean
  // the current step is the first of the pattern
  first: boolean
  // the current step is an accented hit
  accent: boolean
}

export class Euclid {
  // -1 until the first clock: the first clock plays step 0
  private position = -1
  private clockHigh = false
  private resetHigh = false

  private steps = 0
  private pulses = -1
  private repeats = 0
  private accents = -1
  private pattern: boolean[] = []
  private accented: boolean[] = []

  readonly step: Step = { active: false, first: false, accent: false }

  // Feed one sample. Steps, density, rotation, repeats and accents are read on each clock edge,
  // so modulating them never cuts a gate in half. Returns whether the clock
  // is high: the outputs are gates of the clock, not of the whole step.
  tick(clock: number, reset: number, steps: number, density: number, rotation: number, repeats = 1, accents = 0): boolean {
    const resetHigh = reset > 0.5
    if (resetHigh && !this.resetHigh) this.position = -1
    this.resetHigh = resetHigh

    const clockHigh = clock > 0.5
    if (clockHigh && !this.clockHigh) this.advance(steps, density, rotation, repeats, accents)
    this.clockHigh = clockHigh

    return clockHigh
  }

  private advance(steps: number, density: number, rotation: number, repeats: number, accents: number) {
    const n = clamp(Math.round(steps) || 1, 1, MAX_STEPS)
    const k = clamp(Math.round(density) || 0, 0, n)
    const r = Math.round(rotation) || 0
    const m = clamp(Math.round(repeats) || 1, 1, n)
    const a = clamp(Math.round(accents) || 0, 0, k)

    if (n != this.steps || k != this.pulses || m != this.repeats || a != this.accents) {
      const hits = bjorklund(n, k)
      this.pattern = repeat(hits, m)
      // only the distributed hits are accented, not the steps that repeats fills
      this.accented = accent(hits, a)
      this.steps = n
      this.pulses = k
      this.repeats = m
      this.accents = a
    }

    this.position = (this.position + 1) % n
    // a positive rotation delays the pattern: E(3,8) rotated by 1 is .x..x..x
    const i = mod(this.position - r, n)
    this.step.active = this.pattern[i]
    this.step.accent = this.accented[i]
    this.step.first = this.position == 0
  }
}
