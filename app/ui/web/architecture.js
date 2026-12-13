// Project a height field at a grazing angle. Retain the two depth ranges
// and the orbit separately so motion never needs to re-tessellate the mesh.
export function architecture(container) {
  const layers = ["far", "near", "orbit"].map((name) => {
    const canvas = document.createElement("canvas");
    canvas.className = name;
    container.append(canvas);
    return canvas.getContext("2d");
  });
  if (layers.some((ctx) => !ctx)) return { available: false, setPaused() {} };

  let paused = true, inView = true;
  function syncMotion() {
    container.classList.toggle("still", paused || document.hidden || !inView);
  }
  function paint() {
    const width = container.clientWidth;
    const height = container.clientHeight;
    if (!width || !height) return;
    const ratio = Math.min(window.devicePixelRatio, 2, 3200 / width);
    const dark = document.documentElement.dataset.theme === "dark";
    for (const ctx of layers) {
      ctx.canvas.width = Math.round(width * ratio);
      ctx.canvas.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    }
    const inks = (dark
      ? [["#97ce88", "#88d598", "#e7bc64", "#f8a852", "#cbe997"],
         ["#48865e", "#56a77b", "#be8337", "#b67530", "#648d4c"]]
      : [["#90b776", "#529a60", "#22704b", "#d1842e", "#6a924d"],
         ["#a7c47c", "#579866", "#337750", "#c98731", "#94a455"]]
    ).map((colors) => {
      const ink = layers[0].createLinearGradient(width * 0.2, 0, width, 0);
      colors.forEach((color, i) => ink.addColorStop(i / (colors.length - 1), color));
      return ink;
    });

    const rows = width < 720 ? 44 : 72;
    const columns = Math.min(192, Math.ceil(width / 7));
    const mesh = Array.from({ length: rows + 1 }, (_, i) =>
      Array.from({ length: columns + 1 }, (_, j) =>
        project(0.1 + j / columns, i / rows, width, height)));
    drawSurface(layers[0], mesh, 0, rows / 2, inks, dark, width, height);
    drawSurface(layers[1], mesh, rows / 2, rows + 1, inks, dark, width, height);
    drawOrbit(layers[2], width, height, dark);
  }

  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    syncMotion();
  }).observe(container);
  new ResizeObserver(paint).observe(container);
  document.addEventListener("ara-theme-change", paint);
  document.addEventListener("visibilitychange", syncMotion);
  return {
    available: true,
    setPaused(value) {
      paused = value;
      syncMotion();
    },
  };
}

function project(x, z, width, height) {
  const { sin, cos, exp } = Math;
  const u = x - 0.65 - 0.09 * (z - 0.5);
  const crest = 151 * exp(-50 * u * u) * (0.79 + 0.21 * cos(6 * z - 2));
  const ripple = 32 * sin(19 * x - 5 * z) + 20 * cos(10 * x + 7 * z);
  const y = 222 + z * 128 - crest - ripple
    - 32 * exp(-95 * (x - 0.31) ** 2)
    - 88 * exp(-48 * (x - 1.05) ** 2) - 18 * sin(28 * x + 2 * z);
  const scale = 1 / (1.1 - z * 0.2);
  return [width * (0.64 + (x - 0.64) * scale), height * (0.64 + (y / 360 - 0.64) * scale)];
}

function drawSurface(ctx, mesh, start, end, inks, dark, width, height) {
  const ink = inks[start === 0 ? 0 : 1];
  for (let i = start; i < end; i++) {
    ctx.beginPath();
    for (const [x, y] of mesh[i]) ctx.lineTo(x, y);
    ctx.strokeStyle = i % 6 === 0 ? "#fff" : ink;
    ctx.globalAlpha = 0.4 + 0.36 * Math.sin(Math.PI * i / (mesh.length - 1));
    ctx.lineWidth = i % 6 === 0 ? 1 : 0.72;
    ctx.stroke();
    if (i % 4 === 0) {
      ctx.lineTo(width + 20, height);
      ctx.lineTo(0, height);
      ctx.fillStyle = inks[1];
      ctx.globalAlpha = dark ? 0.049 : 0.068;
      ctx.fill();
    }
  }
  ctx.globalAlpha = dark ? 0.25 : 0.47;
  ctx.beginPath();
  for (let j = 0; j < mesh[0].length; j += 2) {
    ctx.moveTo(...mesh[start][j]);
    for (let i = start + 1; i < end; i++) ctx.lineTo(...mesh[i][j]);
  }
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 0.65;
  ctx.stroke();
  ctx.globalAlpha = 0.85;
  ctx.fillStyle = "#fff";
  for (let i = start; i < end; i += 4) {
    for (let j = 0; j < mesh[i].length; j += 4) {
      const r = 0.9 + 0.65 * Math.sin(0.27 * j + i);
      ctx.fillRect(...mesh[i][j], r, r);
    }
  }
}

function drawOrbit(ctx, width, height, dark) {
  const orbit = (x) => [width * x, height * (0.46 - 0.18 * Math.cos((x - 0.7) * 10))];
  ctx.beginPath();
  for (let i = 0; i <= 120; i++) ctx.lineTo(...orbit(0.25 + i / 160));
  ctx.setLineDash([2, 5]);
  ctx.strokeStyle = dark ? "#fadaa688" : "#765d2b85";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.setLineDash([]);
  for (const [x, size] of [[0.416, 5], [0.55, 8], [0.714, 13], [0.874, 5]]) {
    if (width < 720 && x < 0.5) continue;
    bead(ctx, ...orbit(x), size * height / 360, x > 0.7, dark);
  }
}

function bead(ctx, x, y, r, amber, dark) {
  const aura = ctx.createRadialGradient(x, y, 0, x, y, r * 3.6);
  aura.addColorStop(0, dark ? "#ffce7899" : "#ffffffee");
  aura.addColorStop(1, "#ffcf7a00");
  ctx.fillStyle = aura;
  ctx.fillRect(x - r * 4, y - r * 4, r * 8, r * 8);
  const glass = ctx.createRadialGradient(x - r * 0.35, y - r * 0.48, 0, x, y, r);
  glass.addColorStop(0, "#ffffff");
  glass.addColorStop(0.16, "#fffcec");
  glass.addColorStop(0.42, amber ? "#ffd783" : "#a4e1a4");
  glass.addColorStop(0.77, amber ? "#b96512" : "#28724d");
  glass.addColorStop(1, amber ? "#ffe6a0" : "#caefb2");
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 2 * Math.PI);
  ctx.fillStyle = glass;
  ctx.fill();
  ctx.strokeStyle = "#ffffffcc";
  ctx.lineWidth = 1;
  ctx.stroke();
}
