import React, { useEffect, useRef, useState } from "react";

interface Properties {
  isActive: boolean;
  speed: number;
  patternType: "coral" | "bacteria" | "solitonic";
}

export default function ReactionDiffusion({ isActive, speed, patternType }: Properties) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const isDrawingRef = useRef(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Simulation grid sizes
    const W = 84;
    const H = 84;
    const size = W * H;

    // Field arrays for chemicals A and B
    let A = new Float32Array(size);
    let B = new Float32Array(size);
    let nextA = new Float32Array(size);
    let nextB = new Float32Array(size);

    // Initialize fields with chemical A saturated at 1.0, B empty at 0
    A.fill(1.0);
    B.fill(0.0);

    // Seed center with concentrate chemical B
    const seedAreaIdx = (cx: number, cy: number, r: number) => {
      for (let y = cy - r; y < cy + r; y++) {
        for (let x = cx - r; x < cx + r; x++) {
          if (x >= 0 && x < W && y >= 0 && y < H) {
            const idx = x + y * W;
            B[idx] = 1.0;
          }
        }
      }
    };
    seedAreaIdx(W / 2, H / 2, 8);

    // Gray-Scott constants based on user selection
    // Feed rate F, Kill rate K
    let F = 0.0545;
    let K = 0.062;

    if (patternType === "bacteria") {
      F = 0.0367;
      K = 0.0649;
    } else if (patternType === "solitonic") {
      F = 0.030;
      K = 0.062;
    }

    const IX = (x: number, y: number) => {
      // Wrap-around toroidal boundaries
      const tx = (x + W) % W;
      const ty = (y + H) % H;
      return tx + ty * W;
    };

    // Physics Update step (Gray-Scott Equation solver)
    const updatePhysics = () => {
      // Diffusion rates
      const dA = 1.0;
      const dB = 0.5;

      // Perform multiple integrations per frame based on speed
      const dt = 1.0;
      const steps = Math.min(6, Math.max(1, Math.round(speed * 3.5)));

      for (let step = 0; step < steps; step++) {
        for (let y = 0; y < H; y++) {
          for (let x = 0; x < W; x++) {
            const idx = x + y * W;

            const a = A[idx];
            const b = B[idx];

            // 3x3 Laplacian Matrix operator
            // Weights: Center: -1, Cardinals: 0.2, Diagonals: 0.05
            const lapA =
              A[IX(x - 1, y)] * 0.2 +
              A[IX(x + 1, y)] * 0.2 +
              A[IX(x, y - 1)] * 0.2 +
              A[IX(x, y + 1)] * 0.2 +
              A[IX(x - 1, y - 1)] * 0.05 +
              A[IX(x + 1, y - 1)] * 0.05 +
              A[IX(x - 1, y + 1)] * 0.05 +
              A[IX(x + 1, y + 1)] * 0.05 -
              a;

            const lapB =
              B[IX(x - 1, y)] * 0.2 +
              B[IX(x + 1, y)] * 0.2 +
              B[IX(x, y - 1)] * 0.2 +
              B[IX(x, y + 1)] * 0.2 +
              B[IX(x - 1, y - 1)] * 0.05 +
              B[IX(x + 1, y - 1)] * 0.05 +
              B[IX(x - 1, y + 1)] * 0.05 +
              B[IX(x + 1, y + 1)] * 0.05 -
              b;

            // Gray-Scott Reaction equations
            const reaction = a * b * b;
            nextA[idx] = a + (dA * lapA - reaction + F * (1.0 - a)) * dt;
            nextB[idx] = b + (dB * lapB + reaction - (F + K) * b) * dt;

            // Squeeze clamp
            if (nextA[idx] < 0) nextA[idx] = 0;
            if (nextA[idx] > 1.0) nextA[idx] = 1.0;
            if (nextB[idx] < 0) nextB[idx] = 0;
            if (nextB[idx] > 1.0) nextB[idx] = 1.0;
          }
        }

        // Swap buffers
        const tempA = A; A = nextA; nextA = tempA;
        const tempB = B; B = nextB; nextB = tempB;
      }
    };

    let frameId: number;

    const render = () => {
      if (!isActive) {
        frameId = requestAnimationFrame(render);
        return;
      }

      const displayWidth = canvas.clientWidth;
      const displayHeight = canvas.clientHeight;
      if (canvas.width !== displayWidth || canvas.height !== displayHeight) {
        canvas.width = displayWidth;
        canvas.height = displayHeight;
      }

      // Physics logic
      updatePhysics();

      // Render to image data
      const imgData = ctx.createImageData(W, H);
      const data = imgData.data;

      for (let i = 0; i < size; i++) {
        const aVal = A[i];
        const bVal = B[i];

        // Biomorphic green-violet cellular coloring
        // Center of cells (high B concentration) shines bright cyan/green
        // Boundaries shine ultraviolet purple
        const rOffset = Math.floor(Math.max(0, 50 + 205 * bVal - 50 * aVal));
        const gOffset = Math.floor(Math.max(0, 16 + 215 * bVal * (1.0 - aVal)));
        const bOffset = Math.floor(Math.max(0, 120 * aVal + 135 * bVal));

        const pixelIdx = i * 4;
        data[pixelIdx] = rOffset; // R
        data[pixelIdx + 1] = gOffset; // G
        data[pixelIdx + 2] = bOffset; // B
        data[pixelIdx + 3] = 255;      // A
      }

      // Draw onto a temporary canvas size and scale with imageSmoothingEnabled = false for pixel art appeal
      const tempCanvas = document.createElement("canvas");
      tempCanvas.width = W;
      tempCanvas.height = H;
      tempCanvas.getContext("2d")?.putImageData(imgData, 0, 0);

      ctx.fillStyle = "#020617";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(tempCanvas, 0, 0, canvas.width, canvas.height);

      frameId = requestAnimationFrame(render);
    };

    frameId = requestAnimationFrame(render);

    // Interactive seed spray on mouse drag
    const drawSeed = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      const clickX = Math.floor(((clientX - rect.left) / rect.width) * W);
      const clickY = Math.floor(((clientY - rect.top) / rect.height) * H);

      // Splat chemical B concentrate
      const splatRadius = 3;
      for (let dy = -splatRadius; dy <= splatRadius; dy++) {
        for (let dx = -splatRadius; dx <= splatRadius; dx++) {
          const sx = clickX + dx;
          const sy = clickY + dy;
          if (sx >= 0 && sx < W && sy >= 0 && sy < H) {
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist <= splatRadius) {
              const idx = sx + sy * W;
              B[idx] = 1.0;
              A[idx] = 0.0; // deplete original field
            }
          }
        }
      }
    };

    const handleMouseDown = (e: MouseEvent) => {
      isDrawingRef.current = true;
      drawSeed(e.clientX, e.clientY);
    };

    const handleMouseMove = (e: MouseEvent) => {
      if (isDrawingRef.current) {
        drawSeed(e.clientX, e.clientY);
      }
    };

    const handleMouseUp = () => {
      isDrawingRef.current = false;
    };

    // Mobile touch
    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length > 0) {
        isDrawingRef.current = true;
        drawSeed(e.touches[0].clientX, e.touches[0].clientY);
      }
    };
    const handleTouchMove = (e: TouchEvent) => {
      if (isDrawingRef.current && e.touches.length > 0) {
        drawSeed(e.touches[0].clientX, e.touches[0].clientY);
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
  }, [isActive, speed, patternType]);

  return (
    <div className="relative w-full h-full bg-slate-950">
      <canvas ref={canvasRef} className="w-full h-full block cursor-crosshair touch-none" id="reaction-diffusion-canvas" />
    </div>
  );
}
