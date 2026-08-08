import React, { useEffect, useRef, useState } from "react";

interface Properties {
  isActive: boolean;
  speed: number;
  projectionDepth: number; // 1.5 to 3.0
}

export default function TesseractGrid({ isActive, speed, projectionDepth }: Properties) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mouseRef = useRef({ x: 0, y: 0, targetX: 0, targetY: 0 });

  // 16 Vertices of a unit 4D hypercube: combinations of (+-1, +-1, +-1, +-1)
  const vertices: number[][] = [];
  for (let x of [-1, 1]) {
    for (let y of [-1, 1]) {
      for (let z of [-1, 1]) {
        for (let w of [-1, 1]) {
          vertices.push([x, y, z, w]);
        }
      }
    }
  }

  // 32 Edge connections of a 4D hypercube (connect vertices differing by exactly 1 coordinate coordinate)
  const edges: [number, number][] = [];
  for (let i = 0; i < 16; i++) {
    for (let j = i + 1; j < 16; j++) {
      let diffCount = 0;
      for (let k = 0; k < 4; k++) {
        if (vertices[i][k] !== vertices[j][k]) diffCount++;
      }
      if (diffCount === 1) {
        edges.push([i, j]);
      }
    }
  }

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let frameId: number;
    let angleXY = 0;
    let angleXZ = 0;
    let angleXW = 0;
    let angleYW = 0;

    // Helper functions for 4D matrix rotations
    const rotate4D = (v: number[], aXY: number, aXZ: number, aXW: number, aYW: number) => {
      let [x, y, z, w] = v;

      // 1. Rotate in XY plane
      let cosS = Math.cos(aXY), sinS = Math.sin(aXY);
      let x1 = x * cosS - y * sinS;
      let y1 = x * sinS + y * cosS;

      // 2. Rotate in XZ plane
      cosS = Math.cos(aXZ); sinS = Math.sin(aXZ);
      let x2 = x1 * cosS - z * sinS;
      let z2 = x1 * sinS + z * cosS;

      // 3. Rotate in XW plane (4D)
      cosS = Math.cos(aXW); sinS = Math.sin(aXW);
      let x3 = x2 * cosS - w * sinS;
      let w3 = x2 * sinS + w * cosS;

      // 4. Rotate in YW plane (4D)
      cosS = Math.cos(aYW); sinS = Math.sin(aYW);
      let y4 = y1 * cosS - w3 * sinS;
      let w4 = y1 * sinS + w3 * cosS;

      return [x3, y4, z2, w4];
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
      const cy = canvas.height / 2;

      // Interpolate mouse factors
      const mouse = mouseRef.current;
      mouse.x += (mouse.targetX - mouse.x) * 0.1;
      mouse.y += (mouse.targetY - mouse.y) * 0.1;

      // Increment rotation angles
      const timeScale = 0.008 * speed;
      angleXY += timeScale * 1.5;
      angleXZ += timeScale * 0.8;
      
      // Drive 4-dimensional axes rotation via mouse coordinate displacement
      angleXW = mouse.x * Math.PI * 0.5;
      angleYW = mouse.y * Math.PI * 0.5;

      // Projects 4D vertices into 3D and then into 2D screen coordinates
      const projected2D: { x: number; y: number; z: number; w: number }[] = [];
      const scaleMultiplier = Math.min(canvas.width, canvas.height) * 0.28;

      for (let v of vertices) {
        const r = rotate4D(v, angleXY, angleXZ, angleXW, angleYW);
        const [rx, ry, rz, rw] = r;

        // 4D to 3D perspective projection
        // Use custom projection depth divisor (the 'distance' factor in higher space)
        const d4 = projectionDepth || 2.2;
        const wFactor = 1.0 / (d4 - rw);

        const x3d = rx * wFactor;
        const y3d = ry * wFactor;
        const z3d = rz * wFactor;

        // 3D to 2D screen perspective mapping
        const d3 = 2.0;
        const zFactor = 1.0 / (d3 - z3d);

        const finalX = cx + x3d * zFactor * scaleMultiplier;
        const finalY = cy + y3d * zFactor * scaleMultiplier;

        projected2D.push({ x: finalX, y: finalY, z: z3d, w: rw });
      }

      // Draw aesthetic backplane perspective grid lines (similar to the right panel in user reference mockup)
      ctx.beginPath();
      ctx.strokeStyle = "rgba(16, 185, 129, 0.035)";
      ctx.lineWidth = 1;

      // Slanted virtual perspective guide lanes radiating from bottom-left corner
      const perspectiveOriginX = 0;
      const perspectiveOriginY = canvas.height;
      for (let i = 0; i <= 12; i++) {
        const pxTarget = (i / 12) * canvas.width;
        ctx.moveTo(perspectiveOriginX, perspectiveOriginY);
        ctx.lineTo(pxTarget, 0);

        const pyTarget = (i / 12) * canvas.height;
        ctx.moveTo(perspectiveOriginX, perspectiveOriginY);
        ctx.lineTo(canvas.width, pyTarget);
      }
      ctx.stroke();

      // Draw active Tesseract Edges (32 lines total)
      // Color coded with neon purple-to-teal based on 4-dimensional coordinate depth (w & z)
      for (let edge of edges) {
        const p1 = projected2D[edge[0]];
        const p2 = projected2D[edge[1]];

        // Interpolated coloring based on average 4D depth, creating incredible holographic spatial illusion
        const avgW = (p1.w + p2.w) / 2.0;
        const avgZ = (p1.z + p2.z) / 2.0;

        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);

        // Map depth to visual hue
        const hueVal = Math.floor(130 + 100 * avgW); // shifts cyan to lavender
        ctx.strokeStyle = `hsla(${hueVal}, 85%, 65%, ${0.2 + (avgZ + 1.0) * 0.4})`;
        
        // Render inner 4D cell thinner, outer 4D cell thicker
        ctx.lineWidth = avgW < 0 ? 1.0 : 1.8;
        ctx.stroke();
      }

      // Draw active cyber-vertices (glowing nodes)
      for (let p of projected2D) {
        ctx.fillStyle = p.w > 0 ? "#38bdf8" : "#ec4899";
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.w > 0 ? 3.5 : 2.0, 0, Math.PI * 2);
        ctx.fill();
        
        if (p.w > 0) {
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 0.5;
          ctx.stroke();
        }
      }

      // Coordinates telemetry printout
      ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
      ctx.font = "9px monospace";
      ctx.fillText(`HYPER-ROTATION XW: ${angleXW.toFixed(2)}RAD | YW: ${angleYW.toFixed(2)}RAD`, 15, canvas.height - 15);

      frameId = requestAnimationFrame(render);
    };

    frameId = requestAnimationFrame(render);

    const handleMouseMove = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width;
      const y = (e.clientY - rect.top) / rect.height;
      // Convert to normalized coordinates [-1, 1]
      mouseRef.current.targetX = x * 2.0 - 1.0;
      mouseRef.current.targetY = y * 2.0 - 1.0;
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length > 0) {
        const touch = e.touches[0];
        const rect = canvas.getBoundingClientRect();
        const x = (touch.clientX - rect.left) / rect.width;
        const y = (touch.clientY - rect.top) / rect.height;
        mouseRef.current.targetX = x * 2.0 - 1.0;
        mouseRef.current.targetY = y * 2.0 - 1.0;
      }
    };

    const handleMouseLeave = () => {
      // Settle down back to neutral center
      mouseRef.current.targetX = 0;
      mouseRef.current.targetY = 0;
    };

    canvas.addEventListener("mousemove", handleMouseMove);
    canvas.addEventListener("mouseleave", handleMouseLeave);

    canvas.addEventListener("touchstart", handleTouchMove, { passive: true });
    canvas.addEventListener("touchmove", handleTouchMove, { passive: true });
    window.addEventListener("touchend", handleMouseLeave);

    return () => {
      cancelAnimationFrame(frameId);
      canvas.removeEventListener("mousemove", handleMouseMove);
      canvas.removeEventListener("mouseleave", handleMouseLeave);

      canvas.removeEventListener("touchstart", handleTouchMove);
      canvas.removeEventListener("touchmove", handleTouchMove);
      window.removeEventListener("touchend", handleMouseLeave);
    };
  }, [isActive, speed, projectionDepth]);

  return (
    <div className="relative w-full h-full bg-slate-950">
      <canvas ref={canvasRef} className="w-full h-full block cursor-crosshair touch-none" id="tesseract-canvas" />
    </div>
  );
}
