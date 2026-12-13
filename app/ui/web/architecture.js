// A height field viewed at a grazing angle. Draw the far contours first so
// denser folds take on more colour without needing WebGL or texture assets.
export function architecture(canvas) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return { available: false, setPaused() {} };

  const tau = Math.PI * 2;
  const { sin, cos, exp } = Math;
  let width, height, dark, rows, columns, inks, mesh;
  let paused = true, inView = true, frame = 0, previous = 0, time = 0;
  let pointer = 0, tilt = 0;

  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const ratio = Math.min(window.devicePixelRatio, 2, 3200 / width);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    rows = width < 720 ? 44 : 72;
    columns = Math.min(192, Math.ceil(width / 7));
    mesh = Array.from({ length: rows + 1 }, () => new Float32Array((columns + 1) * 2));
    dark = document.documentElement.dataset.theme === "dark";
    inks = (dark
      ? [["#5484ff", "#24dcff", "#576cff", "#c58aff", "#46baff"],
         ["#3052f8", "#3381ff", "#845eff", "#697dff", "#6168ff"]]
      : [["#88baff", "#32aafa", "#344bff", "#9860ff", "#2a92ff"],
         ["#96cdff", "#3386ff", "#653cf2", "#5673ff", "#6d89ff"]]
    ).map((colors) => {
      const ink = ctx.createLinearGradient(width * 0.2, 0, width, 0);
      colors.forEach((color, i) => ink.addColorStop(i / (colors.length - 1), color));
      return ink;
    });
    draw();
  }

  // Coordinates are relative to a 360px high strip, including the part
  // refracted through the top of the workspace.
  function project(x, z, line, offset) {
    const u = x - 0.65 - 0.09 * (z - 0.5) - tilt * 0.018;
    const crest = 151 * exp(-50 * u * u) * (0.79 + 0.21 * cos(6 * z - 2 + time));
    const ripple = 32 * sin(19 * x - 5 * z + time) + 20 * cos(10 * x + 7 * z - time * 0.68);
    const y = 222 + z * 128 - crest - ripple
      - 32 * exp(-95 * (x - 0.31) ** 2)
      - 88 * exp(-48 * (x - 1.05) ** 2) - 18 * sin(28 * x + 2 * z + 0.6 * time);
    const scale = 1 / (1.1 - z * 0.2);
    line[offset] = width * (0.64 + (x - 0.64) * scale);
    line[offset + 1] = height * (0.64 + (y / 360 - 0.64) * scale);
  }

  function bead(x, y, r, violet) {
    const aura = ctx.createRadialGradient(x, y, 0, x, y, r * 3.6);
    aura.addColorStop(0, dark ? "#84bfff99" : "#ffffffee");
    aura.addColorStop(1, "#9db5ff00");
    ctx.fillStyle = aura;
    ctx.fillRect(x - r * 4, y - r * 4, r * 8, r * 8);
    const glass = ctx.createRadialGradient(x - r * 0.35, y - r * 0.48, 0, x, y, r);
    glass.addColorStop(0, "#ffffff");
    glass.addColorStop(0.16, "#edfaff");
    glass.addColorStop(0.42, violet ? "#be9dff" : "#80d8ff");
    glass.addColorStop(0.77, violet ? "#7340f2" : "#275cff");
    glass.addColorStop(1, "#a9eaff");
    ctx.beginPath();
    ctx.arc(x, y, r, 0, tau);
    ctx.fillStyle = glass;
    ctx.fill();
    ctx.strokeStyle = "#ffffffcc";
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  function draw() {
    ctx.clearRect(0, 0, width, height);
    for (let i = 0; i <= rows; i++) {
      const z = i / rows;
      const line = mesh[i];
      ctx.beginPath();
      for (let j = 0; j <= columns; j++) {
        const k = 2 * j;
        project(0.1 + j / columns, z, line, k);
        ctx.lineTo(line[k], line[k + 1]);
      }
      ctx.strokeStyle = i % 6 === 0 ? "#fff" : inks[i < rows / 2 ? 0 : 1];
      ctx.globalAlpha = 0.4 + 0.36 * sin(Math.PI * z);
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
    // Weft lines and bright samples travel with the surface.
    ctx.globalAlpha = dark ? 0.25 : 0.47;
    ctx.beginPath();
    for (let j = 0; j <= columns; j += 2) {
      const k = 2 * j;
      ctx.moveTo(mesh[0][k], mesh[0][k + 1]);
      for (let i = 1; i <= rows; i++) ctx.lineTo(mesh[i][k], mesh[i][k + 1]);
    }
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 0.65;
    ctx.stroke();
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = "#fff";
    for (let i = 0; i <= rows; i += 4) {
      for (let j = 0; j <= columns; j += 4) {
        const x = mesh[i][2 * j], y = mesh[i][2 * j + 1];
        const r = 0.9 + 0.65 * sin(0.27 * j + i + time * 3);
        ctx.fillRect(x, y, r, r);
      }
    }
    ctx.globalAlpha = 1;
    // A dashed, elevated orbit follows the crest.
    const orbit = (x) => [
      width * x,
      height * (0.46 - 0.18 * cos((x - 0.7) * 10 + sin(time * 0.8) * 0.8) + tilt * (x - 0.7) * 0.1),
    ];
    ctx.beginPath();
    for (let i = 0; i <= 120; i++) ctx.lineTo(...orbit(0.25 + i / 160));
    ctx.setLineDash([2, 5]);
    ctx.strokeStyle = dark ? "#afccff88" : "#5166d680";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.setLineDash([]);
    for (const [x, size] of [[0.416, 5], [0.55, 8], [0.714, 13], [0.874, 5]]) {
      if (width < 720 && x < 0.5) continue;
      bead(...orbit(x + 0.012 * sin(time + x * 6)), size * height / 360, x > 0.7);
    }
  }

  function animate(now) {
    if (now - previous >= 1000 / 24) {
      time += Math.min(now - previous, 100) * 0.00027;
      previous = now;
      tilt += (pointer - tilt) * 0.08;
      draw();
    }
    frame = requestAnimationFrame(animate);
  }
  function schedule() {
    cancelAnimationFrame(frame);
    if (!paused && !document.hidden && inView) frame = requestAnimationFrame(animate);
  }
  window.addEventListener("pointermove", (event) => {
    if (!paused && event.pointerType === "mouse") pointer = 2 * event.clientX / width - 1;
  });
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    schedule();
  }).observe(canvas);
  new ResizeObserver(resize).observe(canvas);
  document.addEventListener("ara-theme-change", resize);
  document.addEventListener("visibilitychange", schedule);
  resize();
  return {
    available: true,
    setPaused(value) {
      paused = value;
      schedule();
    },
  };
}
