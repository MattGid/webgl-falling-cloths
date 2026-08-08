import React, { useEffect, useRef } from "react";

interface Particle {
  r: number; // distance from galactic center
  theta: number; // orbit angle
  speed: number; // orbital speed
  wobbleSpeed: number;
  wobbleAmp: number;
  size: number;
  color: string;
  tx: number; // offset x from attractor
  ty: number; // offset y from attractor
  vx: number; // velocity offset
  vy: number;
}

interface Properties {
  isActive: boolean;
  speed: number;
  particleCount: number; // dynamically alter size
}

export default function GalaxyParticles({ isActive, speed, particleCount }: Properties) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particlesRef = useRef<Particle[]>([]);
  const mouseRef = useRef({ x: 0, y: 0, active: false, radius: 110 });

  useEffect(() => {
    // Generate spiral galaxy particles
    const list: Particle[] = [];
    const count = particleCount || 2000;
    const arms = 3;

    for (let i = 0; i < count; i++) {
      // Distance distribution (denser toward the nucleus)
      const r = Math.pow(Math.random(), 2.0) * 190 + 5;
      
      // Determine which spiral arm this particle belongs to
      const armIndex = i % arms;
      const baseAngle = (armIndex * (Math.PI * 2)) / arms;
      
      // Spiral twist modifier
      const spiralTwist = r * 0.045;
      const theta = baseAngle + spiralTwist + (Math.random() * 0.4 - 0.2);

      // Keplerian-like velocity: v ~ 1 / sqrt(r)
      const orbSpeed = (0.008 + (0.012 / Math.sqrt(r + 5))) * (0.8 + Math.random() * 0.4);

      // Color scheme transitions from bright white core, to vibrant blue/purple arms, to dark red clusters
      let color = "#ffffff";
      if (r < 25) {
        color = `rgb(255, ${Math.floor(210 + Math.random() * 45)}, 200)`; // Warm nuclear core
      } else if (r < 75) {
        // Bright violet/magenta
        color = `rgb(${Math.floor(180 + Math.random() * 75)}, 70, 255)`;
      } else if (r < 140) {
        // Energetic teal/blue
        color = `rgb(56, 189, ${Math.floor(220 + Math.random() * 35)})`;
      } else {
        // Deep purple/magenta clusters
        color = `rgb(${Math.floor(100 + Math.random() * 50)}, 30, 255)`;
      }

      list.push({
        r,
        theta,
        speed: orbSpeed,
        wobbleSpeed: Math.random() * 0.05,
        wobbleAmp: Math.random() * r * 0.02,
        size: Math.random() * 1.5 + 0.3,
        color,
        tx: 0,
        ty: 0,
        vx: 0,
        vy: 0,
      });
    }

    particlesRef.current = list;
  }, [particleCount]);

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

      const particles = particlesRef.current;
      const mouse = mouseRef.current;

      // Render galactic nucleus glow
      const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, 35);
      grad.addColorStop(0, "rgba(255, 255, 255, 0.25)");
      grad.addColorStop(0.3, "rgba(139, 92, 246, 0.1)");
      grad.addColorStop(1, "rgba(2, 6, 23, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, 40, 0, Math.PI * 2);
      ctx.fill();

      // Orbital updates and drawing
      for (let p of particles) {
        // Advance default angular coordinate in orbit
        p.theta += p.speed * speed;

        // Base orbital Cartesian coords
        const wobble = Math.sin(Date.now() * p.wobbleSpeed) * p.wobbleAmp;
        const orbitX = Math.cos(p.theta) * (p.r + wobble);
        const orbitY = Math.sin(p.theta) * (p.r + wobble);

        let finalX = cx + orbitX + p.tx;
        let finalY = cy + orbitY + p.ty;

        // Mouse attractor forces
        if (mouse.active) {
          const dx = mouse.x - finalX;
          const dy = mouse.y - finalY;
          const dist = Math.sqrt(dx * dx + dy * dy) || 1;

          if (dist < mouse.radius) {
            // Strong sucking gravity force
            const strength = (1.0 - dist / mouse.radius);
            const force = strength * 2.2 * speed;
            
            p.vx += (dx / dist) * force;
            p.vy += (dy / dist) * force;
          }
        }

        // Apply velocities to displacement offsets
        p.tx += p.vx;
        p.ty += p.vy;

        // Elastic friction to bring them back home to orbit
        p.vx *= 0.88;
        p.vy *= 0.88;
        p.tx *= 0.94; // slow return to center
        p.ty *= 0.94;

        // Draw particle
        ctx.fillStyle = p.color;
        ctx.fillRect(finalX, finalY, p.size, p.size);
      }

      // Draw custom visual indicator for the mouse attractor
      if (mouse.active) {
        ctx.strokeStyle = "rgba(139, 92, 246, 0.08)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(mouse.x, mouse.y, mouse.radius, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = "rgba(139, 92, 246, 0.02)";
        ctx.beginPath();
        ctx.arc(mouse.x, mouse.y, mouse.radius * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }

      frameId = requestAnimationFrame(render);
    };

    frameId = requestAnimationFrame(render);

    const handleMouseMove = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      const mouse = mouseRef.current;
      mouse.x = e.clientX - rect.left;
      mouse.y = e.clientY - rect.top;
      mouse.active = true;
    };

    const handleMouseLeave = () => {
      mouseRef.current.active = false;
    };

    // Touch support
    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length > 0) {
        const touch = e.touches[0];
        const rect = canvas.getBoundingClientRect();
        const mouse = mouseRef.current;
        mouse.x = touch.clientX - rect.left;
        mouse.y = touch.clientY - rect.top;
        mouse.active = true;
      }
    };

    const handleTouchEnd = () => {
      mouseRef.current.active = false;
    };

    canvas.addEventListener("mousemove", handleMouseMove);
    canvas.addEventListener("mouseleave", handleMouseLeave);

    canvas.addEventListener("touchstart", handleTouchMove, { passive: true });
    canvas.addEventListener("touchmove", handleTouchMove, { passive: true });
    canvas.addEventListener("touchend", handleTouchEnd);

    return () => {
      cancelAnimationFrame(frameId);
      canvas.removeEventListener("mousemove", handleMouseMove);
      canvas.removeEventListener("mouseleave", handleMouseLeave);

      canvas.removeEventListener("touchstart", handleTouchMove);
      canvas.removeEventListener("touchmove", handleTouchMove);
      canvas.removeEventListener("touchend", handleTouchEnd);
    };
  }, [isActive, speed]);

  return (
    <div className="relative w-full h-full bg-slate-950">
      <canvas ref={canvasRef} className="w-full h-full block cursor-crosshair touch-none" id="galaxy-particles-canvas" />
    </div>
  );
}
