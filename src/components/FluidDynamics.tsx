import React, { useEffect, useRef } from "react";

interface Properties {
  isActive: boolean;
  speed: number;
  viscosity: number; // 0.001 to 0.1
}

export default function FluidDynamics({ isActive, speed, viscosity }: Properties) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mouseRef = useRef({ lastX: 0, lastY: 0, isDragging: false, vx: 0, vy: 0, x: 0, y: 0 });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Fluid dynamics config
    const NX = 64;
    const NY = 64;
    const SIZE = (NX + 2) * (NY + 2);

    // Grid states
    const u = new Float32Array(SIZE);     // velocity x
    const v = new Float32Array(SIZE);     // velocity y
    const u_prev = new Float32Array(SIZE);
    const v_prev = new Float32Array(SIZE);
    
    // RGB Density fields
    const d_r = new Float32Array(SIZE);
    const d_g = new Float32Array(SIZE);
    const d_b = new Float32Array(SIZE);
    const d_r_prev = new Float32Array(SIZE);
    const d_g_prev = new Float32Array(SIZE);
    const d_b_prev = new Float32Array(SIZE);

    const IX = (i: number, j: number) => i + (NX + 2) * j;

    const add_source = (x: Float32Array, s: Float32Array, dt: number) => {
      for (let i = 0; i < SIZE; i++) {
        x[i] += dt * s[i];
      }
    };

    const diffuse = (b: number, x: Float32Array, x0: Float32Array, diff: number, dt: number) => {
      const a = dt * diff * NX * NY;
      const c = 1 + 4 * a;
      for (let k = 0; k < 12; k++) { // 12 Gauss-Seidel iterations
        for (let j = 1; j <= NY; j++) {
          for (let i = 1; i <= NX; i++) {
            x[IX(i, j)] = (x0[IX(i, j)] + a * (
              x[IX(i - 1, j)] + x[IX(i + 1, j)] +
              x[IX(i, j - 1)] + x[IX(i, j + 1)]
            )) / c;
          }
        }
        set_bnd(b, x);
      }
    };

    const advect = (b: number, d: Float32Array, d0: Float32Array, velocity_u: Float32Array, velocity_v: Float32Array, dt: number) => {
      const dt0_x = dt * NX;
      const dt0_y = dt * NY;
      for (let j = 1; j <= NY; j++) {
        for (let i = 1; i <= NX; i++) {
          let x = i - dt0_x * velocity_u[IX(i, j)];
          let y = j - dt0_y * velocity_v[IX(i, j)];

          if (x < 0.5) x = 0.5;
          if (x > NX + 0.5) x = NX + 0.5;
          const i0 = Math.floor(x);
          const i1 = i0 + 1;

          if (y < 0.5) y = 0.5;
          if (y > NY + 0.5) y = NY + 0.5;
          const j0 = Math.floor(y);
          const j1 = j0 + 1;

          const s1 = x - i0;
          const s0 = 1 - s1;
          const t1 = y - j0;
          const t0 = 1 - t1;

          d[IX(i, j)] =
            s0 * (t0 * d0[IX(i0, j0)] + t1 * d0[IX(i0, j1)]) +
            s1 * (t0 * d0[IX(i1, j0)] + t1 * d0[IX(i1, j1)]);
        }
      }
      set_bnd(b, d);
    };

    const project = (velocity_u: Float32Array, velocity_v: Float32Array, p: Float32Array, div: Float32Array) => {
      for (let j = 1; j <= NY; j++) {
        for (let i = 1; i <= NX; i++) {
          div[IX(i, j)] = -0.5 * (
            velocity_u[IX(i + 1, j)] - velocity_u[IX(i - 1, j)] +
            velocity_v[IX(i, j + 1)] - velocity_v[IX(i, j - 1)]
          ) / Math.max(NX, NY);
          p[IX(i, j)] = 0;
        }
      }
      set_bnd(0, div);
      set_bnd(0, p);

      for (let k = 0; k < 12; k++) {
        for (let j = 1; j <= NY; j++) {
          for (let i = 1; i <= NX; i++) {
            p[IX(i, j)] = (div[IX(i, j)] +
              p[IX(i - 1, j)] + p[IX(i + 1, j)] +
              p[IX(i, j - 1)] + p[IX(i, j + 1)]
            ) / 4;
          }
        }
        set_bnd(0, p);
      }

      for (let j = 1; j <= NY; j++) {
        for (let i = 1; i <= NX; i++) {
          velocity_u[IX(i, j)] -= 0.5 * NX * (p[IX(i + 1, j)] - p[IX(i - 1, j)]);
          velocity_v[IX(i, j)] -= 0.5 * NY * (p[IX(i, j + 1)] - p[IX(i, j - 1)]);
        }
      }
      set_bnd(1, velocity_u);
      set_bnd(2, velocity_v);
    };

    const set_bnd = (b: number, x: Float32Array) => {
      for (let i = 1; i <= NX; i++) {
        x[IX(i, 0)] = b === 2 ? -x[IX(i, 1)] : x[IX(i, 1)];
        x[IX(i, NY + 1)] = b === 2 ? -x[IX(i, NY)] : x[IX(i, NY)];
      }
      for (let j = 1; j <= NY; j++) {
        x[IX(0, j)] = b === 1 ? -x[IX(1, j)] : x[IX(1, j)];
        x[IX(NX + 1, j)] = b === 1 ? -x[IX(NX, j)] : x[IX(NX, j)];
      }
      x[IX(0, 0)] = 0.5 * (x[IX(1, 0)] + x[IX(0, 1)]);
      x[IX(0, NY + 1)] = 0.5 * (x[IX(1, NY + 1)] + x[IX(0, NY)]);
      x[IX(NX + 1, 0)] = 0.5 * (x[IX(NX, 0)] + x[IX(NX + 1, 1)]);
      x[IX(NX + 1, NY + 1)] = 0.5 * (x[IX(NX, NY + 1)] + x[IX(NX + 1, NY)]);
    };

    const step = (dt: number) => {
      // 1. Velocity step (diffuse, project, advect, project)
      add_source(u, u_prev, dt);
      add_source(v, v_prev, dt);

      // Swap velocity buffers for diffusion
      u_prev.set(u); diffuse(1, u, u_prev, viscosity, dt);
      v_prev.set(v); diffuse(2, v, v_prev, viscosity, dt);
      project(u, v, u_prev, v_prev);

      u_prev.set(u); v_prev.set(v);
      advect(1, u, u_prev, u_prev, v_prev, dt);
      advect(2, v, v_prev, u_prev, v_prev, dt);
      project(u, v, u_prev, v_prev);

      // 2. Density step (diffuse, advect) for each channel
      add_source(d_r, d_r_prev, dt);
      d_r_prev.set(d_r); diffuse(0, d_r, d_r_prev, viscosity * 0.5, dt);
      d_r_prev.set(d_r); advect(0, d_r, d_r_prev, u, v, dt);

      add_source(d_g, d_g_prev, dt);
      d_g_prev.set(d_g); diffuse(0, d_g, d_g_prev, viscosity * 0.5, dt);
      d_g_prev.set(d_g); advect(0, d_g, d_g_prev, u, v, dt);

      add_source(d_b, d_b_prev, dt);
      d_b_prev.set(d_b); diffuse(0, d_b, d_b_prev, viscosity * 0.5, dt);
      d_b_prev.set(d_b); advect(0, d_b, d_b_prev, u, v, dt);
    };

    // Fade effect representing evaporation/dissipation
    const fade = () => {
      const dissipationRate = 0.985;
      for (let i = 0; i < SIZE; i++) {
        d_r[i] *= dissipationRate;
        d_g[i] *= dissipationRate;
        d_b[i] *= dissipationRate;
        u[i] *= 0.99;
        v[i] *= 0.99;
      }
    };

    let frameId: number;

    const render = () => {
      if (!isActive) {
        frameId = requestAnimationFrame(render);
        return;
      }

      // Sync canvas display size
      const displayWidth = canvas.clientWidth;
      const displayHeight = canvas.clientHeight;
      if (canvas.width !== displayWidth || canvas.height !== displayHeight) {
        canvas.width = displayWidth;
        canvas.height = displayHeight;
      }

      // Step physics
      const dt = 0.1 * speed;
      step(dt);
      fade();

      // Clear velocity/density additions after they are added in dynamics
      u_prev.fill(0);
      v_prev.fill(0);
      d_r_prev.fill(0);
      d_g_prev.fill(0);
      d_b_prev.fill(0);

      // Render grid cells to canvas using linear interpolation or fast pixel filling
      ctx.fillStyle = "#020617";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const cellW = canvas.width / NX;
      const cellH = canvas.height / NY;

      for (let j = 1; j <= NY; j++) {
        for (let i = 1; i <= NX; i++) {
          const idx = IX(i, j);
          const r = d_r[idx];
          const g = d_g[idx];
          const b = d_b[idx];

          if (r > 0.05 || g > 0.05 || b > 0.05) {
            // Enhanced luminous flow coloring
            const alpha = Math.min(1.0, (r + g + b) * 0.8);
            const red = Math.floor(Math.min(255, r * 255));
            const green = Math.floor(Math.min(255, g * 255));
            const blue = Math.floor(Math.min(255, b * 255));

            ctx.fillStyle = `rgba(${red}, ${green}, ${blue}, ${alpha})`;
            // Fill cell + 0.5 to avoid grid cracks
            ctx.fillRect((i - 1) * cellW - 0.5, (j - 1) * cellH - 0.5, cellW + 0.8, cellH + 0.8);
          }
        }
      }

      // Draw vector field outlines selectively on top for a sleek tech-art feel
      ctx.strokeStyle = "rgba(16, 185, 129, 0.04)";
      ctx.lineWidth = 1;
      const gridSpacing = 4;
      for (let j = 1; j <= NY; j += gridSpacing) {
        for (let i = 1; i <= NX; i += gridSpacing) {
          const idx = IX(i, j);
          const vx = u[idx] * 0.8;
          const vy = v[idx] * 0.8;
          if (Math.abs(vx) + Math.abs(vy) > 0.05) {
            const cx = (i - 1) * cellW + cellW / 2;
            const cy = (j - 1) * cellH + cellH / 2;
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.lineTo(cx + vx * cellW * 1.5, cy + vy * cellH * 1.5);
            ctx.stroke();
          }
        }
      }

      frameId = requestAnimationFrame(render);
    };

    frameId = requestAnimationFrame(render);

    // Event handlers for interactive injection
    const injectFluid = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      const rawX = clientX - rect.left;
      const rawY = clientY - rect.top;

      // Normalize grid index and clamp bounds
      const gridX = Math.max(1, Math.min(NX, Math.floor((rawX / rect.width) * NX)));
      const gridY = Math.max(1, Math.min(NY, Math.floor((rawY / rect.height) * NY)));

      const mouse = mouseRef.current;
      if (mouse.lastX > 0 && mouse.lastY > 0) {
        // Quantize delta
        const dx = rawX - mouse.lastX;
        const dy = rawY - mouse.lastY;
        const mag = Math.sqrt(dx * dx + dy * dy);

        if (mag > 0.5) {
          const injectForceX = dx * 0.45;
          const injectForceY = dy * 0.45;

          // Splat velocity and density across a 3x3 footprint to make interaction juicy
          for (let di = -1; di <= 1; di++) {
            for (let dj = -1; dj <= 1; dj++) {
              const xCoord = gridX + di;
              const yCoord = gridY + dj;
              if (xCoord >= 1 && xCoord <= NX && yCoord >= 1 && yCoord <= NY) {
                const idx = IX(xCoord, yCoord);
                const w = 1.0 - (Math.abs(di) + Math.abs(dj)) * 0.3; // bell shape

                u_prev[idx] += injectForceX * w;
                v_prev[idx] += injectForceY * w;

                // Cycle colors beautifully based on frame/timer
                const t = Date.now() / 1500;
                d_r_prev[idx] += Math.max(0.1, 0.4 + 0.4 * Math.sin(t)) * w * 3.5;
                d_g_prev[idx] += Math.max(0.1, 0.4 + 0.4 * Math.sin(t + 2.0)) * w * 3.5;
                d_b_prev[idx] += Math.max(0.1, 0.4 + 0.4 * Math.sin(t + 4.0)) * w * 3.5;
              }
            }
          }
        }
      }

      mouse.lastX = rawX;
      mouse.lastY = rawY;
    };

    const handleMouseDown = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      mouseRef.current.isDragging = true;
      mouseRef.current.lastX = e.clientX - rect.left;
      mouseRef.current.lastY = e.clientY - rect.top;
    };

    const handleMouseMove = (e: MouseEvent) => {
      if (mouseRef.current.isDragging) {
        injectFluid(e.clientX, e.clientY);
      }
    };

    const handleMouseUp = () => {
      mouseRef.current.isDragging = false;
      mouseRef.current.lastX = 0;
      mouseRef.current.lastY = 0;
    };

    // Touch support for mobile layouts
    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length > 0) {
        const touch = e.touches[0];
        const rect = canvas.getBoundingClientRect();
        mouseRef.current.isDragging = true;
        mouseRef.current.lastX = touch.clientX - rect.left;
        mouseRef.current.lastY = touch.clientY - rect.top;
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (mouseRef.current.isDragging && e.touches.length > 0) {
        const touch = e.touches[0];
        injectFluid(touch.clientX, touch.clientY);
      }
    };

    canvas.addEventListener("mousedown", handleMouseDown);
    canvas.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);

    canvas.addEventListener("touchstart", handleTouchStart, { passive: true });
    canvas.addEventListener("touchmove", handleTouchMove, { passive: true });
    window.addEventListener("touchend", handleMouseUp);

    return () => {
      cancelAnimationFrame(frameId);
      canvas.removeEventListener("mousedown", handleMouseDown);
      canvas.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);

      canvas.removeEventListener("touchstart", handleTouchStart);
      canvas.removeEventListener("touchmove", handleTouchMove);
      window.removeEventListener("touchend", handleMouseUp);
    };
  }, [isActive, speed, viscosity]);

  return (
    <div className="relative w-full h-full bg-slate-950">
      <canvas ref={canvasRef} className="w-full h-full block cursor-pointer touch-none" id="fluid-dynamics-canvas" />
    </div>
  );
}
