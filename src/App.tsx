/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { PortalConfig } from "./types";
import PortalCard from "./components/PortalCard";
import { Zap, HelpCircle, Code, Copy, Check, Info, Library, ExternalLink } from "lucide-react";

const PORTALS: PortalConfig[] = [
  {
    id: "raymarch-blob",
    name: "Quantum Blob SDF",
    category: "Raymarching GL",
    description: "A real-time raymarching shader rendering multi-orbital metaballs conforming to a polynomial smooth minimum field.",
    instructions: "Move your cursor to drag the energetic electrostatic attractor. Tweak Wave Complexity to deform coordinates with trigonometric ripple noise.",
    color: "#10b981",
  },
  {
    id: "fluid-dynamics",
    name: "Incompressible Fluid Solver",
    category: "Fluid Dynamics",
    description: "Stable Fluids Navier-Stokes solver computing velocity vectors and multi-channel chemical pigment diffusion.",
    instructions: "Click or swipe through the liquid to inject momentum and drag colorful dye trails. Watch viscous turbulence swirl and evaporate organically.",
    color: "#38bdf8",
  },
  {
    id: "gravity-grid",
    name: "Spacetime Gravitational Well",
    category: "Astrophysics",
    description: "Elastic mesh warping around coordinates of extreme gravitational mass, deforming 3D perspectival coordinates.",
    instructions: "Drag to slide the massive central star. Toggle Spacetime Warp magnitude to adjust orbital satellite speeds and elliptic paths.",
    color: "#fb7185",
  },
  {
    id: "galaxy-particles",
    name: "Keplerian Spiral Attractor",
    category: "Orbital Mechanics",
    description: "A spiral galaxy of Keplerian stars orbiting under a center gravity, pulling stars towards your cursor.",
    instructions: "Move cursor across the constellation to trigger space-time warping. Stars cluster at coordinate centers before migrating home.",
    color: "#a855f7",
  },
  {
    id: "double-pendulum",
    name: "Bifurcating Chaotic Attractor",
    category: "Chaos Theory",
    description: "Double pendulums starting with a 1/1000th radian delta angle, drawing complex fractal trajectories under gravity.",
    instructions: "Drag either string bob to fling them into space with fresh kinetic momentum. Watch standard determinism fall apart after a few seconds.",
    color: "#f43f5e",
  },
  {
    id: "reaction-diffusion",
    name: "Turing Biological Labyrinth",
    category: "Morphogenesis",
    description: "Alan Turing reaction-diffusion Gray-Scott chemistry simulation breeding organic self-replicating cell lines.",
    instructions: "Click to splash concentration catalyst compound B onto feed fields. Swap grow presets below to breeder distinct morphologies.",
    color: "#ec4899",
  },
  {
    id: "magnetic-field",
    name: "Electrostatic Field Lines",
    category: "Electromagnetism",
    description: "Drawn magnetic stream lines showing electric dipole orientation mapping of positive and negative charged electrodes.",
    instructions: "Click to drop custom electrodes on empty coordinates. Drag electrodes to visually remodel local field arrow alignments.",
    color: "#0ea5e9",
  },
  {
    id: "destruction-engine",
    name: "Shedding Granular Entropy",
    category: "Thermodynamics",
    description: "Falling-sand cellular physics engine simulating Crumble erosion, Acid dissolving, or concrete additions on structures.",
    instructions: "Click and scrape to crumble solid spires. Toggle between acid, crumble drills, or steel bricks to design customized chemical reactions.",
    color: "#eab308",
  },
  {
    id: "tesseract-grid",
    name: "4D Projection Tesseract",
    category: "Higher Geometry",
    description: "A 4-dimensional hypercube rotating around XW/YW planes, projected down to 3D and mapped onto perspective lanes.",
    instructions: "Move cursor horizontally or vertically to rotate the hypercube in higher-coordinate hyperspace, shifting inner-outer volumes.",
    color: "#fb923c",
  }
];

