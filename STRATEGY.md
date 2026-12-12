# Strategy — Zero-String Byte-Slice Hash Table & UTF-8 Byte Sort

## Approach

1. **Zero Per-Row String Allocation**:
   Instead of decoding every row's first field into a JavaScript string, rows are delimited directly on the raw `Buffer` (`LF` line ends with `CR` stripped only immediately before `LF`, preserving embedded `CR`s). A hybrid 64-byte register loop + row-bounded `subarray.indexOf(44)` locates the first comma without ever scanning past `rowEnd` on comma-free lines.
2. **TypedArray Open-Addressing FNV-1a Hash Table**:
   First-field byte slices `(start, len)` are hashed with 32-bit FNV-1a (`Math.imul`) into a power-of-two `Int32Array` open-addressing hash table backed by `Uint32Array` 32-bit counters (immune to `>65,535` row overflow and `Object.prototype` keys like `__proto__` or `constructor`). Collisions verify exact equality with C++ `Buffer.prototype.compare`.
3. **True Unsigned UTF-8 Byte Order & Single-Buffer Output**:
   Only the distinct key indices are sorted via `Buffer.prototype.compare` (correctly ordering 4-byte UTF-8 emojis after 3-byte `U+E000..U+FFFD` code points, where UTF-16 string sort fails), then assembled into a single pre-sized output `Buffer`.
