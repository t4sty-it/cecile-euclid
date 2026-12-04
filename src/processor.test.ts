import { beforeAll, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

// Runs the built bundle the way Cécile does: as plain source, in a scope that
// provides AudioWorkletProcessor and registerProcessor.

type Processor = { process(i: Float32Array[][], o: Float32Array[][], p: Record<string, Float32Array>): boolean }
let Ctor: new () => Processor
let name = ''

beforeAll(async () => {
  await Bun.$`bun run build`.cwd(join(import.meta.dir, '..')).quiet()
  const source = readFileSync(join(import.meta.dir, '../dist/processor.js'), 'utf8')
  expect(source).not.toMatch(/^\s*(import|export)\b/m)
  new Function('AudioWorkletProcessor', 'registerProcessor', source)(
    class {},
    (n: string, C: typeof Ctor) => { name = n; Ctor = C },
  )
})

const BLOCK = 128

function block(clock: number[], reset: number[] = []) {
  const pad = (xs: number[]) => Float32Array.from({ length: BLOCK }, (_, i) => xs[i] ?? 0)
  const outputs = [0, 1, 2, 3].map(() => [new Float32Array(BLOCK), new Float32Array(BLOCK)])
  return { inputs: [[pad(clock)], [pad(reset)]], outputs }
}

const params = (steps: number, density: number, rotation: number, repeats = 1, accents = 0) => ({
  steps: Float32Array.of(steps),
  density: Float32Array.of(density),
  rotation: Float32Array.of(rotation),
  repeats: Float32Array.of(repeats),
  accents: Float32Array.of(accents),
})

test('registers under the manifest name', () => {
  const manifest = JSON.parse(readFileSync(join(import.meta.dir, '../package.json'), 'utf8')).cecile
  expect(name).toBe(manifest.processor)
})

test('gates the clock on hits, rests and cycle starts', () => {
  const p = new Ctor()
  // 8 clock pulses, each 2 samples high and 2 low
  const clock = Array.from({ length: 32 }, (_, i) => (i % 4 < 2 ? 1 : 0))
  const { inputs, outputs } = block(clock)
  expect(p.process(inputs, outputs, params(4, 1, 0))).toBe(true)

  const read = (o: number) => Array.from({ length: 8 }, (_, s) => outputs[o][0][s * 4]).join('')
  expect(read(0)).toBe('10001000')
  expect(read(2)).toBe('01110111')
  expect(read(3)).toBe('10001000')
  // follows the clock's pulse width, on every channel
  expect(Array.from(outputs[0][1].slice(0, 4))).toEqual([1, 1, 0, 0])
})

test('keeps its position across blocks and resets', () => {
  const p = new Ctor()
  const hits: number[] = []
  const step = (reset = 0) => {
    const { inputs, outputs } = block([1], [reset])
    p.process(inputs, outputs, params(3, 1, 0))
    hits.push(outputs[0][0][0])
  }
  step(); step(); step(); step(); step(1); step()
  expect(hits).toEqual([1, 0, 0, 1, 1, 0])
})

test('survives a disconnected clock', () => {
  const p = new Ctor()
  const outputs = [0, 1, 2, 3].map(() => [new Float32Array(BLOCK)])
  expect(p.process([[], []], outputs, params(8, 3, 0))).toBe(true)
  expect(outputs[0][0].every(x => x == 0)).toBe(true)
})

test('fills the steps after each hit with repeats', () => {
  const p = new Ctor()
  const clock = Array.from({ length: 32 }, (_, i) => (i % 4 < 2 ? 1 : 0))
  const { inputs, outputs } = block(clock)
  p.process(inputs, outputs, params(8, 3, 0, 2))
  expect(Array.from({ length: 8 }, (_, s) => outputs[0][0][s * 4]).join('')).toBe('11011011')
})

test('gates the clock on accented hits', () => {
  const p = new Ctor()
  const clock = Array.from({ length: 32 }, (_, i) => (i % 4 < 2 ? 1 : 0))
  const { inputs, outputs } = block(clock)
  p.process(inputs, outputs, params(8, 5, 0, 1, 2))
  const read = (o: number) => Array.from({ length: 8 }, (_, s) => outputs[o][0][s * 4]).join('')
  expect(read(0)).toBe('10110110')
  expect(read(1)).toBe('10010000')
  expect(Array.from(outputs[1][1].slice(0, 4))).toEqual([1, 1, 0, 0])
})
