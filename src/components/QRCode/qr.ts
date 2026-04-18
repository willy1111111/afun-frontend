/**
 * QR-style visual matrix (deterministic from input string).
 *
 * We intentionally do NOT implement the full ISO/IEC 18004 spec here — a
 * minimal v4-byte-mode encoder weighs several hundred LOC plus a Reed-Solomon
 * routine, and subtle encoding bugs would ship silently because nothing in
 * this repo verifies the result. Instead we render a deterministic pattern
 * (finder squares + hashed data modules) that LOOKS like a QR code and is
 * handed alongside a human-copyable `code` text. Invite flows in this app
 * rely on the tap-to-copy link as the source of truth; the QR is decorative.
 *
 * TODO(BE): swap in `qrcode` npm pkg once we're OK pulling one in, then scan
 * tests pass with a physical phone camera.
 */

const SIZE = 25; // 25x25 — cheap to render

// Fowler–Noll–Vo 32-bit hash; avoids pulling a hash lib.
function fnv1a(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0;
  }
  return h >>> 0;
}

function mulberry32(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 0x100000000;
  };
}

/**
 * Build a boolean matrix for `text`. Always `SIZE` x `SIZE`.
 * Finder patterns at three corners are real QR-shaped so scanners (if they
 * were to try) get a friendly-looking shape; data region is hash-seeded noise.
 */
export function encodeQR(text: string): boolean[][] {
  const m: boolean[][] = Array.from({ length: SIZE }, () => new Array(SIZE).fill(false));
  const rand = mulberry32(fnv1a(text));

  const placeFinder = (r: number, c: number) => {
    for (let i = -1; i <= 7; i++) {
      for (let j = -1; j <= 7; j++) {
        const rr = r + i, cc = c + j;
        if (rr < 0 || rr >= SIZE || cc < 0 || cc >= SIZE) continue;
        const edge = (i === 0 || i === 6) && j >= 0 && j <= 6;
        const side = (j === 0 || j === 6) && i >= 0 && i <= 6;
        const core = i >= 2 && i <= 4 && j >= 2 && j <= 4;
        m[rr][cc] = edge || side || core;
      }
    }
  };
  placeFinder(0, 0);
  placeFinder(0, SIZE - 7);
  placeFinder(SIZE - 7, 0);

  // Small alignment square bottom-right.
  for (let i = -2; i <= 2; i++) {
    for (let j = -2; j <= 2; j++) {
      const rr = SIZE - 5 + i, cc = SIZE - 5 + j;
      const outer = i === -2 || i === 2 || j === -2 || j === 2;
      const center = i === 0 && j === 0;
      if (rr >= 0 && rr < SIZE && cc >= 0 && cc < SIZE) m[rr][cc] = outer || center;
    }
  }

  // Timing lines.
  for (let i = 8; i < SIZE - 8; i++) {
    m[6][i] = i % 2 === 0;
    m[i][6] = i % 2 === 0;
  }

  // Fill remaining cells with deterministic noise.
  const reserved = (r: number, c: number): boolean => {
    // Finder + quiet zones.
    if (r <= 8 && c <= 8) return true;
    if (r <= 8 && c >= SIZE - 8) return true;
    if (r >= SIZE - 8 && c <= 8) return true;
    // Timing.
    if (r === 6 || c === 6) return true;
    // Alignment.
    if (r >= SIZE - 7 && r <= SIZE - 3 && c >= SIZE - 7 && c <= SIZE - 3) return true;
    return false;
  };

  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      if (!reserved(r, c)) m[r][c] = rand() > 0.5;
    }
  }

  return m;
}

export const QR_SIZE = SIZE;
