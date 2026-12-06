// THE WORLD — Saturday, 5 December 2026.
// A one-image front page summing up the day's world news.
// Node 22 stdlib only. No network. Deterministic: two runs write identical bytes.
// Writes /output/entry.png (1024x1024 PNG) and /output/dossier.json.

import * as fs from "node:fs";
import * as path from "node:path";
import * as zlib from "node:zlib";

const W = 1024;
const H = 1024;

// ---------------------------------------------------------------- palette
const PAPER = [246, 241, 227];
const INK = [23, 21, 15];
const INK_SOFT = [64, 60, 48];
const RED = [158, 27, 27];
const BLUE = [31, 78, 121];
const SEA = [38, 96, 128];
const SEA_DARK = [24, 66, 92];
const SKY = [191, 217, 232];
const SKY_PALE = [214, 231, 240];
const GOLD = [201, 162, 39];
const SAND = [217, 200, 154];
const GREY = [120, 116, 104];
const WHITE = [255, 255, 255];
const DARK = [30, 30, 34];
const ORANGE = [214, 106, 32];
const SMOKE = [150, 148, 140];

// ---------------------------------------------------------------- framebuffer
const fb = new Uint8Array(W * H * 3);
function px(x: number, y: number, c: number[]): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  fb[i] = c[0]; fb[i + 1] = c[1]; fb[i + 2] = c[2];
}
function rect(x: number, y: number, w: number, h: number, c: number[]): void {
  const x0 = Math.max(0, Math.floor(x)), y0 = Math.max(0, Math.floor(y));
  const x1 = Math.min(W, Math.ceil(x + w)), y1 = Math.min(H, Math.ceil(y + h));
  for (let yy = y0; yy < y1; yy++) {
    for (let xx = x0; xx < x1; xx++) px(xx, yy, c);
  }
}
function hline(x: number, y: number, w: number, c: number[], t = 1): void {
  rect(x, y, w, t, c);
}
function vline(x: number, y: number, h: number, c: number[], t = 1): void {
  rect(x, y, t, h, c);
}
function line(x0: number, y0: number, x1: number, y1: number, c: number[]): void {
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy, x = x0, y = y0;
  for (;;) {
    px(x, y, c);
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x += sx; }
    if (e2 <= dx) { err += dx; y += sy; }
  }
}
function circle(cx: number, cy: number, r: number, c: number[]): void {
  for (let y = -r; y <= r; y++) {
    const half = Math.floor(Math.sqrt(r * r - y * y));
    for (let x = -half; x <= half; x++) px(cx + x, cy + y, c);
  }
}
function ring(cx: number, cy: number, r: number, c: number[], t = 2): void {
  for (let a = 0; a < 360; a += 1) {
    const rad = (a * Math.PI) / 180;
    for (let k = 0; k < t; k++) {
      px(Math.round(cx + (r + k) * Math.cos(rad)), Math.round(cy + (r + k) * Math.sin(rad)), c);
    }
  }
}
function triangle(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, c: number[]): void {
  const minY = Math.min(y0, y1, y2), maxY = Math.max(y0, y1, y2);
  for (let y = minY; y <= maxY; y++) {
    const xs: number[] = [];
    const edges: [number, number, number, number][] = [[x0, y0, x1, y1], [x1, y1, x2, y2], [x2, y2, x0, y0]];
    for (const [ax, ay, bx, by] of edges) {
      if ((ay <= y && by > y) || (by <= y && ay > y)) {
        xs.push(Math.round(ax + ((y - ay) / (by - ay)) * (bx - ax)));
      }
    }
    if (xs.length >= 2) {
      const a = Math.min(...xs), b = Math.max(...xs);
      for (let x = a; x <= b; x++) px(x, y, c);
    }
  }
}

