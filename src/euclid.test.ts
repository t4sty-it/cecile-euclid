import { describe, expect, test } from 'bun:test'
import { accent, bjorklund, Euclid, repeat } from './euclid'

const str = (p: boolean[]) => p.map(x => (x ? 'x' : '.')).join('')

describe('bjorklund', () => {
  // from Toussaint, "The Euclidean Algorithm Generates Traditional Musical Rhythms"
  const table: [number, number, string][] = [
    [2, 5, 'x.x..'],
    [3, 4, 'x.xx'],
    [3, 5, 'x.x.x'],
    [3, 7, 'x.x.x..'],
    [3, 8, 'x..x..x.'],
    [4, 7, 'x.x.x.x'],
    [4, 9, 'x.x.x.x..'],
    [4, 12, 'x..x..x..x..'],
    [5, 6, 'x.xxxx'],
    [5, 7, 'x.xx.xx'],
    [5, 8, 'x.xx.xx.'],
    [5, 9, 'x.x.x.x.x'],
    [5, 12, 'x..x.x..x.x.'],
    [5, 16, 'x..x..x..x..x...'],
    [7, 12, 'x.xx.x.xx.x.'],
    [7, 16, 'x..x.x.x..x.x.x.'],
    [9, 16, 'x.xx.x.x.xx.x.x.'],
    [13, 24, 'x.xx.x.x.x.x.xx.x.x.x.x.'],
  ]

  for (const [k, n, expected] of table) {
    test(`E(${k},${n})`, () => expect(str(bjorklund(n, k))).toBe(expected))
  }

  test('every pattern has n steps and k hits', () => {
    for (let n = 1; n <= 32; n++) {
      for (let k = 0; k <= n; k++) {
        const p = bjorklund(n, k)
        expect(p.length).toBe(n)
        expect(p.filter(Boolean).length).toBe(k)
      }
    }
  })
})

describe('repeat', () => {
  test('fills the steps after each hit', () => {
    expect(str(repeat(bjorklund(8, 3), 1))).toBe('x..x..x.')
    expect(str(repeat(bjorklund(8, 3), 2))).toBe('xx.xx.xx')
    expect(str(repeat(bjorklund(8, 3), 3))).toBe('xxxxxxxx')
    expect(str(repeat(bjorklund(16, 3), 3))).toBe('xxx..xxx..xxx...')
  })

  test('wraps around the end of the pattern', () => {
    expect(str(repeat(bjorklund(5, 2), 2))).toBe('xxxx.')
    expect(str(repeat([false, false, true], 2))).toBe('x.x')
  })
})

describe('accent', () => {
  test('spreads the accents over the hits', () => {
    expect(str(accent(bjorklund(8, 5), 0))).toBe('........')
    expect(str(accent(bjorklund(8, 5), 2))).toBe('x..x....')
    expect(str(accent(bjorklund(8, 5), 3))).toBe('x..x..x.')
    expect(str(accent(bjorklund(8, 5), 5))).toBe('x.xx.xx.')
    expect(str(accent(bjorklund(16, 4), 2))).toBe('x.......x.......')
  })
})

// one clock pulse per step: high for one sample, then low
function run(e: Euclid, pulses: number, steps: number, density: number, rotation = 0, repeats = 1, accents = 0) {
  let out = ''
  for (let i = 0; i < pulses; i++) {
    e.tick(1, 0, steps, density, rotation, repeats, accents)
    out += e.step.accent ? 'X' : e.step.active ? 'x' : '.'
    e.tick(0, 0, steps, density, rotation, repeats, accents)
  }
  return out
}

