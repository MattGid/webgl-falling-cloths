import React, { useState } from "react";
import { PortalConfig } from "../types";
import { Maximize2, Minimize2, Sliders, Zap, HelpCircle } from "lucide-react";
import RaymarchedBlob from "./RaymarchedBlob";
import FluidDynamics from "./FluidDynamics";
import GravityGrid from "./GravityGrid";
import GalaxyParticles from "./GalaxyParticles";
import DoublePendulum from "./DoublePendulum";
import ReactionDiffusion from "./ReactionDiffusion";
import MagneticField from "./MagneticField";
import DestructionEngine from "./DestructionEngine";
import TesseractGrid from "./TesseractGrid";

interface Properties {
  portal: PortalConfig;
  isActive: boolean;
  onSelectFocus: (id: string | null) => void;
  isFocused: boolean;
  key?: string;
}

export default function PortalCard({ portal, isActive, onSelectFocus, isFocused }: Properties) {
  const [speed, setSpeed] = useState<number>(1.0);
  const [showControls, setShowControls] = useState<boolean>(false);
  
  // Custom states matching variables of different portals
  const [paramValue, setParamValue] = useState<number>(0.5); // generic 0 to 1 parameter map
  const [destructionTool, setDestructionTool] = useState<"crumble" | "acid" | "concrete">("crumble");
  const [reactionPattern, setReactionPattern] = useState<"coral" | "bacteria" | "solitonic">("coral");

  const toggleControls = (e: React.MouseEvent) => {
    e.stopPropagation();
    setShowControls(!showControls);
  };

  const getPortalLabel = (toolType: string) => {
    switch (toolType) {
      case "crumble": return "Crumble Drill";
      case "acid": return "Acid Splat";
      case "concrete": return "Concrete Draw";
      default: return toolType;
    }
  };

  // Dynamically map portal components
  const renderCanvasExperience = () => {
    switch (portal.id) {
      case "raymarch-blob":
        return (
          <RaymarchedBlob 
            isActive={isActive} 
            speed={speed} 
            complexity={paramValue} 
          />
        );
      case "fluid-dynamics":
        return (
          <FluidDynamics 
            isActive={isActive} 
            speed={speed} 
            viscosity={0.001 + 0.08 * paramValue} 
          />
        );
      case "gravity-grid":
        return (
          <GravityGrid 
            isActive={isActive} 
            speed={speed} 
            massScale={0.25 + 1.5 * paramValue} 
          />
        );
      case "galaxy-particles":
        const pCount = Math.floor(1000 + 2000 * paramValue);
        return (
          <GalaxyParticles 
            isActive={isActive} 
            speed={speed} 
            particleCount={pCount} 
          />
        );
      case "double-pendulum":
        return (
          <DoublePendulum 
            isActive={isActive} 
            speed={speed} 
            damping={paramValue * 0.8} 
          />
        );
      case "reaction-diffusion":
        return (
          <ReactionDiffusion 
            isActive={isActive} 
            speed={speed} 
            patternType={reactionPattern} 
          />
        );
      case "magnetic-field":
        const cCount = Math.floor(1 + 3 * paramValue);
        return (
          <MagneticField 
            isActive={isActive} 
            speed={speed} 
            chargeCount={cCount} 
          />
        );
      case "destruction-engine":
        return (
          <DestructionEngine 
            isActive={isActive} 
            speed={speed} 
            selectedTool={destructionTool} 
          />
        );
      case "tesseract-grid":
        return (
          <TesseractGrid 
            isActive={isActive} 
            speed={speed} 
            projectionDepth={1.5 + paramValue * 1.5} 
          />
        );
      default:
        return (
          <div className="flex items-center justify-center h-full w-full bg-slate-900 border-dashed border border-slate-700 text-xs font-mono text-slate-500">
            Render Error: Experiance ID mismatch.
          </div>
        );
    }
  };

  const cardStyle = isFocused
    ? "fixed inset-4 md:inset-12 z-50 flex flex-col md:flex-row rounded-none border border-[#333] bg-[#050505] shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-300"
    : "relative group flex flex-col h-[360px] rounded-none bg-[#050505] overflow-hidden transition-all duration-300";

  return (
    <div className={cardStyle} id={`portal-card-${portal.id}`}>
      
      {/* 2D/3D Interactive Canvas Area */}
      <div className={`relative flex-1 ${isFocused ? "h-2/3 md:h-full md:w-2/3" : "h-3/5"} overflow-hidden bg-[#050505]`}>
        {renderCanvasExperience()}

        {/* Dynamic Canvas Interaction Quick Guides */}
        <div className="absolute top-2 left-3 right-3 flex items-center justify-between pointer-events-none z-10">
          <span 
            className="px-2 py-0.5 text-[8.5px] font-mono font-medium uppercase tracking-[1px] rounded-none bg-[#111] text-[#00FFCC] border border-[#333]"
            id={`${portal.id}-category-badge`}
          >
            {portal.category}
          </span>
          <span className="hidden group-hover:block text-[8.5px] font-mono text-[#666] bg-[#111] border border-[#333] px-2 py-0.5 rounded-none">
            Interactive Portal
          </span>
        </div>

        {/* Corner interaction watermark */}
        <div className="absolute bottom-2 left-3 pointer-events-none z-10">
          <span className="text-[7.5px] font-mono text-white/20 tracking-tight lowercase">
            {portal.id}.sys
          </span>
        </div>
      </div>

      {/* Info & Parameters Pane */}
      <div className={`flex flex-col p-4 bg-[#080808] ${isFocused ? "md:w-1/3 h-1/3 md:h-full border-t md:border-t-0 md:border-l border-[#222]" : "h-2/5 justify-between"}`}>
        
        <div>
          <div className="flex items-center justify-between mb-1.5" id={`${portal.id}-header`}>
            <h3 className="text-[11px] font-mono font-bold tracking-[2px] text-[#A0A0A0] uppercase group-hover:text-[#00FFCC] transition-colors">
              {portal.name}
            </h3>
            <button
              id={`${portal.id}-focus-btn`}
              onClick={() => onSelectFocus(isFocused ? null : portal.id)}
              className="p-1.5 rounded-none bg-[#111] text-[#666] hover:text-[#00FFCC] hover:bg-[#1c1c1c] border border-[#333] transition-colors cursor-pointer"
              title={isFocused ? "Minimize View" : "Maximize View"}
            >
              {isFocused ? <Minimize2 size={12} /> : <Maximize2 size={12} />}
            </button>
          </div>
          
          <p className="text-[11px] leading-relaxed text-[#888] font-sans truncate-3-lines" id={`${portal.id}-desc`}>
            {portal.description}
          </p>
        </div>

        {/* Detailed telemetry stats & instructional cards only visible when in focus (Minimized card shows shorter detail) */}
        {isFocused && (
          <div className="my-auto space-y-4 py-3 border-y border-[#222] animate-in fade-in duration-300" id={`${portal.id}-focus-pane`}>
            <div>
              <span className="block text-[8px] font-mono uppercase tracking-[2px] text-[#444] mb-1">
                Instructional Protocol
              </span>
              <p className="text-[10.5px] font-mono leading-relaxed text-[#888] bg-[#050505] p-2.5 rounded-none border border-[#222]">
                {portal.instructions}
              </p>
            </div>

            {/* Custom Control Selectors for Advanced Portals */}
            {portal.id === "destruction-engine" && (
              <div className="space-y-1.5">
                <span className="block text-[8px] font-mono uppercase tracking-[2px] text-[#444]">
                  Select Interactive Element
                </span>
                <div className="flex gap-2">
                  {(["crumble", "acid", "concrete"] as const).map((tool) => (
                    <button
                      key={tool}
                      id={`btn-tool-${tool}`}
                      onClick={() => setDestructionTool(tool)}
                      className={`flex-1 text-[9px] font-mono px-2 py-1 border rounded-none uppercase tracking-wider transition-all ${
                        destructionTool === tool
                          ? "bg-[#00FFCC]/10 border-[#00FFCC]/40 text-[#00FFCC] font-semibold"
                          : "bg-[#111] border-[#333] text-[#666] hover:text-[#A0A0A0] hover:border-[#444] hover:bg-[#151515]"
                      }`}
                    >
                      {getPortalLabel(tool)}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {portal.id === "reaction-diffusion" && (
              <div className="space-y-1.5">
                <span className="block text-[8px] font-mono uppercase tracking-[2px] text-[#444]">
                  Select Turing Growth Preset
                </span>
                <div className="flex gap-2">
                  {(["coral", "bacteria", "solitonic"] as const).map((type) => (
                    <button
                      key={type}
                      id={`btn-preset-${type}`}
                      onClick={() => setReactionPattern(type)}
                      className={`flex-1 text-[9px] font-mono px-2 py-1 border rounded-none uppercase tracking-wider transition-all ${
                        reactionPattern === type
                          ? "bg-[#00FFCC]/10 border-[#00FFCC]/40 text-[#00FFCC] font-semibold"
                          : "bg-[#111] border-[#333] text-[#666] hover:text-[#A0A0A0] hover:border-[#444] hover:bg-[#151515]"
                      }`}
                    >
                      {type}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Settings & Sliders drawer togglable */}
        <div id={`${portal.id}-controls-drawer`} className={`${isFocused ? "block" : "block mt-2"}`}>
          <div className="flex items-center justify-between mb-1.5">
            <button
              id={`${portal.id}-toggle-controls-btn`}
              onClick={toggleControls}
              className="flex items-center gap-1 text-[9px] font-mono tracking-[1.5px] uppercase text-[#666] hover:text-[#00FFCC] transition-colors"
            >
              <Sliders size={10} />
              <span>{showControls ? "Hide Parameters" : "Edit Parameters"}</span>
            </button>
            
            <span className="text-[9px] font-mono text-[#444] uppercase">
              FPS: 60
            </span>
          </div>

          {(showControls || isFocused) && (
            <div className="space-y-2 border-t border-[#222] pt-2 animate-in slide-in-from-bottom-2 duration-200">
              {/* Speed slider */}
              <div className="space-y-1">
                <div className="flex justify-between text-[8px] font-mono text-[#666] uppercase tracking-[1px]">
                  <span>Velocity Factor</span>
                  <span>{speed.toFixed(1)}x</span>
                </div>
                <input
                  id={`${portal.id}-speed-slider`}
                  type="range"
                  min="0.1"
                  max="2.5"
                  step="0.1"
                  value={speed}
                  onChange={(e) => setSpeed(parseFloat(e.target.value))}
                  className="w-full accent-[#00FFCC] bg-[#111] border border-[#222] h-1.5 cursor-pointer outline-none rounded-none"
                />
              </div>

              {/* Dynamic Parameter 2 based on Portal properties */}
              {portal.id !== "destruction-engine" && portal.id !== "reaction-diffusion" && (
                <div className="space-y-1">
                  <div className="flex justify-between text-[8px] font-mono text-[#666] uppercase tracking-[1px]">
                    <span>
                      {portal.id === "raymarch-blob" && "Wave Complexity"}
                      {portal.id === "fluid-dynamics" && "Viscous Drag"}
                      {portal.id === "gravity-grid" && "Spacetime Warp"}
                      {portal.id === "galaxy-particles" && "Galactic Density"}
                      {portal.id === "double-pendulum" && "Friction Damping"}
                      {portal.id === "magnetic-field" && "Dipole Quantity"}
                      {portal.id === "tesseract-grid" && "Projection Focal"}
                    </span>
                    <span>{(paramValue * 100).toFixed(0)}%</span>
                  </div>
                  <input
                    id={`${portal.id}-param-slider`}
                    type="range"
                    min="0.0"
                    max="1.0"
                    step="0.01"
                    value={paramValue}
                    onChange={(e) => setParamValue(parseFloat(e.target.value))}
                    className="w-full accent-[#00FFCC] bg-[#111] border border-[#222] h-1.5 cursor-pointer outline-none rounded-none"
                  />
                </div>
              )}
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
