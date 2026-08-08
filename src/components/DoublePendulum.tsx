import React, { useEffect, useRef, useState } from "react";

interface PendulumState {
  theta1: number;
  theta2: number;
  omega1: number;
  omega2: number;
  trail1: { x: number; y: number }[];
  trail2: { x: number; y: number }[];
  color1: string;
  color2: string;
}

interface Properties {
  isActive: boolean;
  speed: number;
  damping: number; // 0.0 to 0.1
}

export default function DoublePendulum({ isActive, speed, damping }: Properties) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  // Two pendulums side by side starting with a tiny difference of 0.001 radians
  const p1Ref = useRef<PendulumState>({
    theta1: Math.PI / 2.2,
    theta2: Math.PI / 2.0,
    omega1: 0.0,
    omega2: 0.0,
    trail1: [],
    trail2: [],
    color1: "#10b981", // Emerald attractor
    color2: "#059669", // Darker emerald bob
  });

  const p2Ref = useRef<PendulumState>({
    theta1: Math.PI / 2.2 + 0.001, // 0.001 angle delta!
    theta2: Math.PI / 2.0,
    omega1: 0.0,
    omega2: 0.0,
    trail1: [],
    trail2: [],
    color1: "#ec4899", // Neon pink attractor
    color2: "#db2777",
  });

  const dragBobRef = useRef<{ isDragging: boolean; bobIdx: number } | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let frameId: number;

    // Rigid bar lengths & mass configurations
    const l1 = 80;
    const l2 = 70;
    const m1 = 12.0;
    const m2 = 12.0;
    const g = 0.45; // custom gravity speed scale

    const physicsStep = (p: PendulumState) => {
      const dt = 0.5 * speed;

      const d1 = p.theta1;
      const d2 = p.theta2;
      const w1 = p.omega1;
      const w2 = p.omega2;

      const delta = d1 - d2;

      // Double pendulum equation solver
      const num1 = -g * (2 * m1 + m2) * Math.sin(d1) - m2 * g * Math.sin(d1 - 2 * d2) - 2 * Math.sin(delta) * m2 * (w2 * w2 * l2 + w1 * w1 * l1 * Math.cos(delta));
      const den1 = l1 * (2 * m1 + m2 - m2 * Math.cos(2 * d1 - 2 * d2));
      const alpha1 = num1 / den1;

      const num2 = 2 * Math.sin(delta) * (w1 * w1 * l1 * (m1 + m2) + g * (m1 + m2) * Math.cos(d1) + w2 * w2 * l2 * m2 * Math.cos(delta));
      const den2 = l2 * (2 * m1 + m2 - m2 * Math.cos(2 * d1 - 2 * d2));
      const alpha2 = num2 / den2;

      // Euler Integration
      p.omega1 += alpha1 * dt;
      p.omega2 += alpha2 * dt;
      
      // Apply custom mechanical damping drag
      p.omega1 *= (1.0 - damping * 0.06);
      p.omega2 *= (1.0 - damping * 0.06);

      p.theta1 += p.omega1 * dt;
      p.theta2 += p.omega2 * dt;
    };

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
      const cy = canvas.height / 3.2; // place arm hinge in the upper-mid section

      const p1 = p1Ref.current;
      const p2 = p2Ref.current;

      // Handle interactive drag overrides
      const drag = dragBobRef.current;

      // Perform multiple micro physics substeps for integration numerical stability
      if (!drag?.isDragging) {
        const physicsSubsteps = 4;
        for (let step = 0; step < physicsSubsteps; step++) {
          physicsStep(p1);
          physicsStep(p2);
        }
      }

      // Compute coordinate endpoints
      const x1_p1 = cx + l1 * Math.sin(p1.theta1);
      const y1_p1 = cy + l1 * Math.cos(p1.theta1);
      const x2_p1 = x1_p1 + l2 * Math.sin(p1.theta2);
      const y2_p1 = y1_p1 + l2 * Math.cos(p1.theta2);

      const x1_p2 = cx + l1 * Math.sin(p2.theta1);
      const y1_p2 = cy + l1 * Math.cos(p2.theta1);
      const x2_p2 = x1_p2 + l2 * Math.sin(p2.theta2);
      const y2_p2 = y1_p2 + l2 * Math.cos(p2.theta2);

      // Append orbital coordinate traces to trails
      p1.trail1.push({ x: x1_p1, y: y1_p1 });
      p1.trail2.push({ x: x2_p1, y: y2_p1 });
      p2.trail1.push({ x: x1_p2, y: y1_p2 });
      p2.trail2.push({ x: x2_p2, y: y2_p2 });

      // Max trail limits
      const maxTrail = 80;
      if (p1.trail1.length > maxTrail) p1.trail1.shift();
      if (p1.trail2.length > maxTrail) p1.trail2.shift();
      if (p2.trail1.length > maxTrail) p2.trail1.shift();
      if (p2.trail2.length > maxTrail) p2.trail2.shift();

      // Draw attractor traces (long-exposure)
      const drawTrail = (trail: { x: number; y: number }[], color: string) => {
        if (trail.length < 2) return;
        ctx.beginPath();
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.0;
        ctx.globalAlpha = 0.22;
        ctx.moveTo(trail[0].x, trail[0].y);
        for (let i = 1; i < trail.length; i++) {
          ctx.lineTo(trail[i].x, trail[i].y);
        }
        ctx.stroke();
        ctx.globalAlpha = 1.0;
      };

      drawTrail(p1.trail2, p1.color1);
      drawTrail(p2.trail2, p2.color1);

      // Draw mechanical metallic connector strings
      const drawPendulumArms = (x1: number, y1: number, x2: number, y2: number, c1: string, c2: string) => {
        // Pivot point
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(cx, cy, 3.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = "rgba(255, 255, 255, 0.15)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();

        // Bob 1
        ctx.beginPath();
        ctx.arc(x1, y1, 6, 0, Math.PI * 2);
        ctx.fillStyle = c2;
        ctx.fill();

        // Bob 2
        ctx.beginPath();
        ctx.arc(x2, y2, 8, 0, Math.PI * 2);
        ctx.fillStyle = c1;
        ctx.fill();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1;
        ctx.stroke();
      };

      // Draw neon pendulums on top
      drawPendulumArms(x1_p2, y1_p2, x2_p2, y2_p2, p2.color1, p2.color2);
      drawPendulumArms(x1_p1, y1_p1, x2_p1, y2_p1, p1.color1, p1.color2);

      // Display bifurcation indicator
      const distanceDivergence = Math.sqrt((x2_p1 - x2_p2) * (x2_p1 - x2_p2) + (y2_p1 - y2_p2) * (y2_p1 - y2_p2));
      ctx.fillStyle = "rgba(255, 255, 255, 0.45)";
      ctx.font = "10px monospace";
      ctx.fillText(`CHAOTIC BIFURCATION: ${distanceDivergence.toFixed(1)}px`, 15, canvas.height - 15);

      frameId = requestAnimationFrame(render);
    };

    frameId = requestAnimationFrame(render);

    const handleInteraction = (clientX: number, clientY: number, checkDrag: boolean = false) => {
      const rect = canvas.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;

      const p1 = p1Ref.current;
      const cx = canvas.width / 2;
      const cy = canvas.height / 3.2;

      const x1 = cx + l1 * Math.sin(p1.theta1);
      const y1 = cy + l1 * Math.cos(p1.theta1);
      const x2 = x1 + l2 * Math.sin(p1.theta2);
      const y2 = y1 + l2 * Math.cos(p1.theta2);

      if (checkDrag) {
        // Check if mouse grabbed Outer bob or Inner bob
        const dOuter = Math.sqrt((x - x2) * (x - x2) + (y - y2) * (y - y2));
        const dInner = Math.sqrt((x - x1) * (x - x1) + (y - y1) * (y - y1));

        if (dOuter < 18) {
          dragBobRef.current = { isDragging: true, bobIdx: 2 };
        } else if (dInner < 18) {
          dragBobRef.current = { isDragging: true, bobIdx: 1 };
        }
      }

      const drag = dragBobRef.current;
      if (drag?.isDragging) {
        if (drag.bobIdx === 1) {
          const angle = Math.atan2(x - cx, y - cy);
          p1.theta1 = angle;
          p1.omega1 = 0;
          
          // Match p2 close by to recreate fractal bifurcation
          p2Ref.current.theta1 = angle + 0.001;
          p2Ref.current.omega1 = 0;
        } else if (drag.bobIdx === 2) {
          const angle = Math.atan2(x - x1, y - y1);
          p1.theta2 = angle;
          p1.omega2 = 0;

          p2Ref.current.theta2 = angle;
          p2Ref.current.omega2 = 0;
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
      dragBobRef.current = null;
    };

    // Mobile touch dynamics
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
  }, [isActive, speed, damping]);

  return (
    <div className="relative w-full h-full bg-slate-950">
      <canvas ref={canvasRef} className="w-full h-full block cursor-grab touch-none" id="double-pendulum-canvas" />
    </div>
  );
}