describe('Euclid', () => {
  test('steps on rising edges only', () => {
    const e = new Euclid()
    expect(e.tick(1, 0, 8, 3, 0)).toBe(true)
    expect(e.step.first).toBe(true)
    e.tick(1, 0, 8, 3, 0)
    e.tick(1, 0, 8, 3, 0)
    expect(e.step.first).toBe(true)
    expect(e.tick(0, 0, 8, 3, 0)).toBe(false)
    e.tick(1, 0, 8, 3, 0)
    expect(e.step.first).toBe(false)
  })

  test('loops the pattern', () => {
    expect(run(new Euclid(), 16, 8, 3)).toBe('x..x..x.x..x..x.')
  })

  test('rotation delays the pattern', () => {
    expect(run(new Euclid(), 8, 8, 3, 1)).toBe('.x..x..x')
    expect(run(new Euclid(), 8, 8, 3, -1)).toBe('..x..x.x')
    expect(run(new Euclid(), 8, 8, 3, 9)).toBe('.x..x..x')
  })

  test('repeats fill the steps after each hit, rotated with the pattern', () => {
    expect(run(new Euclid(), 8, 8, 3, 0, 2)).toBe('xx.xx.xx')
    expect(run(new Euclid(), 8, 8, 3, 1, 2)).toBe('xxx.xx.x')
    expect(run(new Euclid(), 8, 8, 3, 0, 0)).toBe('x..x..x.')
    expect(run(new Euclid(), 8, 8, 3, 0, 1.6)).toBe('xx.xx.xx')
    expect(run(new Euclid(), 8, 8, 3, 0, NaN)).toBe('x..x..x.')
  })

  test('accents the distributed hits, rotated with the pattern', () => {
    expect(run(new Euclid(), 8, 8, 5, 0, 1, 2)).toBe('X.xX.xx.')
    expect(run(new Euclid(), 8, 8, 5, 1, 1, 2)).toBe('.X.xX.xx')
    // the steps filled by repeats aren't accented
    expect(run(new Euclid(), 8, 8, 3, 0, 2, 1)).toBe('Xx.xx.xx')
    // clamped to the hits
    expect(run(new Euclid(), 8, 8, 3, 0, 1, 10)).toBe('X..X..X.')
    expect(run(new Euclid(), 8, 8, 3, 0, 1, NaN)).toBe('x..x..x.')
  })

  test('first marks the start of each cycle', () => {
    const e = new Euclid()
    let firsts = ''
    for (let i = 0; i < 10; i++) {
      e.tick(1, 0, 4, 1, 0)
      firsts += e.step.first ? '1' : '0'
      e.tick(0, 0, 4, 1, 0)
    }
    expect(firsts).toBe('1000100010')
  })

  test('reset makes the next clock play step 0', () => {
    const e = new Euclid()
    run(e, 3, 8, 3)
    e.tick(0, 1, 8, 3, 0)
    e.tick(0, 0, 8, 3, 0)
    expect(run(e, 4, 8, 3)).toBe('x..x')
  })

  test('reset and clock on the same sample play step 0', () => {
    const e = new Euclid()
    run(e, 3, 8, 3)
    e.tick(1, 1, 8, 3, 0)
    expect(e.step.first).toBe(true)
  })

  test('clamps and rounds params', () => {
    expect(run(new Euclid(), 4, 3.6, 10)).toBe('xxxx')
    expect(run(new Euclid(), 3, 0, 1)).toBe('xxx')
    expect(run(new Euclid(), 4, 4, -2)).toBe('....')
    expect(run(new Euclid(), 3, 100, 1)).toBe('x..')
    expect(run(new Euclid(), 3, NaN, NaN, NaN)).toBe('...')
  })

  test('shrinking the steps mid-pattern wraps around', () => {
    const e = new Euclid()
    run(e, 6, 8, 8)
    // position 5, now with 4 steps: next is (5 + 1) % 4 = 2, then 3, then 0
    let firsts = ''
    for (let i = 0; i < 3; i++) {
      e.tick(1, 0, 4, 1, 0)
      firsts += e.step.first ? '1' : '0'
      e.tick(0, 0, 4, 1, 0)
    }
    expect(firsts).toBe('001')
  })
})
