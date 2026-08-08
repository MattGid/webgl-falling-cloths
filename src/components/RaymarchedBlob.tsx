import React, { useEffect, useRef, useState } from "react";

interface Properties {
  isActive: boolean;
  speed: number;
  complexity: number;
}

export default function RaymarchedBlob({ isActive, speed, complexity }: Properties) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [error, setError] = useState<string | null>(null);
  const mouseRef = useRef({ x: 0.0, y: 0.0, targetX: 0.0, targetY: 0.0 });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl = canvas.getContext("webgl") || (canvas.getContext("experimental-webgl") as WebGLRenderingContext | null);
    if (!gl) {
      setError("WebGL not supported in your browser/iframe.");
      return;
    }

    // Vertex Shader Source
    const vsSource = `
      attribute vec2 position;
      varying vec2 v_texcoord;
      void main() {
        v_texcoord = position * 0.5 + 0.5;
        gl_Position = vec4(position, 0.0, 1.0);
      }
    `;

    // Fragment Shader Source
    const fsSource = `
      precision highp float;
      uniform vec2 u_resolution;
      uniform float u_time;
      uniform vec2 u_mouse;
      uniform float u_complexity;
      varying vec2 v_texcoord;

      // Polynomial smooth minimum (for organic metaball merging)
      float smin(float a, float b, float k) {
        float h = max(k - abs(a - b), 0.0) / k;
        return min(a, b) - h * h * h * k * (1.0 / 6.0);
      }

      float sdSphere(vec3 p, float r) {
        return length(p) - r;
      }

      float torus(vec3 p, vec2 t) {
        vec2 q = vec2(length(p.xz) - t.x, p.y);
        return length(q) - t.y;
      }

      float map(vec3 p) {
        float t = u_time * 0.6;
        
        // Mouse attractor
        vec3 m = vec3(u_mouse * 2.2, 0.2);
        
        // Dynamic orbitals
        vec3 s1 = vec3(sin(t) * 1.3, cos(t * 0.7) * 0.8, sin(t * 1.2) * 0.5);
        vec3 s2 = vec3(cos(t * 1.1) * 1.2, sin(t * 0.9) * 0.8, cos(t * 0.4) * 0.6);
        
        // Dynamic orbital torus or wobble
        float d1 = sdSphere(p - s1, 0.5 + 0.1 * sin(u_time * 2.0));
        float d2 = sdSphere(p - s2, 0.4 + 0.1 * cos(u_time * 3.0));
        float d3 = sdSphere(p - m, 0.45);
        
        // Variable geometry based on complexity
        float shapeBlend = smin(d1, d2, 0.65);
        shapeBlend = smin(shapeBlend, d3, 0.65);
        
        if (u_complexity > 0.5) {
          // Add a subtle wave pattern matching atomic energy fields
          float wave = sin(p.x * 3.0 + u_time) * cos(p.y * 3.0 + u_time) * 0.08 * u_complexity;
          shapeBlend += wave;
        }
        
        return shapeBlend;
      }

      vec3 getNormal(vec3 p) {
        vec2 e = vec2(0.001, 0.0);
        float d = map(p);
        return normalize(vec3(
          map(p + e.xyy) - map(p - e.xyy),
          map(p + e.yxy) - map(p - e.yxy),
          map(p + e.yyx) - map(p - e.yyx)
        ));
      }

      void main() {
        vec2 uv = (gl_FragCoord.xy - 0.5 * u_resolution.xy) / u_resolution.y;
        
        // Ray Setup
        vec3 ro = vec3(0.0, 0.0, -4.5); // ray origin (camera back)
        vec3 rd = normalize(vec3(uv, 1.2)); // ray direction
        
        // Raymarching
        float dTravel = 0.0;
        float dMin = 0.001;
        float dMax = 12.0;
        vec3 p = ro;
        bool hit = false;
        
        for (int i = 0; i < 48; i++) {
          p = ro + rd * dTravel;
          float d = map(p);
          if (d < dMin) {
            hit = true;
            break;
          }
          dTravel += d;
          if (dTravel > dMax) break;
        }
        
        // Background color - dark space lab
        vec3 color = vec3(0.02, 0.03, 0.05) + vec3(0.0, 0.02, 0.01) * (uv.y + 0.5);
        
        if (hit) {
          vec3 n = getNormal(p);
          vec3 lightPos = vec3(2.0, 4.0, -3.0);
          vec3 l = normalize(lightPos - p);
          
          // Lambert shading
          float diff = max(dot(n, l), 0.0);
          
          // Specular (Phong)
          vec3 viewDir = normalize(ro - p);
          vec3 reflectDir = reflect(-l, n);
          float spec = pow(max(dot(viewDir, reflectDir), 0.0), 16.0);
          
          // Color based on normal coordinates and depth (electromagnetic styling)
          vec3 baseColor = vec3(0.0, 0.85, 0.5); // Atomic green
          baseColor = mix(baseColor, vec3(0.0, 0.4, 0.9), abs(n.z)); // mix into energetic blue
          
          // Soft pulse
          baseColor += vec3(0.1, 0.2, 0.1) * sin(p.y * 10.0 + u_time);
          
          vec3 ambient = vec3(0.05, 0.1, 0.08);
          color = ambient + baseColor * diff + vec3(1.0) * spec * 0.45;
          
          // Depth glow (energy shield)
          color += vec3(0.0, 0.3, 0.2) * (1.0 - (dTravel / 6.0));
        } else {
          // Atmosphere/Glow effect around the center blobs
          float centerDist = length(uv - (u_mouse * u_resolution.x/u_resolution.y * 0.2));
          color += vec3(0.0, 0.1, 0.08) / (centerDist * 4.0 + 1.0);
        }
        
        gl_FragColor = vec4(color, 1.0);
      }
    `;

    // Compile Helper
    const compileShader = (source: string, type: number) => {
      const shader = gl.createShader(type);
      if (!shader) return null;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        const log = gl.getShaderInfoLog(shader);
        gl.deleteShader(shader);
        throw new Error(`Shader compile error: ${log}`);
      }
      return shader;
    };

    let program: WebGLProgram | null = null;
    try {
      const vs = compileShader(vsSource, gl.VERTEX_SHADER);
      const fs = compileShader(fsSource, gl.FRAGMENT_SHADER);
      if (!vs || !fs) return;

      program = gl.createProgram();
      if (!program) return;
      gl.attachShader(program, vs);
      gl.attachShader(program, fs);
      gl.linkProgram(program);

      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        throw new Error(`Program link error: ${gl.getProgramInfoLog(program)}`);
      }
    } catch (err: any) {
      setError(err?.message || "Shader compilation failed.");
      return;
    }

    const positionAttribute = gl.getAttribLocation(program, "position");
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    const uResolution = gl.getUniformLocation(program, "u_resolution");
    const uTime = gl.getUniformLocation(program, "u_time");
    const uMouse = gl.getUniformLocation(program, "u_mouse");
    const uComplexity = gl.getUniformLocation(program, "u_complexity");

    let animationFrameId: number;
    let startTime = Date.now();
    let accumulatedTime = 0;

    const resize = () => {
      const displayWidth = canvas.clientWidth;
      const displayHeight = canvas.clientHeight;
      if (canvas.width !== displayWidth || canvas.height !== displayHeight) {
        canvas.width = displayWidth;
        canvas.height = displayHeight;
        gl.viewport(0, 0, canvas.width, canvas.height);
      }
    };

    const render = () => {
      if (!isActive) {
        animationFrameId = requestAnimationFrame(render);
        return;
      }
      resize();

      gl.clearColor(0.02, 0.03, 0.05, 1.0);
      gl.clear(gl.COLOR_BUFFER_BIT);

      gl.useProgram(program);

      // Smooth mouse interpolation
      const mouse = mouseRef.current;
      mouse.x += (mouse.targetX - mouse.x) * 0.1;
      mouse.y += (mouse.targetY - mouse.y) * 0.1;

      // Update time
      const elapsed = (Date.now() - startTime) / 1000;
      startTime = Date.now();
      accumulatedTime += elapsed * speed;

      gl.uniform2f(uResolution, canvas.width, canvas.height);
      gl.uniform1f(uTime, accumulatedTime);
      gl.uniform2f(uMouse, mouse.x, mouse.y);
      gl.uniform1f(uComplexity, complexity);

      gl.enableVertexAttribArray(positionAttribute);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.vertexAttribPointer(positionAttribute, 2, gl.FLOAT, false, 0, 0);

      gl.drawArrays(gl.TRIANGLES, 0, 6);

      animationFrameId = requestAnimationFrame(render);
    };

    animationFrameId = requestAnimationFrame(render);

    const handleMouseMove = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width;
      const y = (e.clientY - rect.top) / rect.height;
      // Convert to -1.0 to 1.0 range based on standard coordinates (WebGL inversion)
      mouseRef.current.targetX = x * 2.0 - 1.0;
      mouseRef.current.targetY = -(y * 2.0 - 1.0);
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length > 0) {
        const touch = e.touches[0];
        const rect = canvas.getBoundingClientRect();
        const x = (touch.clientX - rect.left) / rect.width;
        const y = (touch.clientY - rect.top) / rect.height;
        mouseRef.current.targetX = x * 2.0 - 1.0;
        mouseRef.current.targetY = -(y * 2.0 - 1.0);
      }
    };

    canvas.addEventListener("mousemove", handleMouseMove);
    canvas.addEventListener("touchmove", handleTouchMove, { passive: true });

    return () => {
      cancelAnimationFrame(animationFrameId);
      canvas.removeEventListener("mousemove", handleMouseMove);
      canvas.removeEventListener("touchmove", handleTouchMove);
      if (gl && program) {
        gl.deleteBuffer(buffer);
        gl.deleteProgram(program);
      }
    };
  }, [isActive, speed, complexity]);

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center h-full w-full bg-slate-950 p-6 text-center text-xs font-mono text-emerald-400">
        <span className="text-red-400 mb-2">Error starting WebGL Portal:</span>
        <span className="opacity-80 max-w-xs break-all">{error}</span>
        <span className="mt-4 opacity-50">Please open in a new tab or refresh.</span>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full bg-slate-950">
      <canvas ref={canvasRef} className="w-full h-full block cursor-crosshair touch-none" id="webgl-raymarch-canvas" />
    </div>
  );
}
