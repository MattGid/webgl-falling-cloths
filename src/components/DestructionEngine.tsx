import React, { useEffect, useRef, useState } from "react";

interface Properties {
  isActive: boolean;
  speed: number;
  selectedTool: "acid" | "crumble" | "concrete";
}

export default function DestructionEngine({ isActive, speed, selectedTool }: Properties) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const isMouseDownRef = useRef(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Simulation dimensions (tight for massive 60FPS fluid sand updates)
    const W = 90;
    const H = 90;
    const size = W * H;

    // Cell types: 0 = empty, 1 = solid concrete wall, 2 = falling sand, 3 = acid, 4 = fire/ember
    const grid = new Uint8Array(size);
    const gridColors = new Uint32Array(size); // Cached custom hex shades

    // Build initial scientific molecular towers/columns to destroy
    const createStructure = () => {
      grid.fill(0);
      gridColors.fill(0);

      // Create several columns of solid sand/concrete
      for (let x = 0; x < W; x++) {
        for (let y = 0; y < H; y++) {
          const idx = x + y * W;

          // Ground floor
          if (y >= H - 4) {
            grid[idx] = 1; // Concrete base
            gridColors[idx] = 0xff1e293b; // slate base color (packed ABGR format in 32-bit)
          }

          // Structured columns
          if ((x >= 15 && x <= 22) && (y >= H - 40 && y < H - 4)) {
            grid[idx] = 2; // Sand block
          }
          if ((x >= 38 && x <= 45) && (y >= H - 55 && y < H - 4)) {
            grid[idx] = 2; // Central spire block
          }
          if ((x >= 61 && x <= 68) && (y >= H - 40 && y < H - 4)) {
            grid[idx] = 2; // Right column block
          }

          // Struct connectors (Bridges)
          if ((y >= H - 40 && y <= H - 36) && (x >= 15 && x <= 68)) {
            grid[idx] = 2; // cross bridge
          }

          if (grid[idx] === 2) {
            // Generate elegant thermal-amber colors for structured solid matter
            const hue = 15 + Math.random() * 20;
            const sat = 70 + Math.random() * 20;
            const lum = 40 + Math.random() * 20;
            
            // Fast converted packed 32-bit color for canvas image data
            gridColors[idx] = 0xff0ea5e9; // base golden yellow (0xff e9 a5 0e -> ABGR)
          }
        }
      }
    };

    createStructure();

    // Physics iteration step
    const stepPhysics = () => {
      // Loop from bottom to top to make falling sand gravity correct in simple loop
      for (let y = H - 5; y >= 0; y--) {
        // Randomize horizontal scans to prevent structural sliding bias (very critical!)
        const scanLeft = Math.random() > 0.5;
        for (let xNum = 0; xNum < W; xNum++) {
          const x = scanLeft ? xNum : (W - 1 - xNum);
          const i = x + y * W;
          const cell = grid[i];

          if (cell === 0 || cell === 1) continue; // Skip air and steel walls

          // 1. FALLING SAND / CHIPS PHYSICS
          if (cell === 2) {
            const bellow = i + W;
            const bellowLeft = bellow - 1;
            const bellowRight = bellow + 1;

            if (grid[bellow] === 0) {
              grid[bellow] = 2;
              gridColors[bellow] = gridColors[i];
              grid[i] = 0;
            } else if (x > 0 && grid[bellowLeft] === 0) {
              grid[bellowLeft] = 2;
              gridColors[bellowLeft] = gridColors[i];
              grid[i] = 0;
            } else if (x < W - 1 && grid[bellowRight] === 0) {
              grid[bellowRight] = 2;
              gridColors[bellowRight] = gridColors[i];
              grid[i] = 0;
            }
          }

          // 2. CORROSIVE ACID PHYSICS (dissolves sand & solids downwards)
          else if (cell === 3) {
            // Acid decays randomly, but moves down/sides fast
            const targets = [i + W, i + W - 1, i + W + 1, i + 1, i - 1];
            let eaten = false;
            
            for (let target of targets) {
              if (target >= 0 && target < size) {
                const targetCell = grid[target];
                if (targetCell === 2 || targetCell === 1) {
                  grid[target] = 0; // dissolve material
                  grid[i] = 0;      // acid spent!
                  eaten = true;
                  break;
                }
              }
            }

            if (!eaten) {
              // Drift acid, falling downwards
              const bellow = i + W;
              if (bellow < size && grid[bellow] === 0) {
                grid[bellow] = 3;
                grid[i] = 0;
              } else {
                // flow side to side
                const rDir = Math.random() > 0.5 ? 1 : -1;
                const side = i + rDir;
                if (side >= 0 && side < size && grid[side] === 0) {
                  grid[side] = 3;
                  grid[i] = 0;
                }
              }
            }
          }
        }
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

      // Physics substeps based on speed
      const steps = Math.min(4, Math.max(1, Math.round(speed * 2.0)));
      for (let s = 0; s < steps; s++) {
        stepPhysics();
      }

      // Render cells to canvas imageData for high performance
      const imgData = ctx.createImageData(W, H);
      const data32 = new Uint32Array(imgData.data.buffer);

      for (let i = 0; i < size; i++) {
        const type = grid[i];
        if (type === 0) {
          data32[i] = 0xff020617; // Empty dark sky (ABGR format)
        } else if (type === 1) {
          data32[i] = 0xff334155; // Core slate walls
        } else if (type === 2) {
          // Dynamic sand colors
          data32[i] = 0xff10b981; // Emerald/Green particles
        } else if (type === 3) {
          // Corrosive radioactive cyan/acid
          data32[i] = 0xffec4899; // Pink corrosion
        }
      }

      // Draw compiled pixels onto display canvas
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

    // Apply tools in radius to destruct structural blocks
    const applyTool = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      const clickX = Math.floor(((clientX - rect.left) / rect.width) * W);
      const clickY = Math.floor(((clientY - rect.top) / rect.height) * H);

      const r = 4;
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          const x = clickX + dx;
          const y = clickY + dy;

          if (x >= 0 && x < W && y >= 0 && y < H) {
            const idx = x + y * W;
            const dist = Math.sqrt(dx * dx + dy * dy);

            if (dist <= r) {
              if (selectedTool === "crumble") {
                // If touching solid structure (concrete base or columns), crumble them
                if (grid[idx] === 1 || grid[idx] === 2) {
                  grid[idx] = 2; // Convert to loose falling sand
                } else if (grid[idx] === 0) {
                  // Spawn new green matter!
                  grid[idx] = 2;
                }
              } else if (selectedTool === "acid") {
                // Inject neon radioactive acid
                grid[idx] = 3;
              } else if (selectedTool === "concrete") {
                // Draw solid structural grey block
                grid[idx] = 1;
              }
            }
          }
        }
      }
    };

    const handleMouseDown = (e: MouseEvent) => {
      isMouseDownRef.current = true;
      applyTool(e.clientX, e.clientY);
    };

    const handleMouseMove = (e: MouseEvent) => {
      if (isMouseDownRef.current) {
        applyTool(e.clientX, e.clientY);
      }
    };

    const handleMouseUp = () => {
      isMouseDownRef.current = false;
    };

    // Mobile touch
    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length > 0) {
        isMouseDownRef.current = true;
        applyTool(e.touches[0].clientX, e.touches[0].clientY);
      }
    };
    const handleTouchMove = (e: TouchEvent) => {
      if (isMouseDownRef.current && e.touches.length > 0) {
        applyTool(e.touches[0].clientX, e.touches[0].clientY);
      }
    };

    canvas.addEventListener("mousedown", handleMouseDown);
    canvas.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);

    canvas.addEventListener("touchstart", handleTouchStart, { passive: true });
    canvas.addEventListener("touchmove", handleTouchMove, { passive: true });
    window.addEventListener("touchend", handleMouseUp);

    // Provide a listener to rebuild the structural blocks
    const handleResetAction = (e: CustomEvent) => {
      createStructure();
    };
    window.addEventListener("reset-destruction-grid", handleResetAction as EventListener);

    return () => {
      cancelAnimationFrame(frameId);
      canvas.removeEventListener("mousedown", handleMouseDown);
      canvas.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);

      canvas.removeEventListener("touchstart", handleTouchStart);
      canvas.removeEventListener("touchmove", handleTouchMove);
      window.removeEventListener("touchend", handleMouseUp);
      window.removeEventListener("reset-destruction-grid", handleResetAction as EventListener);
    };
  }, [isActive, speed, selectedTool]);

  return (
    <div className="relative w-full h-full bg-slate-950">
      <canvas ref={canvasRef} className="w-full h-full block cursor-crosshair touch-none" id="destruction-engine-canvas" />
      <button 
        id="rebuild-btn"
        className="absolute bottom-3 right-3 px-2 py-1 text-[9px] uppercase font-mono tracking-wider rounded bg-white/10 text-white/80 hover:bg-white/20 active:scale-95 transition-all"
        onClick={() => {
          const event = new CustomEvent("reset-destruction-grid");
          window.dispatchEvent(event);
        }}
      >
        Rebuild Matter
      </button>
    </div>
  );
}
