import React, { useEffect, useRef, useState } from "react";

interface Mass {
  x: number;
  y: number;
  vx: number;
  vy: number;
  m: number;
  isUser: boolean;
  color: string;
}

interface Satellite {
  x: number;
  y: number;
  vx: number;
  vy: number;
  trail: { x: number; y: number }[];
  color: string;
}

interface Properties {
  isActive: boolean;
  speed: number;
  massScale: number; // multiplier for gravity strength
}

export default function GravityGrid({ isActive, speed, massScale }: Properties) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const massesRef = useRef<Mass[]>([]);
  const satellitesRef = useRef<Satellite[]>([]);
  const isMouseDownRef = useRef(false);

  useEffect(() => {
    // Generate initial celestial objects
    massesRef.current = [
      { x: 0, y: 0, vx: 0, vy: 0, m: 180, isUser: false, color: "#10b981" }, // Star
    ];

    satellitesRef.current = [
      { x: -150, y: -50, vx: 1.8, vy: -1.8, trail: [], color: "#38bdf8" }, // Blue planet
      { x: 120, y: 120, vx: -2.0, vy: 1.5, trail: [], color: "#fb7185" }, // Pink planet
    ];
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let frameId: number;

    const G = 0.5 * massScale;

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

      ctx.fillStyle = "#020617";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const cx = canvas.width / 2;
      const cy = canvas.height / 2;

      // Physics logic
      const masses = massesRef.current;
      const satellites = satellitesRef.current;

      // Update masses (simple mutual gravity or slow rotation)
      for (let i = 0; i < masses.length; i++) {
        const m1 = masses[i];
        if (m1.isUser) continue; // Mouse-controlled body stays on mouse
        
        // Simple orbital balance velocity
        for (let j = 0; j < masses.length; j++) {
          if (i === j) continue;
          const m2 = masses[j];
          const dx = m2.x - m1.x;
          const dy = m2.y - m1.y;
          const dist = Math.sqrt(dx * dx + dy * dy) || 1;
          if (dist > 15) {
            const F = (G * m1.m * m2.m) / (dist * dist);
            m1.vx += (dx / dist) * (F / m1.m) * speed;
            m1.vy += (dy / dist) * (F / m1.m) * speed;
          }
        }
        m1.x += m1.vx * speed;
        m1.y += m1.vy * speed;

        // Friction to keep slow
        m1.vx *= 0.99;
        m1.vy *= 0.99;
      }

      // Update satellites with multi-body forces
      for (let s of satellites) {
        let ax = 0;
        let ay = 0;
        let crashed = false;

        for (let m of masses) {
          const dx = m.x - s.x;
          const dy = m.y - s.y;
          const dist = Math.sqrt(dx * dx + dy * dy) || 1;
          
          if (dist < 18) {
            crashed = true;
          } else {
            const force = (G * m.m) / (dist * dist);
            ax += (dx / dist) * force;
            ay += (dy / dist) * force;
          }
        }

        if (crashed) {
          // Re-spawn satellite at a stable-ish distance and velocity
          const rx = 100 + Math.random() * 120;
          const angle = Math.random() * Math.PI * 2;
          s.x = Math.cos(angle) * rx;
          s.y = Math.sin(angle) * rx;
          const orbitalSpeed = Math.sqrt((G * 180) / rx) * 1.5;
          s.vx = -Math.sin(angle) * orbitalSpeed;
          s.vy = Math.cos(angle) * orbitalSpeed;
          s.trail = [];
        } else {
          s.vx += ax * speed;
          s.vy += ay * speed;
          s.x += s.vx * speed;
          s.y += s.vy * speed;

          // Add to trail
          s.trail.push({ x: s.x, y: s.y });
          if (s.trail.length > 55) {
            s.trail.shift();
          }
        }
      }

      // Draw deformation field (space-time grid)
      const rows = 20;
      const cols = 20;
      const horizontalSpacing = canvas.width / cols;
      const verticalSpacing = canvas.height / rows;

      ctx.beginPath();
      ctx.strokeStyle = "rgba(16, 185, 129, 0.16)";
      ctx.lineWidth = 1;

      // Deform grid nodes based on distance to massive objects
      const getDeplacedPos = (origWorldX: number, origWorldY: number) => {
        let wx = origWorldX - cx;
        let wy = origWorldY - cy;

        let totalDx = 0;
        let totalDy = 0;

        for (let m of masses) {
          const mdx = wx - m.x;
          const mdy = wy - m.y;
          const distSqr = mdx * mdx + mdy * mdy || 1;
          const dist = Math.sqrt(distSqr);
          
          // Warp strength
          const warpScale = 120.0;
          const warp = (m.m * warpScale) / (distSqr + 800.0);
          
          totalDx -= (mdx / dist) * warp;
          totalDy -= (mdy / dist) * warp;
        }

        // Apply a isometric projection mapping for 3D look
        const finalWx = wx + totalDx;
        const finalWy = wy + totalDy;

        // Perspective skew
        const zDepth = 1.0 + (totalDx * 0.001 - totalDy * 0.002);
        return {
          px: cx + finalWx * zDepth,
          py: cy + finalWy * zDepth,
          depth: zDepth,
        };
      };

      // Draw horizontal lines
      for (let r = 0; r <= rows; r++) {
        for (let c = 0; c <= cols; c++) {
          const worldX = c * horizontalSpacing;
          const worldY = r * verticalSpacing;
          const { px, py } = getDeplacedPos(worldX, worldY);

          if (c === 0) {
            ctx.moveTo(px, py);
          } else {
            ctx.lineTo(px, py);
          }
        }
      }

      // Draw vertical lines
      for (let c = 0; c <= cols; c++) {
        for (let r = 0; r <= rows; r++) {
          const worldX = c * horizontalSpacing;
          const worldY = r * verticalSpacing;
          const { px, py } = getDeplacedPos(worldX, worldY);

          if (r === 0) {
            ctx.moveTo(px, py);
          } else {
            ctx.lineTo(px, py);
          }
        }
      }
      ctx.stroke();

      // Draw Satellite Trails
      for (let s of satellites) {
        if (s.trail.length < 2) continue;
        ctx.beginPath();
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 1.5;
        ctx.globalAlpha = 0.45;
        
        const start = getDeplacedPos(s.trail[0].x + cx, s.trail[0].y + cy);
        ctx.moveTo(start.px, start.py);

        for (let i = 1; i < s.trail.length; i++) {
          const p = getDeplacedPos(s.trail[i].x + cx, s.trail[i].y + cy);
          ctx.lineTo(p.px, p.py);
        }
        ctx.stroke();
        ctx.globalAlpha = 1.0;
      }

      // Draw Satellites
      for (let s of satellites) {
        const { px, py } = getDeplacedPos(s.x + cx, s.y + cy);
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(px, py, 4, 0, Math.PI * 2);
        ctx.fill();

        // Glowing core
        ctx.shadowColor = s.color;
        ctx.shadowBlur = 6;
        ctx.beginPath();
        ctx.arc(px, py, 1.5, 0, Math.PI * 2);
        ctx.fillStyle = "#ffffff";
        ctx.fill();
        ctx.shadowBlur = 0;
      }

      // Draw Gravity Masses
      for (let m of masses) {
        const { px, py } = getDeplacedPos(m.x + cx, m.y + cy);
        
        // Gradient color for gravitational core
        const grad = ctx.createRadialGradient(px, py, 2, px, py, 20);
        grad.addColorStop(0, "#ffffff");
        grad.addColorStop(0.3, m.color);
        grad.addColorStop(1, "rgba(2, 6, 23, 0)");

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(px, py, 20, 0, Math.PI * 2);
        ctx.fill();

        // Core outline
        ctx.strokeStyle = m.color;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(px, py, 8, 0, Math.PI * 2);
        ctx.stroke();
      }

      frameId = requestAnimationFrame(render);
    };

    frameId = requestAnimationFrame(render);

    const handleInteraction = (clientX: number, clientY: number, createNew: boolean = false) => {
      const rect = canvas.getBoundingClientRect();
      const x = clientX - rect.left - canvas.width / 2;
      const y = clientY - rect.top - canvas.height / 2;

      const masses = massesRef.current;
      
      // Update or create user gravity well at pointer
      let userMass = masses.find((m) => m.isUser);
      if (!userMass) {
        userMass = { x, y, vx: 0, vy: 0, m: 220, isUser: true, color: "#10b981" };
        masses.push(userMass);
      } else {
        userMass.x = x;
        userMass.y = y;
      }
    };

    const handleMouseDown = (e: MouseEvent) => {
      isMouseDownRef.current = true;
      handleInteraction(e.clientX, e.clientY, true);
    };

    const handleMouseMove = (e: MouseEvent) => {
      if (isMouseDownRef.current) {
        handleInteraction(e.clientX, e.clientY);
      }
    };

    const handleMouseUp = () => {
      isMouseDownRef.current = false;
      // Remove custom user mass when letting go so grid rebounds
      massesRef.current = massesRef.current.filter((m) => !m.isUser);
    };

    // Mobile touch
    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length > 0) {
        isMouseDownRef.current = true;
        handleInteraction(e.touches[0].clientX, e.touches[0].clientY, true);
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (isMouseDownRef.current && e.touches.length > 0) {
        handleInteraction(e.touches[0].clientX, e.touches[0].clientY);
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
  }, [isActive, speed, massScale]);

  return (
    <div className="relative w-full h-full bg-slate-950">
      <canvas ref={canvasRef} className="w-full h-full block cursor-pointer touch-none" id="gravity-grid-canvas" />
    </div>
  );
}
