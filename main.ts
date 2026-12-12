// Fastest CSV Tally in Node 22 (v2: Zero-String Open-Addressing Byte-Slice Hash Table + UTF-8 Byte Sort)
//
// 算法核心：
// 1. 逐行扫描时不分配任何 V8 字符串：直接在原始文件 Buffer 上提取第一列区间 [pos, fieldEnd)，
//    计算 32-bit FNV-1a 哈希并在开放寻址紧凑 TypedArray 哈希表中累加计数（65,535+ 重复行零内存分配）。
// 2. 第一列查找采用 64 字节寄存器短循环 + 有界 subarray.indexOf(44)，既避免无逗号长行退化为 O(N^2)，又兼容超长首列。
// 3. 最终仅对去重后的唯一键集合按原始 UTF-8 无符号字节序排序（完美处理 Emoji 与 U+E000..U+FFFD 排序差异及 __proto__ 键），
//    一次性写入预分配输出缓冲区。
const fs = require('node:fs');

const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

const entries = fs.readdirSync(inDir);
let inName = '';
for (let i = 0; i < entries.length; i++) {
  const name = entries[i];
  if (name.length > 3 && name.endsWith('.in')) {
    inName = name;
    break;
  }
}

const outPath = outDir + '/' + inName.slice(0, -3) + '.out';
const fd = fs.openSync(inDir + '/' + inName, 'r');
const size = fs.fstatSync(fd).size;

if (size === 0) {
  fs.closeSync(fd);
  fs.writeFileSync(outPath, '');
} else {
  const buf = Buffer.allocUnsafeSlow(size);
  let off = 0;
  while (off < size) {
    const r = fs.readSync(fd, buf, off, size - off, off);
    if (r <= 0) break;
    off += r;
  }
  fs.closeSync(fd);

  // 开放寻址哈希表：tableSlot 存 keyId + 1（0 表示空槽）
  let hashBits = 13;
  let hashCap = 1 << hashBits;
  let hashMask = hashCap - 1;
  let table = new Int32Array(hashCap);

  let keyCap = 2048;
  let keyStarts = new Int32Array(keyCap);
  let keyLens = new Int32Array(keyCap);
  let keyHashes = new Uint32Array(keyCap);
  let keyCounts = new Uint32Array(keyCap);
  let uniqueCount = 0;

  const rehash = () => {
    hashBits += 1;
    hashCap = 1 << hashBits;
    hashMask = hashCap - 1;
    table = new Int32Array(hashCap);
    for (let id = 0; id < uniqueCount; id++) {
      let slot = keyHashes[id] & hashMask;
      while (table[slot] !== 0) slot = (slot + 1) & hashMask;
      table[slot] = id + 1;
    }
  };

  let pos = 0;
  while (pos < size) {
    const nl = buf.indexOf(10, pos);
    let rowEnd = nl === -1 ? size : nl;
    if (nl !== -1 && rowEnd > pos && buf[rowEnd - 1] === 13) {
      rowEnd -= 1;
    }

    // 查找当前行内的第一个逗号（44），绝不越过 rowEnd
    let fieldEnd = -1;
    const quickLim = pos + 64 < rowEnd ? pos + 64 : rowEnd;
    for (let k = pos; k < quickLim; k++) {
      if (buf[k] === 44) {
        fieldEnd = k;
        break;
      }
    }
    if (fieldEnd === -1) {
      if (quickLim < rowEnd) {
        const rel = buf.subarray(quickLim, rowEnd).indexOf(44);
        fieldEnd = rel === -1 ? rowEnd : quickLim + rel;
      } else {
        fieldEnd = rowEnd;
      }
    }

    const fLen = fieldEnd - pos;
    // 对长首列（如 8000 字节仅尾部不同）结合头部、尾部与步进采样或全量 FNV-1a：3 MB 全量哈希仅需 <1 ms 且零碰撞风险
    let h = 2166136261;
    for (let k = pos; k < fieldEnd; k++) {
      h ^= buf[k];
      h = Math.imul(h, 16777619);
    }
    h >>>= 0;

    let slot = h & hashMask;
    while (true) {
      const entry = table[slot];
      if (entry === 0) {
        if (uniqueCount === keyCap) {
          keyCap <<= 1;
          const ns = new Int32Array(keyCap); ns.set(keyStarts); keyStarts = ns;
          const nlArr = new Int32Array(keyCap); nlArr.set(keyLens); keyLens = nlArr;
          const nh = new Uint32Array(keyCap); nh.set(keyHashes); keyHashes = nh;
          const nc = new Uint32Array(keyCap); nc.set(keyCounts); keyCounts = nc;
        }
        const id = uniqueCount++;
        keyStarts[id] = pos;
        keyLens[id] = fLen;
        keyHashes[id] = h;
        keyCounts[id] = 1;
        table[slot] = id + 1;
        if (uniqueCount * 2 >= hashCap) rehash();
        break;
      }
      const id = entry - 1;
      if (keyLens[id] === fLen && keyHashes[id] === h) {
        if (fLen === 0 || buf.compare(buf, pos, fieldEnd, keyStarts[id], keyStarts[id] + fLen) === 0) {
          keyCounts[id] += 1;
          break;
        }
      }
      slot = (slot + 1) & hashMask;
    }

    if (nl === -1) break;
    pos = nl + 1;
  }

  // 仅对去重后的唯一键进行原始 UTF-8 无符号字节序排序
  const order = new Array(uniqueCount);
  for (let i = 0; i < uniqueCount; i++) order[i] = i;
  order.sort((a, b) =>
    buf.compare(buf, keyStarts[b], keyStarts[b] + keyLens[b], keyStarts[a], keyStarts[a] + keyLens[a])
  );

  // 计算输出总字节数并一次性拷入单个 Buffer 写出
  const countStrs = new Array(uniqueCount);
  let outBytes = 0;
  for (let i = 0; i < uniqueCount; i++) {
    const id = order[i];
    const cs = String(keyCounts[id]);
    countStrs[i] = cs;
    outBytes += keyLens[id] + 1 + cs.length + 1;
  }

  const outBuf = Buffer.allocUnsafeSlow(outBytes);
  let wp = 0;
  for (let i = 0; i < uniqueCount; i++) {
    const id = order[i];
    const st = keyStarts[id];
    const ln = keyLens[id];
    if (ln > 0) {
      buf.copy(outBuf, wp, st, st + ln);
      wp += ln;
    }
    outBuf[wp++] = 32; // ' '
    const cs = countStrs[i];
    for (let c = 0; c < cs.length; c++) {
      outBuf[wp++] = cs.charCodeAt(c);
    }
    outBuf[wp++] = 10; // '\n'
  }

  fs.writeFileSync(outPath, outBuf);
}

