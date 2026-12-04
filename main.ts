// The World in One Picture — Friday 4 December 2026.
// A newspaper front page drawn entirely in code: a pure-Node PNG encoder
// (zlib deflate + hand-built PNG chunks) and a small 5x7 bitmap font
// embedded below. No network, no files read, no randomness, no clock:
// the same input always produces the same bytes.
import { mkdirSync, writeFileSync, chmodSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateSync } from "node:zlib";

const W = 1024;
const H = 1024;

// ---------- palette ----------
const PAPER = [247, 242, 231];
const INK = [24, 24, 28];
const NAVY = [18, 38, 74];
const RED = [178, 34, 34];
const SAFFRON = [255, 214, 140];
const SKY = [176, 216, 240];
const SAND = [238, 214, 170];
const TEAL = [36, 130, 128];
const LIGHT = [255, 255, 255];
const GREY = [90, 90, 96];
const GOLD = [232, 178, 44];

// ---------- framebuffer ----------
const px = new Uint8Array(W * H * 3);
function fillAll(c: number[]): void {
  for (let i = 0; i < W * H; i++) {
    px[i * 3] = c[0]; px[i * 3 + 1] = c[1]; px[i * 3 + 2] = c[2];
  }
}
function setPix(x: number, y: number, c: number[]): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2];
}
function fillRect(x: number, y: number, w: number, h: number, c: number[]): void {
  const x0 = Math.max(0, x), y0 = Math.max(0, y);
  const x1 = Math.min(W, x + w), y1 = Math.min(H, y + h);
  for (let yy = y0; yy < y1; yy++) {
    for (let xx = x0; xx < x1; xx++) setPix(xx, yy, c);
  }
}
function frameRect(x: number, y: number, w: number, h: number, c: number[], t: number): void {
  fillRect(x, y, w, t, c);
  fillRect(x, y + h - t, w, t, c);
  fillRect(x, y, t, h, c);
  fillRect(x + w - t, y, t, h, c);
}
function hline(x0: number, x1: number, y: number, c: number[], t = 1): void {
  fillRect(x0, y, x1 - x0, t, c);
}
function vline(x: number, y0: number, y1: number, c: number[], t = 1): void {
  fillRect(x, y0, t, y1 - y0, c);
}
function disc(cx: number, cy: number, r: number, c: number[]): void {
  for (let y = -r; y <= r; y++) {
    for (let x = -r; x <= r; x++) {
      if (x * x + y * y <= r * r) setPix(cx + x, cy + y, c);
    }
  }
}
function tri(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, c: number[]): void {
  const minX = Math.max(0, Math.min(x0, x1, x2)), maxX = Math.min(W - 1, Math.max(x0, x1, x2));
  const minY = Math.max(0, Math.min(y0, y1, y2)), maxY = Math.min(H - 1, Math.max(y0, y1, y2));
  const d = (x1 - x0) * (y2 - y0) - (y1 - y0) * (x2 - x0);
  if (d === 0) return;
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const a = ((x1 - x) * (y2 - y) - (y1 - y) * (x2 - x)) / d;
      const b = ((x2 - x) * (y0 - y) - (y2 - y) * (x0 - x)) / d;
      const g = 1 - a - b;
      if (a >= 0 && b >= 0 && g >= 0) setPix(x, y, c);
    }
  }
}
// A jagged crack: a chain of short segments across a band.
function crack(x0: number, y: number, x1: number, c: number[]): void {
  let x = x0, yy = y;
  const steps = 14;
  const dx = (x1 - x0) / steps;
  for (let s = 0; s < steps; s++) {
    const nx = Math.round(x + dx);
    const ny = yy + ((s % 3) - 1) * 7;
    const n = Math.max(Math.abs(nx - x), Math.abs(ny - yy));
    for (let i = 0; i <= n; i++) {
      const qx = Math.round(x + ((nx - x) * i) / n);
      const qy = Math.round(yy + ((ny - yy) * i) / n);
      fillRect(qx - 2, qy - 2, 5, 5, c);
    }
    x = nx; yy = ny;
  }
}

