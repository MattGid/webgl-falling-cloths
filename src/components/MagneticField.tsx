import React, { useEffect, useRef, useState } from "react";

interface Charge {
  x: number;
  y: number;
  q: number; // positive is repelling, negative is attracting
  isDragging: boolean;
}

interface StreamParticle {
  x: number;
  y: number;
  age: number;
  maxAge: number;
  color: string;
}

interface Properties {
  isActive: boolean;
  speed: number;
  chargeCount: number; // visual controls
}

export default function MagneticField({ isActive, speed, chargeCount }: Properties) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const chargesRef = useRef<Charge[]>([]);
  const particlesRef = useRef<StreamParticle[]>([]);

  useEffect(() => {
    // Standard dipole configuration on init
    chargesRef.current = [
      { x: -90, y: 0, q: 1.0, isDragging: false },  // Positive Pole (red repellent)
      { x: 90, y: 0, q: -1.0, isDragging: false }, // Negative Pole (blue attractor)
    ];

    // Initialize 150 stream particles
    const list: StreamParticle[] = [];
    for (let i = 0; i < 150; i++) {
      list.push({
        x: Math.random() * 300 - 150,
        y: Math.random() * 300 - 150,
        age: Math.random() * 100,
        maxAge: 80 + Math.random() * 60,
        color: i % 2 === 0 ? "#10b981" : "#38bdf8",
      });
    }
    particlesRef.current = list;
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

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

      ctx.fillStyle = "#020617";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const cx = canvas.width / 2;
      const cy = canvas.height / 2;

      const charges = chargesRef.current;
      const particles = particlesRef.current;

      // Draw background vector grid arrows/lines
      const gridSize = 16;
      ctx.strokeStyle = "rgba(16, 185, 129, 0.05)";
      ctx.lineWidth = 1;

      for (let x = gridSize / 2; x < canvas.width; x += gridSize) {
        for (let y = gridSize / 2; y < canvas.height; y += gridSize) {
          // World coords relative to center
          const wx = x - cx;
          const wy = y - cy;

          // Compute electric field vector E = sum (q_i / r^3) * vec_r
          let ex = 0;
          let ey = 0;

          for (let c of charges) {
            const dx = wx - c.x;
            const dy = wy - c.y;
            const rSqr = dx * dx + dy * dy + 400; // soft factor
            const r = Math.sqrt(rSqr);
            const Emag = c.q / (r * r);
            ex += (dx / r) * Emag;
            ey += (dy / r) * Emag;
          }

          const angle = Math.atan2(ey, ex);
          const fMag = Math.min(6, Math.max(2, Math.sqrt(ex*ex + ey*ey) * 120000));

          // Draw a tiny directional line tick representing magnetic alignment
          ctx.beginPath();
          ctx.moveTo(x - Math.cos(angle) * (fMag / 2), y - Math.sin(angle) * (fMag / 2));
          ctx.lineTo(x + Math.cos(angle) * (fMag / 2), y + Math.sin(angle) * (fMag / 2));
          ctx.stroke();
        }
      }

      // Update and Draw stream particles traveling along lines of force (E-field)
      for (let p of particles) {
        let ex = 0;
        let ey = 0;

        for (let c of charges) {
          const dx = p.x - c.x;
          const dy = p.y - c.y;
          const rSqr = dx * dx + dy * dy + 300; // soft factor
          const r = Math.sqrt(rSqr);
          const Emag = c.q / (r * r);
          ex += (dx / r) * Emag;
          ey += (dy / r) * Emag;
        }

        const eMag = Math.sqrt(ex * ex + ey * ey) || 1;
        
        // Speed scaling
        const pSpeed = 6.0 * speed;
        p.x += (ex / eMag) * pSpeed;
        p.y += (ey / eMag) * pSpeed;

        p.age += 1 * speed;

        // Respawn if too old or stuck near attractors
        let needsReset = p.age >= p.maxAge;
        for (let c of charges) {
          const d = Math.sqrt((p.x - c.x) * (p.x - c.x) + (p.y - c.y) * (p.y - c.y));
          if (d < 12) {
            needsReset = true;
            break;
          }
        }

        // Keep inside canvas bounds
        if (Math.abs(p.x) > canvas.width / 2 || Math.abs(p.y) > canvas.height / 2) {
          needsReset = true;
        }

        if (needsReset) {
          p.x = Math.random() * canvas.width - canvas.width / 2;
          p.y = Math.random() * canvas.height - canvas.height / 2;
          p.age = 0;
          p.maxAge = 80 + Math.random() * 60;
        }

        // Draw flowing electric particle
        const alpha = Math.sin((p.age / p.maxAge) * Math.PI) * 0.75;
        ctx.fillStyle = p.color;
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.beginPath();
        ctx.arc(p.x + cx, p.y + cy, 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1.0;
      }

      // Draw active electrostatic charges (red/blue electrodes)
      for (let c of charges) {
        const x_screen = c.x + cx;
        const y_screen = c.y + cy;

        // Glow ring
        ctx.strokeStyle = c.q > 0 ? "rgba(239, 68, 68, 0.45)" : "rgba(14, 165, 233, 0.45)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(x_screen, y_screen, 16, 0, Math.PI * 2);
        ctx.stroke();

        // Core fill
        ctx.fillStyle = c.q > 0 ? "#ef4444" : "#0ea5e9";
        ctx.beginPath();
        ctx.arc(x_screen, y_screen, 9, 0, Math.PI * 2);
        ctx.fill();

        // Sign text plus/minus
        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 13px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(c.q > 0 ? "+" : "-", x_screen, y_screen - 0.5);
      }

      frameId = requestAnimationFrame(render);
    };

    frameId = requestAnimationFrame(render);

    // Interactive dragging of poles or tapping to trigger electromagnetic disturbance
    const handleInteraction = (clientX: number, clientY: number, checkClick: boolean = false) => {
      const rect = canvas.getBoundingClientRect();
      const x = clientX - rect.left - canvas.width / 2;
      const y = clientY - rect.top - canvas.height / 2;

      const charges = chargesRef.current;

      if (checkClick) {
        let found = false;
        for (let c of charges) {
          const d = Math.sqrt((x - c.x) * (x - c.x) + (y - c.y) * (y - c.y));
          if (d < 22) {
            c.isDragging = true;
            found = true;
            break;
          }
        }
        // If clicked empty space, toggle adding a third alternative test mass!
        if (!found && charges.length < chargeCount + 2) {
          charges.push({
            x,
            y,
            q: Math.random() > 0.5 ? 1.0 : -1.0,
            isDragging: true,
          });
        }
      } else {
        // Drag active pole
        const active = charges.find((c) => c.isDragging);
        if (active) {
          active.x = x;
          active.y = y;
        }
      }
    };

    const handleMouseDown = (e: MouseEvent) => {
      handleInteraction(e.clientX, e.clientY, true);
    };

    const handleMouseMove = (e: MouseEvent) => {
      handleInteraction(e.clientX, e.clientY);
    };

    const handleMouseUp = () => {
      chargesRef.current.forEach((c) => (c.isDragging = false));
    };

    // Touch
    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length > 0) {
        handleInteraction(e.touches[0].clientX, e.touches[0].clientY, true);
      }
    };
    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length > 0) {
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
  }, [isActive, speed, chargeCount]);

  return (
    <div className="relative w-full h-full bg-slate-950">
      <canvas ref={canvasRef} className="w-full h-full block cursor-pointer touch-none" id="magnetic-field-canvas" />
    </div>
  );
}