// ---------------------------------------------------------------- 5x7 font
// Each glyph: 7 rows of 5 bits, "1" = ink.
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
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  ",": ["00000", "00000", "00000", "00000", "01100", "00100", "01000"],
  "'": ["00100", "00100", "01000", "00000", "00000", "00000", "00000"],
  ":": ["00000", "01100", "01100", "00000", "01100", "01100", "00000"],
  ";": ["00000", "01100", "01100", "00000", "01100", "00100", "01000"],
  "!": ["00100", "00100", "00100", "00100", "00100", "00000", "00100"],
  "?": ["01110", "10001", "00001", "00110", "00100", "00000", "00100"],
  "-": ["00000", "00000", "00000", "01110", "00000", "00000", "00000"],
  "%": ["11001", "11010", "00010", "00100", "01000", "01011", "10011"],
  $: ["00100", "01111", "10100", "01110", "00101", "11110", "00100"],
  "/": ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
  "(": ["00010", "00100", "01000", "01000", "01000", "00100", "00010"],
  ")": ["01000", "00100", "00010", "00010", "00010", "00100", "01000"],
  "&": ["01100", "10010", "10100", "01000", "10101", "10010", "01101"],
  "+": ["00000", "00100", "00100", "11111", "00100", "00100", "00000"],
  "=": ["00000", "00000", "11111", "00000", "11111", "00000", "00000"],
  "#": ["01010", "01010", "11111", "01010", "11111", "01010", "01010"],
  "*": ["00000", "10101", "01110", "11111", "01110", "10101", "00000"],
  ">": ["10000", "01000", "00100", "00010", "00100", "01000", "10000"],
  _: ["00000", "00000", "00000", "00000", "00000", "00000", "11111"],
};

