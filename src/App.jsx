import React, { useState } from "react";

import Freight from "./Freight/Freight";
import Production from "./Production/Production";
import Warehouse from "./Warehouse/Warehouse";

export default function App() {
  const [activeModule, setActiveModule] = useState("FREIGHT");

  const renderModule = () => {
    switch (activeModule) {
      case "FREIGHT":
        return <Freight />;
      case "PRODUCTION":
        return <Production />;
      case "WAREHOUSE":
        return <Warehouse />;
      default:
        return <Freight />;
    }
  };

  return (
    <div className="flex h-screen bg-black text-white font-sans overflow-hidden selection:bg-blue-500/30">
      <div className="w-20 md:w-64 bg-neutral-950 border-r border-neutral-800 flex flex-col transition-all duration-300 z-50 shadow-2xl">
        <div className="h-20 flex items-center justify-center md:justify-start md:px-6 border-b border-neutral-800">
          <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center font-bold shadow-[0_0_15px_rgba(37,99,235,0.5)]">
            V
          </div>
          <div className="hidden md:block ml-3">
            <h1 className="font-bold tracking-widest text-sm">Dash</h1>
            <p className="text-[10px] text-blue-400 font-mono">Viewer</p>
          </div>
        </div>

        <nav className="flex-1 flex flex-col gap-2 p-3 mt-4">
          <button
            onClick={() => setActiveModule("PRODUCTION")}
            className={`flex items-center gap-3 p-3 rounded-xl transition-all duration-200 group ${activeModule === "PRODUCTION" ? "bg-blue-600/10 border border-blue-500/30 text-blue-400" : "hover:bg-neutral-900 text-neutral-500 hover:text-neutral-300"}`}
          >
            <span className="text-xl group-hover:scale-110 transition-transform"></span>
            <span className="hidden md:block font-bold text-xs uppercase tracking-widest">
              Production
            </span>
          </button>

          <button
            onClick={() => setActiveModule("WAREHOUSE")}
            className={`flex items-center gap-3 p-3 rounded-xl transition-all duration-200 group ${activeModule === "WAREHOUSE" ? "bg-amber-600/10 border border-amber-500/30 text-amber-400" : "hover:bg-neutral-900 text-neutral-500 hover:text-neutral-300"}`}
          >
            <span className="text-xl group-hover:scale-110 transition-transform"></span>
            <span className="hidden md:block font-bold text-xs uppercase tracking-widest">
              Warehouse
            </span>
          </button>

          <button
            onClick={() => setActiveModule("FREIGHT")}
            className={`flex items-center gap-3 p-3 rounded-xl transition-all duration-200 group ${activeModule === "FREIGHT" ? "bg-emerald-600/10 border border-emerald-500/30 text-emerald-400" : "hover:bg-neutral-900 text-neutral-500 hover:text-neutral-300"}`}
          >
            <span className="text-xl group-hover:scale-110 transition-transform"></span>
            <span className="hidden md:block font-bold text-xs uppercase tracking-widest">
              Freight Fleet
            </span>
          </button>
        </nav>
      </div>

      <div className="flex-1 relative bg-neutral-950 overflow-hidden">
        {renderModule()}
      </div>
    </div>
  );
}
