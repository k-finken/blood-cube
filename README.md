# blood-cube

A 2×2 cube solved by a model checker, written in [Blood](https://blood-lang.org). The model claims that a scrambled cube can never be solved. The checker finds the shortest counterexample, which is the shortest solution.

**[Try it](https://blood-rubix-cube.kylefinken.com/)**. The checker runs in your browser.

[![The search spreading out one turn at a time](demo/preview.png)](demo/blood-cube.mp4)

There is no solver in this repo. [`src/cube.blood`](src/cube.blood) says how a cube turns, and [`src/impossible.blood`](src/impossible.blood) makes the claim:

```blood
if c == goal { broken.push(solved()) }
```

Blood's [`verify`](https://github.com/anomalyco/blood/tree/dev/pkg/verify) package explores positions breadth first until the claim breaks, then returns the shortest path there. For a cube, that path is the shortest solution.

```
positions: 3674160, none more than 11 turns from solved
scramble:  F R' U' R' U2 R' F U R' U R2
claim:     this cube can never be solved
refuted:   R2 U' R U' F' R U2 R U R F'
```

A half turn counts as one turn. This only works because a 2×2 is small: a 3×3 has 43 quintillion positions, far too many to check this way.

## Run it

Install [Blood](https://github.com/anomalyco/blood) 0.0.22, then:

```sh
blood run --release
blood test
```

The search uses about 1.3 GB of memory.

## The page and the video

The same Blood code, compiled to a 43 KB WebAssembly file, solves the cube and computes every position shown. JavaScript draws the frames. Each ring is one more turn from the scramble, and each dot stands for about 12 positions. The rings are drawn after the search finishes, so their speed isn't the search speed.

```sh
npm install
npm test
npm run video   # needs ffmpeg, writes out/blood-cube.mp4
npm run wasm    # rebuilds demo/cube.wasm, needs LLVM and lld
```
