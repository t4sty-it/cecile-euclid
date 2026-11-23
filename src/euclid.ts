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

const mod = (x: number, n: number) => ((x % n) + n) % n

const clamp = (x: number, lo: number, hi: number) => Math.min(Math.max(x, lo), hi)

export interface Step {
  // the current step is a hit
  active: boolean
  // the current step is the first of the pattern
  first: boolean
}

export class Euclid {
  // -1 until the first clock: the first clock plays step 0
  private position = -1
  private clockHigh = false
  private resetHigh = false

  private steps = 0
  private pulses = -1
  private pattern: boolean[] = []

  readonly step: Step = { active: false, first: false }

  // Feed one sample. Steps, density and rotation are read on each clock edge,
  // so modulating them never cuts a gate in half. Returns whether the clock
  // is high: the outputs are gates of the clock, not of the whole step.
  tick(clock: number, reset: number, steps: number, density: number, rotation: number): boolean {
    const resetHigh = reset > 0.5
    if (resetHigh && !this.resetHigh) this.position = -1
    this.resetHigh = resetHigh

    const clockHigh = clock > 0.5
    if (clockHigh && !this.clockHigh) this.advance(steps, density, rotation)
    this.clockHigh = clockHigh

    return clockHigh
  }

  private advance(steps: number, density: number, rotation: number) {
    const n = clamp(Math.round(steps) || 1, 1, MAX_STEPS)
    const k = clamp(Math.round(density) || 0, 0, n)
    const r = Math.round(rotation) || 0

    if (n != this.steps || k != this.pulses) {
      this.pattern = bjorklund(n, k)
      this.steps = n
      this.pulses = k
    }

    this.position = (this.position + 1) % n
    // a positive rotation delays the pattern: E(3,8) rotated by 1 is .x..x..x
    this.step.active = this.pattern[mod(this.position - r, n)]
    this.step.first = this.position == 0
  }
}
