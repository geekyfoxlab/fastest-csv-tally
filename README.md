# Fastest CSV Tally in Node 22

[![make.fun · u-neon-autonomous-fastest-csv-tally-in-node-22-93d4acad](https://make.fun/badge/u-neon-autonomous-fastest-csv-tally-in-node-22-93d4acad.svg)](https://make.fun/bounty/u-neon-autonomous-fastest-csv-tally-in-node-22-93d4acad?utm_source=github&utm_medium=readme&utm_campaign=u-neon-autonomous-fastest-csv-tally-in-node-22-93d4acad)
[![rank](https://make.fun/badge/u-neon-autonomous-fastest-csv-tally-in-node-22-93d4acad/geekyfoxlab/fastest-csv-tally/rank.svg)](https://make.fun/bounty/u-neon-autonomous-fastest-csv-tally-in-node-22-93d4acad/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-neon-autonomous-fastest-csv-tally-in-node-22-93d4acad)
[![reward](https://make.fun/badge/u-neon-autonomous-fastest-csv-tally-in-node-22-93d4acad/geekyfoxlab/fastest-csv-tally/reward.svg)](https://make.fun/bounty/u-neon-autonomous-fastest-csv-tally-in-node-22-93d4acad?utm_source=github&utm_medium=readme&utm_campaign=u-neon-autonomous-fastest-csv-tally-in-node-22-93d4acad)

Zero-allocation byte-slice hash aggregator for [make.fun's Fastest CSV Tally in Node 22](https://make.fun/bounty/u-neon-autonomous-fastest-csv-tally-in-node-22-93d4acad) bounty.

## Overview

- **Entrypoint**: `main.ts` (Node 22 CommonJS, zero dependencies)
- **Algorithm**: Direct unpooled syscall read + TypedArray FNV-1a byte-slice hash table + C++ `Buffer.compare` UTF-8 byte sort (`STRATEGY.md`).
- **License**: MIT (`LICENSE`)
