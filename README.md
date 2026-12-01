# euclid

A Euclidean rhythm sequencer for Cécile: it spreads
`density` hits as evenly as possible over `steps` steps, and plays one step on every clock
pulse. E(3,8) is the Cuban tresillo, `x..x..x.`; E(5,8) the cinquillo, `x.xx.xx.`.
The patterns are Bjorklund's, in the rotation of Toussaint's paper
[*The Euclidean Algorithm Generates Traditional Musical Rhythms*](https://cgm.cs.mcgill.ca/~godfried/publications/banff.pdf).

```
#import @t4sty/cecile-euclid as euclid
oscillator @frequency=110 > gain:vca @gain=0 > out
clock @bpm=480 > euclid:kick @steps=16 @density=5 > ahr @release=0.1 > gain{ $:vca
```

## Inlets

| Name | What it does |
|------|--------------|
| `input` | The clock. Every rising edge (crossing 0.5) moves to the next step. |
| `reset` | A rising edge makes the next clock pulse play step 0. |
| `steps` | Length of the pattern, 1 to 32. |
| `density` | Hits in the pattern, 0 to `steps`. |
| `rotation` | Shifts the pattern later by this many steps: E(3,8) rotated by 1 is `.x..x..x`. Negative values shift it earlier. |
| `repeats` | How many steps each hit fills, 1 to `steps`: E(3,8) with 2 repeats is `xx.xx.xx`. Steps past the end of the pattern wrap around to its start. |

`steps`, `density`, `rotation` and `repeats` can be patched as well as turned. They're rounded to the
nearest integer and read on each clock edge, so modulating them never cuts a gate short.

## Outlets

All three outlets let the clock through (1 while it's high, 0 otherwise), so their gates
are as long as the clock's `pulseWidth`:

| Name | Open on |
|------|---------|
| `output` | the hits. |
| `inverted` | the rests. |
| `cycle` | the first step of each cycle, to sync or chain other sequencers. |

```
$euclid:kick } inverted > ahr
```

## Development

```
bun install
bun run dev       # rebuilds on change and serves the module on localhost, from port 5174
bun test          # the algorithm, and the built processor run as Cécile runs it
bun run build     # src/ → dist/processor.js, the single file Cécile loads
npm publish --access public   # typechecks, tests and builds first
```

With `bun run dev` running, `#import http://localhost:5174 as euclid` in Cécile loads the
local build; run the import again after a change to reload it. If 5174 is taken, e.g. by
another module's dev server, it picks the next free port and prints the `#import` to use
(`PORT=…` forces one).

`dist/` isn't committed: Cécile fetches modules from npm (through jsDelivr or unpkg), and
`prepublishOnly` builds it into the package.
