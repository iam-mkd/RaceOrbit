// Builds runtime textures from raw-assets/ into public/textures/.
// - Day/night maps: NASA public-domain imagery, resized per quality tier.
// - Clouds: generated here from seeded 3D noise sampled on the sphere
//   (seamless, original asset, no third-party license).
// - App icon source: rendered from an original SVG for `tauri icon`.
import sharp from 'sharp';
import { mkdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';

const RAW = 'raw-assets';
const OUT = 'public/textures';
const TIERS = { high: 4096, low: 2048 };

const SOURCES = {
  day: `${RAW}/world.topo.bathy.200408.3x5400x2700.jpg`,
  night: `${RAW}/BlackMarble_2016_01deg.jpg`,
};

for (const src of Object.values(SOURCES)) {
  if (!existsSync(src)) {
    console.error(`Missing ${src}. See docs/ASSETS.md for download sources.`);
    process.exit(1);
  }
}

// ---------- seeded gradient noise ----------
function mulberry32(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(20261127);
const perm = new Uint8Array(512);
{
  const p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [p[i], p[j]] = [p[j], p[i]];
  }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
}
const G = [
  [1, 1, 0], [-1, 1, 0], [1, -1, 0], [-1, -1, 0], [1, 0, 1], [-1, 0, 1],
  [1, 0, -1], [-1, 0, -1], [0, 1, 1], [0, -1, 1], [0, 1, -1], [0, -1, -1],
];
const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const lerp = (a, b, t) => a + (b - a) * t;
function grad(h, x, y, z) {
  const g = G[h % 12];
  return g[0] * x + g[1] * y + g[2] * z;
}
function noise3(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
  x -= X; y -= Y; z -= Z;
  const xi = X & 255, yi = Y & 255, zi = Z & 255;
  const u = fade(x), v = fade(y), w = fade(z);
  const a = perm[xi] + yi, aa = perm[a] + zi, ab = perm[a + 1] + zi;
  const b = perm[xi + 1] + yi, ba = perm[b] + zi, bb = perm[b + 1] + zi;
  return lerp(
    lerp(lerp(grad(perm[aa], x, y, z), grad(perm[ba], x - 1, y, z), u),
      lerp(grad(perm[ab], x, y - 1, z), grad(perm[bb], x - 1, y - 1, z), u), v),
    lerp(lerp(grad(perm[aa + 1], x, y, z - 1), grad(perm[ba + 1], x - 1, y, z - 1), u),
      lerp(grad(perm[ab + 1], x, y - 1, z - 1), grad(perm[bb + 1], x - 1, y - 1, z - 1), u), v),
    w,
  );
}
function fbm(x, y, z, octaves) {
  let sum = 0, amp = 0.5, freq = 1;
  for (let i = 0; i < octaves; i++) {
    sum += amp * noise3(x * freq, y * freq, z * freq);
    freq *= 2.03;
    amp *= 0.5;
  }
  return sum;
}
const smoothstep = (e0, e1, x) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

function generateClouds(width, height) {
  const out = Buffer.alloc(width * height);
  for (let j = 0; j < height; j++) {
    const lat = Math.PI / 2 - ((j + 0.5) / height) * Math.PI;
    const absLat = Math.abs(lat) * (180 / Math.PI);
    // Climatological bias: ITCZ near equator, storm tracks ~50-65°, dry subtropics ~25°.
    const band =
      0.55 * Math.exp(-((absLat - 3) ** 2) / 60) +
      0.75 * Math.exp(-((absLat - 57) ** 2) / 180) -
      0.35 * Math.exp(-((absLat - 25) ** 2) / 70);
    for (let i = 0; i < width; i++) {
      const lon = ((i + 0.5) / width) * Math.PI * 2 - Math.PI;
      const x = Math.cos(lat) * Math.cos(lon);
      const y = Math.sin(lat);
      const z = -Math.cos(lat) * Math.sin(lon);
      const s = 2.6;
      // Domain warp for swirling structure; squash y for zonal streaks.
      const wx = fbm(x * s + 11.3, y * s * 1.6, z * s, 4);
      const wz = fbm(x * s, y * s * 1.6 + 5.1, z * s - 7.7, 4);
      const n = fbm(x * s * 2.4 + wx * 2.0, y * s * 3.6, z * s * 2.4 + wz * 2.0, 7);
      const v = smoothstep(0.08, 0.42, n + band * 0.2);
      out[j * width + i] = Math.round(Math.pow(v, 1.15) * 255);
    }
  }
  return out;
}

const ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
  <defs>
    <radialGradient id="g" cx="42%" cy="38%" r="70%">
      <stop offset="0" stop-color="#1c2a3a"/><stop offset="1" stop-color="#05070b"/>
    </radialGradient>
  </defs>
  <rect width="1024" height="1024" rx="220" fill="#07090d"/>
  <circle cx="512" cy="512" r="300" fill="url(#g)"/>
  <ellipse cx="512" cy="512" rx="420" ry="150" fill="none" stroke="#e8edf2" stroke-opacity="0.85"
    stroke-width="22" transform="rotate(-22 512 512)"/>
  <circle cx="862" cy="380" r="40" fill="#ff4b2b"/>
</svg>`;

async function main() {
  for (const [tier, w] of Object.entries(TIERS)) {
    const dir = `${OUT}/${tier}`;
    await mkdir(dir, { recursive: true });
    const h = w / 2;
    await sharp(SOURCES.day).resize(w, h, { kernel: 'lanczos3' })
      .jpeg({ quality: 88, mozjpeg: true }).toFile(`${dir}/day.jpg`);
    await sharp(SOURCES.night).resize(w, h, { kernel: 'lanczos3' })
      .jpeg({ quality: 85, mozjpeg: true }).toFile(`${dir}/night.jpg`);
    console.log(`day/night ${tier} ${w}x${h}`);
  }

  // Clouds generated once at 2048 and downsampled for the low tier.
  const cw = 2048, ch = 1024;
  const t0 = performance.now();
  const clouds = generateClouds(cw, ch);
  console.log(`clouds generated in ${((performance.now() - t0) / 1000).toFixed(1)}s`);
  const raw = { raw: { width: cw, height: ch, channels: 1 } };
  await sharp(clouds, raw).jpeg({ quality: 85 }).toFile(`${OUT}/high/clouds.jpg`);
  await sharp(clouds, raw).resize(1024, 512).jpeg({ quality: 85 }).toFile(`${OUT}/low/clouds.jpg`);

  await mkdir('src-tauri/icons', { recursive: true });
  await sharp(Buffer.from(ICON_SVG)).png().toFile('src-tauri/app-icon.png');
  await writeFile(`${OUT}/ATTRIBUTION.txt`,
    'day.jpg: NASA Earth Observatory, Blue Marble Next Generation (Aug 2004, topography & bathymetry). Public domain.\n' +
    'night.jpg: NASA Earth Observatory, Black Marble 2016 (Suomi NPP VIIRS). Public domain.\n' +
    'clouds.jpg: procedurally generated by scripts/prepare-assets.mjs (RaceOrbit original).\n');
  console.log('done');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