function textWidth(s: string, scale: number): number {
  return s.length * 6 * scale - scale;
}
function drawChar(ch: string, x: number, y: number, scale: number, c: number[]): void {
  const g = FONT[ch] ?? FONT[" "];
  for (let r = 0; r < 7; r++) {
    for (let col = 0; col < 5; col++) {
      if (g[r][col] === "1") rect(x + col * scale, y + r * scale, scale, scale, c);
    }
  }
}
function drawText(s: string, x: number, y: number, scale: number, c: number[], bold = false): void {
  const up = s.toUpperCase().replace(/’/g, "'").replace(/—|–/g, "-");
  let cx = x;
  for (const ch of up) {
    drawChar(ch, cx, y, scale, c);
    if (bold) drawChar(ch, cx + Math.max(1, Math.floor(scale / 4)), y, scale, c);
    cx += 6 * scale;
  }
}
function drawTextCenter(s: string, cx: number, y: number, scale: number, c: number[], bold = false): void {
  drawText(s, cx - Math.floor(textWidth(s.toUpperCase(), scale) / 2), y, scale, c, bold);
}
function drawTextRight(s: string, rx: number, y: number, scale: number, c: number[], bold = false): void {
  drawText(s, rx - textWidth(s.toUpperCase(), scale), y, scale, c, bold);
}
function wrap(text: string, maxW: number, scale: number): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const trial = cur ? cur + " " + w : w;
    if (textWidth(trial, scale) <= maxW) cur = trial;
    else {
      if (cur) lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

// ---------------------------------------------------------------- PNG encoder
const CRC_TABLE: number[] = (() => {
  const t: number[] = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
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
  out.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, "ascii"), data])), 8 + data.length);
  return out;
}
function encodePNG(): Buffer {
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0;
    raw.set(fb.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// ---------------------------------------------------------------- scenes
function sceneLead(x: number, y: number, w: number, h: number): void {
  // Strait of Hormuz at dawn: sky, sun, sea, tanker with smoke, jet overhead.
  rect(x, y, w, h, SKY_PALE);
  rect(x, y, w, Math.floor(h * 0.42), SKY);
  circle(x + Math.floor(w * 0.82), y + 34, 26, GOLD);
  circle(x + Math.floor(w * 0.82), y + 34, 19, [226, 190, 90]);
  // distant shore
  rect(x, y + Math.floor(h * 0.42) - 8, w, 8, SAND);
  // sea
  rect(x, y + Math.floor(h * 0.42), w, h - Math.floor(h * 0.42), SEA);
  rect(x, y + Math.floor(h * 0.42), w, 4, SEA_DARK);
  for (let i = 0; i < 5; i++) {
    const wy = y + Math.floor(h * 0.42) + 18 + i * 13;
    for (let wx = x + ((i * 137) % 90); wx < x + w; wx += 120) {
      hline(wx, wy, 54, [120, 180, 205], 2);
    }
  }
  // tanker (left-centre)
  const tx = x + 60, ty = y + Math.floor(h * 0.42) + 34;
  rect(tx, ty - 26, 300, 26, [70, 70, 74]); // containers
  rect(tx + 8, ty - 26, 56, 26, [158, 27, 27]);
  rect(tx + 72, ty - 26, 56, 26, [31, 78, 121]);
  rect(tx + 136, ty - 26, 56, 26, [201, 162, 39]);
  rect(tx + 200, ty - 26, 56, 26, [90, 96, 100]);
  rect(tx - 14, ty, 330, 28, [24, 24, 28]); // hull
  triangle(tx + 316, ty, tx + 316, ty + 28, tx + 348, ty + 28, [24, 24, 28]); // bow
  rect(tx + 236, ty - 40, 22, 14, [40, 40, 44]); // funnel
  rect(tx + 236, ty - 46, 22, 6, [158, 27, 27]);
  // smoke puffs, kept inside the scene
  circle(tx + 247, ty - 56, 9, SMOKE);
  circle(tx + 258, ty - 66, 11, SMOKE);
  circle(tx + 246, ty - 76, 8, [168, 166, 158]);
  // jet silhouette upper right, banking away
  const jx = x + Math.floor(w * 0.62), jy = y + 26;
  triangle(jx, jy, jx + 74, jy + 10, jx + 10, jy + 14, DARK);
  triangle(jx + 52, jy + 4, jx + 74, jy + 10, jx + 58, jy + 18, DARK);
  triangle(jx + 18, jy + 12, jx + 34, jy + 26, jx + 26, jy + 12, DARK);
  // dashed trail
  for (let i = 0; i < 6; i++) hline(jx - 18 - i * 22, jy + 2 + i, 12, GREY, 2);
  // small rescue boat with wake
  const bx = x + Math.floor(w * 0.52), by = y + h - 26;
  rect(bx, by, 64, 10, [200, 60, 40]);
  triangle(bx + 64, by, bx + 64, by + 10, bx + 82, by + 10, [200, 60, 40]);
  hline(bx - 40, by + 12, 34, WHITE, 2);
  hline(bx - 24, by + 18, 26, WHITE, 2);
  // frame
  rect(x, y, w, 3, INK);
  rect(x, y + h - 3, w, 3, INK);
  rect(x, y, 3, h, INK);
  rect(x + w - 3, y, 3, h, INK);
}

function sceneKyiv(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, [52, 58, 74]);
  circle(x + w - 26, y + 16, 10, [226, 210, 170]);
  // skyline
  const base = y + h - 22;
  rect(x + 8, base - 34, 22, 34, DARK);
  rect(x + 36, base - 48, 18, 48, DARK);
  rect(x + 58, base - 28, 26, 28, DARK);
  rect(x + 90, base - 40, 16, 40, DARK);
  triangle(x + 36, base - 48, x + 54, base - 48, x + 45, base - 62, DARK);
  // dam wall + water
  rect(x + 112, base - 18, w - 122, 18, [96, 96, 100]);
  rect(x + 112, base, w - 122, 22, SEA);
  for (let i = 0; i < 3; i++) hline(x + 118 + i * 18, base + 6 + i * 5, 26, [150, 200, 225], 2);
  // explosion burst over the city, kept inside the scene
  circle(x + 46, base - 44, 10, ORANGE);
  circle(x + 40, base - 48, 6, GOLD);
  circle(x + 54, base - 50, 5, [240, 200, 120]);
  for (let i = 0; i < 5; i++) line(x + 46, base - 44, x + 30 + i * 8, base - 58, ORANGE);
  rect(x, y, w, 2, INK); rect(x, y + h - 2, w, 2, INK);
  rect(x, y, 2, h, INK); rect(x + w - 2, y, 2, h, INK);
}

function sceneAsteroid(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, [12, 14, 26]);
  // stars
  const stars: [number, number][] = [[12, 10], [40, 26], [150, 8], [166, 34], [96, 6], [20, 44], [128, 22]];
  for (const [sx, sy] of stars) px(x + sx, y + sy, WHITE);
  // asteroid Kamo'oalewa
  circle(x + 58, y + 44, 26, [150, 146, 136]);
  circle(x + 50, y + 38, 7, [120, 116, 106]);
  circle(x + 66, y + 50, 5, [120, 116, 106]);
  circle(x + 60, y + 30, 4, [132, 128, 118]);
  ring(x + 58, y + 44, 26, [110, 106, 96], 2);
  // probe with panels
  rect(x + 118, y + 30, 30, 18, [200, 200, 204]);
  rect(x + 96, y + 34, 20, 8, BLUE);
  rect(x + 150, y + 34, 20, 8, BLUE);
  line(x + 118, y + 39, x + 96, y + 38, GREY);
  line(x + 148, y + 39, x + 150, y + 38, GREY);
  // sampling arm reaching down to the rock
  line(x + 128, y + 48, x + 92, y + 58, [220, 220, 224]);
  line(x + 128, y + 48, x + 92, y + 58, [220, 220, 224]);
  circle(x + 90, y + 58, 4, GOLD);
  // dust puff at contact
  circle(x + 84, y + 64, 5, [180, 176, 166]);
  circle(x + 96, y + 66, 4, [180, 176, 166]);
  rect(x, y, w, 2, INK); rect(x, y + h - 2, w, 2, INK);
  rect(x, y, 2, h, INK); rect(x + w - 2, y, 2, h, INK);
}

