import fs from "node:fs";
import path from "node:path";
import { PNG } from "pngjs";

const root = process.cwd();

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function setPixel(png, x, y, r, g, b, a = 255) {
  const idx = (png.width * y + x) << 2;
  png.data[idx] = r;
  png.data[idx + 1] = g;
  png.data[idx + 2] = b;
  png.data[idx + 3] = a;
}

function fill(png, r, g, b) {
  for (let y = 0; y < png.height; y++) {
    for (let x = 0; x < png.width; x++) setPixel(png, x, y, r, g, b, 255);
  }
}

function drawLine(png, x0, y0, x1, y1, r, g, b, thickness = 1) {
  // Bresenham with naive thickness.
  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;

  while (true) {
    for (let ty = -thickness; ty <= thickness; ty++) {
      for (let tx = -thickness; tx <= thickness; tx++) {
        const x = x0 + tx;
        const y = y0 + ty;
        if (x >= 0 && x < png.width && y >= 0 && y < png.height) {
          setPixel(png, x, y, r, g, b, 255);
        }
      }
    }

    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 > -dy) {
      err -= dy;
      x0 += sx;
    }
    if (e2 < dx) {
      err += dx;
      y0 += sy;
    }
  }
}

function drawCheck(png, r, g, b) {
  const w = png.width;
  const h = png.height;
  // A simple check mark scaled to size.
  drawLine(
    png,
    Math.floor(w * 0.27),
    Math.floor(h * 0.55),
    Math.floor(w * 0.43),
    Math.floor(h * 0.7),
    r,
    g,
    b,
    Math.floor(w * 0.01)
  );
  drawLine(
    png,
    Math.floor(w * 0.43),
    Math.floor(h * 0.7),
    Math.floor(w * 0.74),
    Math.floor(h * 0.33),
    r,
    g,
    b,
    Math.floor(w * 0.01)
  );
}

function writePng(filePath, size) {
  const png = new PNG({ width: size, height: size });
  // Background: near-black zinc, foreground: white check.
  fill(png, 24, 24, 27);

  // Border inset
  const inset = Math.max(2, Math.floor(size * 0.03));
  for (let y = inset; y < size - inset; y++) {
    for (let x = inset; x < size - inset; x++) {
      setPixel(png, x, y, 17, 17, 19, 255);
    }
  }

  drawCheck(png, 255, 255, 255);

  return new Promise((resolve, reject) => {
    const out = fs.createWriteStream(filePath);
    out.on("finish", resolve);
    out.on("error", reject);
    png.pack().pipe(out);
  });
}

async function main() {
  const targets = [
    path.join(root, "public", "icons"),
    path.join(root, "src", "public", "icons"),
  ];

  for (const dir of targets) ensureDir(dir);

  const files = [
    { name: "icon-192.png", size: 192 },
    { name: "icon-512.png", size: 512 },
  ];

  for (const { name, size } of files) {
    for (const dir of targets) {
      await writePng(path.join(dir, name), size);
    }
  }

  console.log("Generated icons in public/icons and src/public/icons");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