// ---------- 5x7 bitmap font (own patterns, uppercase + digits + punctuation) ----------
const FONT: Record<string, string[]> = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01111"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  J: ["00111", "00010", "00010", "00010", "00010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "3": ["11111", "00010", "00100", "00010", "00001", "10001", "01110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
  "-": ["00000", "00000", "00000", "01110", "00000", "00000", "00000"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  ",": ["00000", "00000", "00000", "00000", "01100", "00100", "01000"],
  "'": ["00100", "00100", "01000", "00000", "00000", "00000", "00000"],
  ":": ["00000", "01100", "01100", "00000", "01100", "01100", "00000"],
  ";": ["00000", "01100", "01100", "00000", "01100", "00100", "01000"],
  "+": ["00000", "00100", "00100", "01110", "00100", "00100", "00000"],
  "$": ["00100", "01111", "10100", "01110", "00101", "11110", "00100"],
  "%": ["11001", "10010", "00100", "01000", "01001", "10011", "00000"],
  "&": ["01100", "10010", "10100", "01000", "10101", "10010", "01101"],
  "/": ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
  "(": ["00010", "00100", "01000", "01000", "01000", "00100", "00010"],
  ")": ["01000", "00100", "00010", "00010", "00010", "00100", "01000"],
  "?": ["01110", "10001", "00001", "00110", "00100", "00000", "00100"],
  "!": ["00100", "00100", "00100", "00100", "00100", "00000", "00100"],
  "|": ["00100", "00100", "00100", "00100", "00100", "00100", "00100"],
};
const BLANK = ["00000", "00000", "00000", "00000", "00000", "00000", "00000"];

function textWidth(s: string, scale: number): number {
  return s.length * 6 * scale - scale;
}
function drawChar(ch: string, x: number, y: number, scale: number, c: number[]): void {
  const g = FONT[ch] ?? BLANK;
  for (let r = 0; r < 7; r++) {
    for (let col = 0; col < 5; col++) {
      if (g[r][col] === "1") fillRect(x + col * scale, y + r * scale, scale, scale, c);
    }
  }
}
function drawText(s: string, x: number, y: number, scale: number, c: number[]): void {
  for (let i = 0; i < s.length; i++) drawChar(s[i], x + i * 6 * scale, y, scale, c);
}
function drawCentred(s: string, cx: number, y: number, scale: number, c: number[]): void {
  drawText(s, cx - Math.floor(textWidth(s, scale) / 2), y, scale, c);
}
// Greedy word wrap; returns the y just below the last line drawn.
function drawWrapped(s: string, x: number, y: number, maxW: number, scale: number, c: number[], gap: number): number {
  const words = s.split(" ");
  let line = "";
  let yy = y;
  for (const w of words) {
    const trial = line === "" ? w : line + " " + w;
    if (textWidth(trial, scale) <= maxW || line === "") {
      line = trial;
    } else {
      drawText(line, x, yy, scale, c);
      yy += 7 * scale + gap;
      line = w;
    }
  }
  if (line !== "") drawText(line, x, yy, scale, c);
  return yy + 7 * scale;
}

// ---------- PNG encoder (filter 0, zlib deflate, CRC32) ----------
const CRC_TABLE: number[] = [];
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE[n] = c >>> 0;
}
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "ascii");
  data.copy(out, 8);
  const crc = crc32(Buffer.concat([Buffer.from(type, "ascii"), data]));
  out.writeUInt32BE(crc, 8 + data.length);
  return out;
}
function encodePNG(): Buffer {
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0;
    raw.set(px.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([sig, chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
}

// ---------- the front page ----------
function drawPage(): void {
  fillAll(PAPER);

  // Masthead
  drawCentred("THE WORLD IN ONE PICTURE", 512, 16, 6, INK);
  drawCentred("FRIDAY 4 DECEMBER 2026", 512, 70, 4, RED);
  fillRect(20, 112, 984, 4, RED);
  fillRect(20, 120, 984, 3, NAVY);
  drawCentred("FIVE STORIES FROM AROUND THE WORLD - IN ONE PAGE", 512, 130, 2, GREY);

  // ---- Lead panel: India ----
  fillRect(20, 154, 984, 246, [255, 236, 196]);
  frameRect(20, 154, 984, 246, NAVY, 3);
  // Scene: parliament building under a pale sky.
  fillRect(23, 157, 978, 72, SKY);
  disc(120, 190, 26, GOLD);
  fillRect(23, 212, 978, 17, SAND);
  fillRect(392, 196, 240, 33, NAVY);
  disc(512, 196, 34, NAVY);
  fillRect(508, 152, 8, 14, NAVY);
  tri(512, 138, 500, 152, 524, 152, RED);
  for (let i = 0; i < 6; i++) fillRect(404 + i * 38, 204, 12, 25, LIGHT);
  fillRect(392, 190, 240, 6, LIGHT);
  drawText("INDIA PASSES WOMEN'S", 40, 242, 4, INK);
  drawText("RESERVATION BILLS", 40, 276, 4, INK);
  drawText("RAJYA SABHA VOTES 177-65", 40, 322, 3, RED);
  drawText("DELIMITATION BILLS ALSO PASS", 40, 352, 3, INK);

  // ---- Row 2: Turkey (left) and Climate (right) ----
  // Turkey
  fillRect(20, 414, 482, 230, LIGHT);
  frameRect(20, 414, 482, 230, INK, 3);
  fillRect(23, 417, 476, 76, [214, 226, 232]);
  fillRect(60, 448, 70, 45, [120, 120, 126]);
  fillRect(150, 438, 80, 55, [140, 140, 146]);
  fillRect(260, 452, 64, 41, [120, 120, 126]);
  fillRect(360, 442, 76, 51, [140, 140, 146]);
  fillRect(23, 478, 476, 15, [178, 138, 96]);
  crack(30, 485, 490, INK);
  drawText("5.5 QUAKE HITS", 40, 508, 3, INK);
  drawText("CORUM, TURKEY", 40, 542, 3, INK);
  drawText("MAGNITUDE 5.5 EARTHQUAKE", 40, 586, 2, GREY);
  drawText("STRIKES CORUM PROVINCE", 40, 608, 2, GREY);
  // Climate
  fillRect(522, 414, 482, 230, LIGHT);
  frameRect(522, 414, 482, 230, INK, 3);
  fillRect(525, 417, 476, 76, SKY);
  disc(930, 452, 28, GOLD);
  fillRect(525, 470, 476, 23, TEAL);
  fillRect(545, 458, 120, 12, [255, 255, 255]);
  fillRect(700, 462, 140, 12, [255, 255, 255]);
  fillRect(860, 456, 120, 12, [255, 255, 255]);
  drawText("STRONGEST EL NINO", 542, 508, 3, INK);
  drawText("EVER SET TO PEAK", 542, 542, 3, INK);
  drawText("UN: PEAK DUE DEC-JAN", 542, 586, 2, GREY);
  drawText("STRONGEST EVER RECORDED", 542, 608, 2, GREY);

  // ---- Row 3: USA / Tech (left) and Science (right) ----
  // Nvidia / Senate
  fillRect(20, 658, 482, 210, LIGHT);
  frameRect(20, 658, 482, 210, INK, 3);
  fillRect(23, 661, 476, 66, NAVY);
  disc(130, 706, 30, LIGHT);
  fillRect(100, 706, 60, 21, LIGHT);
  for (let i = 0; i < 4; i++) fillRect(108 + i * 14, 712, 6, 15, NAVY);
  fillRect(330, 688, 110, 34, GOLD);
  fillRect(330, 688, 110, 8, INK);
  for (let i = 0; i < 4; i++) fillRect(342 + i * 24, 680, 6, 8, INK);
  for (let i = 0; i < 4; i++) fillRect(342 + i * 24, 722, 6, 8, INK);
  drawText("NVIDIA CHIEF GRILLED", 40, 742, 3, INK);
  drawText("BY US SENATE", 40, 776, 3, INK);
  drawText("JENSEN HUANG FACES", 40, 820, 2, GREY);
  drawText("SENATE QUESTIONS", 40, 842, 2, GREY);
  // Riemann prize
  fillRect(522, 658, 482, 210, LIGHT);
  frameRect(522, 658, 482, 210, INK, 3);
  fillRect(525, 661, 476, 66, [232, 232, 246]);
  disc(640, 694, 26, GOLD);
  drawText("?", 632, 676, 3, INK);
  fillRect(720, 676, 150, 10, LIGHT);
  fillRect(720, 694, 190, 10, LIGHT);
  fillRect(720, 712, 120, 10, LIGHT);
  frameRect(720, 676, 150, 10, INK, 1);
  frameRect(720, 694, 190, 10, INK, 1);
  frameRect(720, 712, 120, 10, INK, 1);
  drawText("AI-AIDED RIEMANN PROOF", 542, 742, 3, INK);
  drawText("PUTS $1M PRIZE IN PLAY", 542, 776, 3, INK);
  drawText("CLAY INSTITUTE WEIGHS", 542, 820, 2, GREY);
  drawText("THE $1M PRIZE QUESTION", 542, 842, 2, GREY);

  // ---- Bottom strip: also today ----
  fillRect(20, 882, 984, 122, NAVY);
  frameRect(20, 882, 984, 122, INK, 3);
  drawText("ALSO TODAY: UAE QUITS SUDAN QUAD", 40, 900, 3, GOLD);
  drawText("UN SEEKS $2.8BN TO FIGHT HUNGER IN HORN OF AFRICA", 40, 934, 3, LIGHT);
  drawText("GUKESH DRAWS GAME 7 IN WORLD CHESS CHAMPIONSHIP", 40, 968, 3, LIGHT);
}

// ---------- main ----------
function main(): void {
  const outDir = process.env.MAKEFUN_OUTPUT_DIR;
  if (!outDir) throw new Error("MAKEFUN_OUTPUT_DIR is not set");
  const here = dirname(fileURLToPath(import.meta.url));
  void here;
  drawPage();
  const png = encodePNG();
  mkdirSync(outDir, { recursive: true });
  const outPath = join(outDir, "entry.png");
  writeFileSync(outPath, png);
  try { chmodSync(outPath, 0o644); } catch { /* file chmod is best-effort only */ }
}

main();