function sceneHood(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, SKY_PALE);
  rect(x, y + h - 26, w, 26, [96, 88, 70]); // ground
  // base building
  rect(x + 96, y + h - 58, 74, 32, [90, 88, 82]);
  rect(x + 104, y + h - 52, 12, 10, [220, 220, 210]);
  rect(x + 124, y + h - 52, 12, 10, [220, 220, 210]);
  rect(x + 144, y + h - 52, 12, 10, [220, 220, 210]);
  // flag pole + US flag
  vline(x + 30, y + 10, h - 36, INK, 3);
  circle(x + 30, y + 9, 3, GOLD);
  for (let i = 0; i < 7; i++) rect(x + 33, y + 12 + i * 4, 46, 2, i % 2 === 0 ? RED : WHITE);
  rect(x + 33, y + 12, 20, 14, BLUE);
  for (let i = 0; i < 6; i++) px(x + 36 + (i % 3) * 6, y + 14 + Math.floor(i / 3) * 5, WHITE);
  // sun + clouds
  circle(x + w - 24, y + 16, 11, GOLD);
  circle(x + 60, y + 16, 8, WHITE);
  circle(x + 70, y + 18, 10, WHITE);
  circle(x + 80, y + 16, 7, WHITE);
  rect(x, y, w, 2, INK); rect(x, y + h - 2, w, 2, INK);
  rect(x, y, 2, h, INK); rect(x + w - 2, y, 2, h, INK);
}