export default function App() {
  const [focusedPortalId, setFocusedPortalId] = useState<string | null>(null);
  const [showFramerGuide, setShowFramerGuide] = useState<boolean>(false);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [copiedIframe, setCopiedIframe] = useState<boolean>(false);

  // Read current URL dynamically for Framer copy instructions
  const pageUrl = window.location.href;

  const handleCopyLink = () => {
    navigator.clipboard.writeText(pageUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleCopyIframe = () => {
    const code = `<iframe src="${pageUrl}" style="width:100%; height:900px; border:none; background:#020617" allow="accelerometer; gyro; gamepad; camera"></iframe>`;
    navigator.clipboard.writeText(code);
    setCopiedIframe(true);
    setTimeout(() => setCopiedIframe(false), 2000);
  };

  // Close focused portal if ESC is pressed
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setFocusedPortalId(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <div className="min-h-screen bg-[#050505] text-[#E0E0E0] flex flex-col font-sans select-none overflow-x-hidden">
      
      {/* Sleek Technical Top Header */}
      <header className="h-[60px] border-b border-[#222] bg-[#080808] px-6 flex items-center justify-between z-40 sticky top-0" id="main-header">
        
        <div className="flex items-center gap-3">
          <div className="logo text-[16px] font-serif italic tracking-[1px] text-[#888]">
            AXON_LABS / <span className="not-italic">Exp. 009</span>
          </div>
        </div>

        {/* Action Widgets */}
        <div className="flex items-center gap-4">
          <button
            id="toggle-guide-btn"
            onClick={() => setShowFramerGuide(!showFramerGuide)}
            className="flex items-center gap-1.5 px-3 py-1 bg-[#111] border border-[#333] hover:border-[#00FFCC]/40 text-[10px] uppercase font-mono tracking-[1px] text-[#888] hover:text-[#00FFCC] transition-all cursor-pointer h-[32px]"
          >
            <Code size={11} />
            <span>Framer Embed Toolkit</span>
          </button>
          
          <div className="flex items-center gap-2 bg-[#111] border border-[#333] rounded-full px-3 py-1 text-[10px] uppercase font-mono tracking-[1px] text-[#E0E0E0] sophisticated-status-dot">
            Active Session
          </div>
        </div>
      </header>

      {/* Guide Drawer for Framer Users */}
      {showFramerGuide && (
        <div className="bg-[#080808] border-b border-[#222] p-6 animate-in slide-in-from-top-4 duration-300" id="framer-toolkit-drawer">
          <div className="max-w-4xl mx-auto flex flex-col md:flex-row gap-6 justify-between">
            <div className="space-y-3 md:w-3/5">
              <h2 className="text-[10px] font-mono font-bold uppercase tracking-[2px] text-[#00FFCC] flex items-center gap-1.5">
                <Info size={13} />
                Framer Integration Guidelines
              </h2>
              <p className="text-[11.5px] leading-relaxed text-[#888] font-sans">
                These interactive WebGL canvases are designed to adapt seamlessly within fluid grids or relative iframe containers. 
                Integrating them into custom visual panels inside your Framer layout takes less than 60 seconds:
              </p>
              <ul className="text-[11px] font-mono text-[#666] space-y-1 bg-[#050505] p-3 border border-[#222]">
                <li>1. Drag and drop an <strong className="text-[#E0E0E0]">Embed</strong> component onto your Framer stage canvas.</li>
                <li>2. Paste the responsive WebGL URL below as the source destination.</li>
                <li>3. Standardize dimensions (height: <strong className="text-[#E0E0E0]">850px</strong>, width: <strong className="text-[#E0E0E0]">100%</strong>).</li>
                <li>4. Frame permissions are automatic. All simulations run immediately with zero friction.</li>
              </ul>
            </div>

            <div className="md:w-2/5 flex flex-col justify-center gap-3">
              {/* Copy URL widget */}
              <div className="space-y-1.5 bg-[#050505] p-3.5 border border-[#222]">
                <div className="flex items-center justify-between">
                  <span className="text-[9px] font-mono uppercase tracking-wider text-[#444]">
                    Live Portal Suite Link
                  </span>
                  <button
                    id="copy-link-btn"
                    onClick={handleCopyLink}
                    className="flex items-center gap-1 text-[9.5px] font-mono text-[#00FFCC] hover:text-[#E0E0E0] transition-colors cursor-pointer"
                  >
                    {copiedLink ? <Check size={11} /> : <Copy size={11} />}
                    <span>{copiedLink ? "Copied" : "Copy Link"}</span>
                  </button>
                </div>
                <input
                  type="text"
                  readOnly
                  value={pageUrl}
                  className="w-full bg-[#080808] border border-[#222] text-[10px] font-mono text-[#888] p-1.5 rounded-none focus:outline-none"
                />
              </div>

              {/* Copy iframe widget */}
              <div className="space-y-1.5 bg-[#050505] p-3.5 border border-[#222]">
                <div className="flex items-center justify-between">
                  <span className="text-[9px] font-mono uppercase tracking-wider text-[#444]">
                    Custom Iframe HTML Tag
                  </span>
                  <button
                    id="copy-iframe-btn"
                    onClick={handleCopyIframe}
                    className="flex items-center gap-1 text-[9.5px] font-mono text-[#00FFCC] hover:text-[#E0E0E0] transition-colors cursor-pointer"
                  >
                    {copiedIframe ? <Check size={11} /> : <Copy size={11} />}
                    <span>{copiedIframe ? "Copied Code" : "Copy Code"}</span>
                  </button>
                </div>
                <div className="bg-[#080808] border border-[#222] text-[9px] font-mono text-[#666] p-1.5 rounded-none truncate">
                  {`<iframe src="${pageUrl}" style="height:900px..." />`}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Main Portals Feed / View */}
      <main className="flex-1 max-w-7xl mx-auto w-full flex flex-col items-center justify-center p-4 sm:p-6">
        
        {/* Holographic Blurred Background overlay under maximized Focus Mode */}
        {focusedPortalId && (
          <div 
            id="focus-dim-overlay"
            className="fixed inset-0 bg-[#050505]/90 backdrop-blur-md z-40 transition-all duration-300"
            onClick={() => setFocusedPortalId(null)}
          />
        )}

        {/* 3x3 Interaction Portal Grid matching precise tile layout */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-[1px] bg-[#222] p-[1px] w-full border border-[#222]" id="portals-grid">
          {PORTALS.map((portal) => (
            <PortalCard
              key={portal.id}
              portal={portal}
              isActive={focusedPortalId === null || focusedPortalId === portal.id}
              onSelectFocus={setFocusedPortalId}
              isFocused={focusedPortalId === portal.id}
            />
          ))}
        </div>

      </main>

      {/* Cyber-footer */}
      <footer className="h-[58px] border-t border-[#222] bg-[#080808] flex items-center justify-between px-6 text-[10px] text-[#444] tracking-[1px] uppercase z-10" id="main-footer">
        <div className="flex gap-8">
          <span>FPS: 60.00</span>
          <span>GPU: ACCELERATED</span>
          <span>BUFFERS: 512MB</span>
        </div>
        <div>EST. 2026 / WEBGL_RENDER_CORE</div>
      </footer>

    </div>
  );
}
