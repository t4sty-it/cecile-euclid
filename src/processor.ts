import { Euclid } from './euclid'

// Inputs: 0 clock, 1 reset. Outputs: 0 hits, 1 accented hits, 2 rests,
// 3 first step of each cycle (see the `cecile` field of package.json). The parameter descriptors
// come from the manifest: Cécile declares them.
class EuclidProcessor extends AudioWorkletProcessor {
  private euclid = new Euclid()

  process(inputs: Float32Array[][], outputs: Float32Array[][], parameters: Record<string, Float32Array>): boolean {
    const clock = inputs[0]?.[0]
    const reset = inputs[1]?.[0]
    const [out, acc, inv, cycle] = outputs
    const { steps, density, rotation, repeats, accents } = parameters
    const length = out?.[0]?.length ?? 128
    const step = this.euclid.step

    for (let i = 0; i < length; i++) {
      const high = this.euclid.tick(
        clock?.[i] ?? 0,
        reset?.[i] ?? 0,
        steps.length > 1 ? steps[i] : steps[0],
        density.length > 1 ? density[i] : density[0],
        rotation.length > 1 ? rotation[i] : rotation[0],
        repeats.length > 1 ? repeats[i] : repeats[0],
        accents.length > 1 ? accents[i] : accents[0],
      )

      write(out, i, high && step.active ? 1 : 0)
      write(inv, i, high && !step.active ? 1 : 0)
      write(cycle, i, high && step.first ? 1 : 0)
      write(acc, i, high && step.accent ? 1 : 0)
    }

    return true
  }
}

function write(output: Float32Array[] | undefined, i: number, value: number) {
  if (!output) return
  for (let ch = 0; ch < output.length; ch++) output[ch][i] = value
}

registerProcessor('euclid', EuclidProcessor)