// ---------------------------------------------------------------- page
function drawPage(): void {
  rect(0, 0, W, H, PAPER);
  const MX = 36; // margin
  const CW = W - 2 * MX; // 952

  // ---- masthead
  hline(MX, 26, CW, INK, 3);
  drawTextCenter("THE WORLD", 512, 36, 10, INK, true);
  hline(MX, 116, CW, INK, 2);
  drawText("SATURDAY, 5 DECEMBER 2026", MX, 126, 3, INK, true);
  drawTextRight("IN ONE IMAGE", MX + CW, 126, 3, RED, true);
  hline(MX, 154, CW, INK, 4);
  hline(MX, 160, CW, INK, 1);

  // ---- lead
  let y = 176;
  drawTextCenter("THE GULF  -  STRAIT OF HORMUZ", 512, y, 3, RED, true);
  y += 28;
  drawTextCenter("GULF ON EDGE", 512, y, 9, INK, true);
  y += 72;
  drawTextCenter("F-16 DOWN NEAR HORMUZ - SAUDIS HIT BACK", 512, y, 3, INK_SOFT, true);
  y += 32;
  const illY = y;
  sceneLead(MX, illY, CW, 132);
  y = illY + 132 + 12;
  const leadLines = [
    "A U.S. F-16 went down near the Strait of Hormuz;",
    "its pilot was rescued off Oman on Saturday.",
    "Iran says another U.S. jet shot it down;",
    "the cause is still under inquiry. A tanker",
    "was hit off Fujairah; its crew are all safe.",
  ];
  for (const ln of leadLines) {
    drawTextCenter(ln, 512, y, 3, INK);
    y += 26;
  }
  y += 4;
  hline(MX, y, CW, INK, 3);
  y += 12;

  // ---- secondary bands
  const bandH = 92;
  const imgW = 180, imgH = 80;
  const textX = MX + imgW + 16;
  const textW = CW - imgW - 16;
  const bands = [
    {
      kicker: "UKRAINE",
      head: "MISSILES HIT KYIV AND A DNIPRO DAM",
      body: "At least 12 killed in Russian strikes; missiles hit Kyiv and the Kaniv dam.",
      scene: sceneKyiv,
    },
    {
      kicker: "SPACE",
      head: "CHINA SAMPLES A TINY ASTEROID",
      body: "Tianwen-2 samples Kamo'oalewa at 03:59 UTC; the rock is just 18 metres wide.",
      scene: sceneAsteroid,
    },
    {
      kicker: "UNITED STATES",
      head: "FIRING SQUAD AT FORT HOOD",
      body: "Hasan executed; first U.S. military execution since 1961. 13 died in 2009.",
      scene: sceneHood,
    },
  ];
  for (const b of bands) {
    b.scene(MX, y + 4, imgW, imgH);
    drawText(b.kicker, textX, y + 2, 2, RED, true);
    drawText(b.head, textX, y + 18, 3, INK, true);
    const bl = wrap(b.body, textW, 3);
    let by = y + 42;
    for (const ln of bl.slice(0, 2)) {
      drawText(ln, textX, by, 3, INK_SOFT);
      by += 26;
    }
    y += bandH;
  }
  hline(MX, y - 2, CW, INK, 3);

  // ---- footer briefs
  y += 10;
  const briefs = [
    "BITCOIN SLIDES 13.8% TO $41,399",
    "GAMBIA VOTES FOR PRESIDENT",
    "MI6 CHIEF WARNS OF 'CATASTROPHIC' AI RISKS",
    "26 KILLED IN FUJIAN TUNNEL TRUCK FIRE",
    "ENGLAND AND ICELAND REACH WOMEN'S WORLD CUP",
  ];
  for (const b of briefs) {
    drawText(">", MX, y, 3, RED, true);
    drawText(b, MX + 24, y, 3, INK);
    y += 24;
  }
  hline(MX, y + 4, CW, INK, 3);
}

// ---------------------------------------------------------------- main
function main(): void {
  const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
  fs.mkdirSync(outDir, { recursive: true });
  drawPage();
  const png = encodePNG();
  fs.writeFileSync(path.join(outDir, "entry.png"), png);
  const dossier = {
    title: "THE WORLD — Saturday, 5 December 2026",
    competition: "news-image-20261205",
    lead: "Gulf on edge: U.S. F-16 down near the Strait of Hormuz; pilot rescued off Oman; Saudi-led coalition launches decisive response against the Houthis.",
    stories: [
      { headline: "GULF ON EDGE", source: "Reuters (WSJ) 4 Dec; CENTCOM via Mercer Brief 5 Dec; Reuters via Devdiscourse 5 Dec; UKMTO" },
      { headline: "MISSILES HIT KYIV AND A DNIPRO DAM", source: "Reuters, Kyiv, 5 Dec 2026" },
      { headline: "CHINA SAMPLES A TINY ASTEROID", source: "CNSA via SpaceNews / Xinhua, 5 Dec 2026" },
      { headline: "FIRING SQUAD AT FORT HOOD", source: "AP / CNN, 5 Dec 2026" },
      { headline: "BITCOIN SLIDES 13.8% TO $41,399", source: "Reuters, 5 Dec 2026" },
      { headline: "GAMBIA VOTES FOR PRESIDENT", source: "Reuters, 5 Dec 2026" },
      { headline: "MI6 CHIEF WARNS OF AI RISKS", source: "Reuters / Doha Forum, 5 Dec 2026" },
      { headline: "26 KILLED IN FUJIAN TUNNEL TRUCK FIRE", source: "Chinese state media, 5 Dec 2026" },
      { headline: "ENGLAND AND ICELAND REACH WOMEN'S WORLD CUP", source: "Reuters, 5 Dec 2026" },
    ],
    size: [1024, 1024],
    deterministic: true,
  };
  fs.writeFileSync(path.join(outDir, "dossier.json"), JSON.stringify(dossier, null, 2) + "\n");
}

main();
