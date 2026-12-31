(() => {
  const canvas = document.getElementById("avatar3d");
  const fallback = document.querySelector(".holo-face");
  if (!canvas) return;
  const ctx = canvas.getContext("2d", { alpha: true, desynchronized: true });
  if (!ctx) return;
  const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const TAU = Math.PI * 2;
  let width = 1, height = 1, dpr = 1, raf = 0, last = 0, time = 0;
  let state = "standby";
  const particles = Array.from({ length: 170 }, (_, i) => ({
    orbit: (i / 170) * TAU,
    radius: .25 + ((i * 37) % 100) / 145,
    speed: .12 + ((i * 13) % 19) / 100,
    size: .45 + ((i * 7) % 15) / 10,
    phase: (i * 2.399) % TAU
  }));
  const core = document.getElementById("core");
  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = Math.max(1, rect.width); height = Math.max(1, rect.height);
    canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas); resize();
  const project = (angle, radius, tilt, scale) => {
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius * tilt;
    return [width / 2 + x * scale, height / 2 + y * scale];
  };
  function draw(now) {
    const dt = Math.min(.05, (now - last) / 1000 || .016); last = now;
    if (core) state = ["listening", "thinking", "speaking"].find(s => core.classList.contains(s)) || "standby";
    const energy = state === "speaking" ? 1 : state === "listening" ? .78 : state === "thinking" ? .58 : .32;
    if (!reducedMotion) time += dt * (state === "speaking" ? 1.55 : state === "listening" ? 1.05 : .48);
    const pulse = .5 + .5 * Math.sin(time * (state === "speaking" ? 8.5 : 2.1));
    ctx.clearRect(0, 0, width, height);
    const scale = Math.min(width * .43, height * .39, 310);
    const cx = width / 2, cy = height / 2;
    const glow = ctx.createRadialGradient(cx, cy, scale * .04, cx, cy, scale * 1.12);
    glow.addColorStop(0, "rgba(255,184,72,.24)");
    glow.addColorStop(.42, "rgba(219,111,24,.10)");
    glow.addColorStop(1, "rgba(8,9,14,0)");
    ctx.fillStyle = glow; ctx.fillRect(0, 0, width, height);
    // Layered orbital rings form the living neural core.
    for (let ring = 0; ring < 7; ring++) {
      const rx = scale * (.48 + ring * .075), ry = rx * (.34 + (ring % 3) * .09);
      const rotation = time * (.08 + ring * .018) * (ring % 2 ? -1 : 1);
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(rotation);
      ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, TAU);
      ctx.strokeStyle = ring % 2 ? "rgba(255,177,72,.34)" : "rgba(255,220,151,.22)";
      ctx.lineWidth = ring === 3 ? 1.8 : .8; ctx.shadowBlur = 12; ctx.shadowColor = "#ff9c36"; ctx.stroke();
      ctx.restore();
    }
    // Dense spherical network: latitude/longitude filaments and nodes.
    const sphere = scale * (.55 + pulse * .018 * energy);
    for (let lat = -5; lat <= 5; lat++) {
      const v = lat / 6, r = Math.sqrt(1 - v * v);
      ctx.beginPath();
      for (let j = 0; j <= 100; j++) {
        const a = j / 100 * TAU + time * (.06 + lat * .004);
        const x = cx + Math.cos(a) * sphere * r;
        const y = cy + Math.sin(a) * sphere * r * .82 + v * sphere * .28;
        if (!j) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = "rgba(255,174,69," + (.12 + (6 - Math.abs(lat)) * .018) + ")";
      ctx.lineWidth = .7; ctx.stroke();
    }
    for (let lon = 0; lon < 18; lon++) {
      const a = lon / 18 * TAU + time * .035;
      ctx.beginPath(); ctx.ellipse(cx, cy, sphere * Math.abs(Math.cos(a)) + 1, sphere * .82, a * .08, 0, TAU);
      ctx.strokeStyle = "rgba(255,195,105,.16)"; ctx.lineWidth = .65; ctx.stroke();
    }
    // Interconnected sparks move across the sphere and its orbital field.
    const points = [];
    for (const p of particles) {
      const a = p.orbit + time * p.speed * (p.phase % 2 > 1 ? -1 : 1);
      const r = sphere * p.radius;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r * (.48 + .22 * Math.cos(p.phase));
      points.push([x, y]);
      const alpha = .24 + .62 * (.5 + .5 * Math.sin(time * 1.7 + p.phase));
      ctx.beginPath(); ctx.arc(x, y, p.size * (state === "speaking" ? 1.25 : 1), 0, TAU);
      ctx.fillStyle = "rgba(255,190,99," + alpha + ")"; ctx.shadowBlur = 8; ctx.shadowColor = "#ff9d38"; ctx.fill();
    }
    ctx.shadowBlur = 0;
    for (let i = 0; i < points.length; i += 1) {
      const [x, y] = points[i];
      for (let j = i + 1; j < Math.min(points.length, i + 5); j++) {
        const [x2, y2] = points[j], distance = Math.hypot(x2 - x, y2 - y);
        if (distance < scale * .22) {
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x2, y2);
          ctx.strokeStyle = "rgba(255,166,63," + (1 - distance / (scale * .22)) * .22 + ")";
          ctx.lineWidth = .55; ctx.stroke();
        }
      }
    }
    // Bright central reactor and concentric energy apertures.
    const coreGlow = ctx.createRadialGradient(cx, cy, 1, cx, cy, scale * .29);
    coreGlow.addColorStop(0, "rgba(255,250,224,.98)");
    coreGlow.addColorStop(.12, "rgba(255,211,132,.88)");
    coreGlow.addColorStop(.4, "rgba(255,147,42,.27)");
    coreGlow.addColorStop(1, "rgba(255,130,25,0)");
    ctx.fillStyle = coreGlow; ctx.beginPath(); ctx.arc(cx, cy, scale * .29, 0, TAU); ctx.fill();
    for (let i = 0; i < 4; i++) {
      ctx.beginPath(); ctx.arc(cx, cy, scale * (.075 + i * .045) * (1 + pulse * .025), 0, TAU);
      ctx.strokeStyle = "rgba(255,225,163," + (.78 - i * .13) + ")"; ctx.lineWidth = i === 0 ? 1.8 : .8; ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(cx, cy, scale * .035, 0, TAU);
    ctx.fillStyle = "#fff8dc"; ctx.shadowBlur = 24; ctx.shadowColor = "#ffc15d"; ctx.fill(); ctx.shadowBlur = 0;
    // Four moving scan arcs and small interface ticks.
    for (let i = 0; i < 4; i++) {
      const angle = time * (.22 + i * .035) + i * Math.PI / 2;
      ctx.beginPath(); ctx.arc(cx, cy, sphere * (1.08 + i * .045), angle, angle + .36 + energy * .18);
      ctx.strokeStyle = "rgba(255,194,113,.72)"; ctx.lineWidth = 1.4; ctx.stroke();
    }
    if (!reducedMotion) raf = requestAnimationFrame(draw);
  }
  canvas.hidden = false;
  if (fallback) fallback.style.opacity = "0";
  if (reducedMotion) draw(performance.now()); else raf = requestAnimationFrame(draw);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) cancelAnimationFrame(raf);
    else if (!reducedMotion) { last = performance.now(); raf = requestAnimationFrame(draw); }
  });
  window.addEventListener("pagehide", () => { cancelAnimationFrame(raf); observer.disconnect(); }, { once: true });
  document.documentElement.classList.add("webgl-avatar-ready");
})();