import React, { useState, useMemo } from "react";

const nodes = [
  {
    id: "V1",
    name: "Main Plant Intake",
    cx: 50,
    cy: 300,
    targetFlow: [180, 220],
    targetPressure: [90, 100],
  },
  {
    id: "V2",
    name: "Coolant Manifold",
    cx: 200,
    cy: 150,
    targetFlow: [90, 110],
    targetPressure: [70, 80],
  },
  {
    id: "V3",
    name: "Process Manifold",
    cx: 200,
    cy: 450,
    targetFlow: [90, 110],
    targetPressure: [85, 95],
  },
  {
    id: "V4",
    name: "Chiller Unit A",
    cx: 350,
    cy: 100,
    targetFlow: [40, 50],
    targetPressure: [55, 65],
  },
  {
    id: "V5",
    name: "Chiller Unit B",
    cx: 350,
    cy: 200,
    targetFlow: [40, 50],
    targetPressure: [55, 65],
  },
  {
    id: "V6",
    name: "Assembly Wash",
    cx: 350,
    cy: 400,
    targetFlow: [50, 60],
    targetPressure: [75, 85],
  },
  {
    id: "V7",
    name: "Chemical Mix Line",
    cx: 350,
    cy: 500,
    targetFlow: [30, 40],
    targetPressure: [60, 70],
  },
  {
    id: "V8",
    name: "HP Boiler Feed",
    cx: 500,
    cy: 450,
    targetFlow: [15, 20],
    targetPressure: [110, 125],
  },
  {
    id: "V9",
    name: "Steam Generator",
    cx: 650,
    cy: 450,
    targetFlow: [15, 20],
    targetPressure: [105, 120],
  },
  {
    id: "V10",
    name: "Waste Header",
    cx: 750,
    cy: 300,
    targetFlow: [170, 210],
    targetPressure: [20, 30],
  },
];

const edges = [
  { from: "V1", to: "V2" },
  { from: "V1", to: "V3" },
  { from: "V2", to: "V4" },
  { from: "V2", to: "V5" },
  { from: "V3", to: "V6" },
  { from: "V3", to: "V7" },
  { from: "V7", to: "V8" },
  { from: "V8", to: "V9" },
  { from: "V4", to: "V10" },
  { from: "V5", to: "V10" },
  { from: "V6", to: "V10" },
  { from: "V9", to: "V10" },
];

const calculateHealthScore = (flow, pressure, targetFlow, targetPressure) => {
  const flowMid = (targetFlow[0] + targetFlow[1]) / 2;
  const flowRadius = (targetFlow[1] - targetFlow[0]) / 2;
  const flowDeviation = Math.abs(flow - flowMid) / flowRadius;

  const pressMid = (targetPressure[0] + targetPressure[1]) / 2;
  const pressRadius = (targetPressure[1] - targetPressure[0]) / 2;
  const pressDeviation = Math.abs(pressure - pressMid) / pressRadius;

  const worstDeviation = Math.max(flowDeviation, pressDeviation);
  let score = 100 - worstDeviation * 25;

  if (flow === 0 || pressure === 0) score = 0;
  return Math.max(0, Math.min(100, score));
};

const evaluateColor = (flow, pressure, targetFlow, targetPressure) => {
  const [minFlow, maxFlow] = targetFlow;
  const [minPressure, maxPressure] = targetPressure;

  if (flow === 0 || pressure < minPressure - 10 || pressure > maxPressure + 10)
    return "#ef4444";
  if (
    flow > maxFlow ||
    (flow < minFlow && pressure > maxPressure) ||
    (flow < minFlow && pressure < minPressure)
  )
    return "#f97316";
  if (
    flow < minFlow ||
    (flow >= minFlow && flow <= maxFlow && pressure < minPressure) ||
    (flow >= minFlow && flow <= maxFlow && pressure > maxPressure)
  )
    return "#eab308";
  return "#22c55e";
};

const AnalogGauge = ({ score }) => {
  const rotation = -90 + (score / 100) * 180;
  let statusText = "CRITICAL";
  let textColor = "text-red-500";

  if (score >= 40) {
    statusText = "DEGRADED";
    textColor = "text-yellow-500";
  }
  if (score >= 75) {
    statusText = "OPTIMAL";
    textColor = "text-green-500";
  }

  return (
    <div className="flex flex-col items-center justify-center w-full bg-neutral-900 border border-neutral-800 rounded-xl py-8">
      <svg viewBox="0 0 180 100" className="w-48 h-28 overflow-visible">
        <defs>
          <linearGradient id="gaugeGradient" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#ef4444" />
            <stop offset="50%" stopColor="#eab308" />
            <stop offset="100%" stopColor="#22c55e" />
          </linearGradient>
        </defs>

        <path
          d="M 10 90 A 80 80 0 0 1 170 90"
          fill="none"
          stroke="url(#gaugeGradient)"
          strokeWidth="12"
          strokeLinecap="round"
        />

        <g
          style={{
            transform: `rotate(${rotation}deg)`,
            transformOrigin: "90px 90px",
            transition: "transform 0.6s cubic-bezier(0.34, 1.56, 0.64, 1)",
          }}
        >
          <polygon points="86,90 94,90 90,20" fill="#ffffff" />
          <circle
            cx="90"
            cy="90"
            r="8"
            fill="#262626"
            stroke="#ffffff"
            strokeWidth="3"
          />
        </g>
      </svg>
      <span
        className={`text-[16px] uppercase font-bold mt-8 tracking-widest ${textColor}`}
      >
        {statusText}
      </span>
      <span className="text-[12px] text-neutral-500 font-apple mt-1">
        SYS_HLTH: {Math.round(score)}%
      </span>
    </div>
  );
};

export default function Production() {
  const [networkState, setNetworkState] = useState(() => {
    const initialState = {};
    nodes.forEach((n) => {
      initialState[n.id] = {
        flow: Math.round((n.targetFlow[0] + n.targetFlow[1]) / 2),
        pressure: Math.round((n.targetPressure[0] + n.targetPressure[1]) / 2),
      };
    });
    return initialState;
  });

  const [selectedNode, setSelectedNode] = useState("V1");

  const handleSliderChange = (metric, value) => {
    setNetworkState((prev) => ({
      ...prev,
      [selectedNode]: {
        ...prev[selectedNode],
        [metric]: parseInt(value, 10),
      },
    }));
  };

  const activeNodeDef = useMemo(
    () => nodes.find((n) => n.id === selectedNode),
    [selectedNode],
  );
  const currentNodeData = networkState[selectedNode];

  const healthScore = calculateHealthScore(
    currentNodeData.flow,
    currentNodeData.pressure,
    activeNodeDef.targetFlow,
    activeNodeDef.targetPressure,
  );

  return (
    <div className="flex flex-col md:flex-row h-screen bg-neutral-900 text-white font-sans">
      <div className="flex-1 p-8 border-r border-neutral-700 flex flex-col">
        <h2 className="text-2xl font-bold mb-2 tracking-tight">
          Plant Topology Map
        </h2>
        <p className="text-neutral-400 mb-8 text-sm">
          Nodal anomaly detection. 10 active valves.
        </p>

        <div className="flex-1 bg-neutral-800 rounded-xl p-4 border border-neutral-700 relative overflow-hidden shadow-2xl">
          <svg viewBox="0 0 800 600" className="w-full h-full drop-shadow-lg">
            {edges.map((edge, i) => {
              const fromNode = nodes.find((n) => n.id === edge.from);
              const toNode = nodes.find((n) => n.id === edge.to);
              const color = evaluateColor(
                networkState[edge.to].flow,
                networkState[edge.to].pressure,
                toNode.targetFlow,
                toNode.targetPressure,
              );

              return (
                <line
                  key={i}
                  x1={fromNode.cx}
                  y1={fromNode.cy}
                  x2={toNode.cx}
                  y2={toNode.cy}
                  stroke={color}
                  strokeWidth="6"
                  strokeLinecap="round"
                  className="transition-colors duration-500 opacity-80"
                />
              );
            })}

            {nodes.map((node) => {
              const nodeData = networkState[node.id];
              const color = evaluateColor(
                nodeData.flow,
                nodeData.pressure,
                node.targetFlow,
                node.targetPressure,
              );
              const isSelected = selectedNode === node.id;

              return (
                <g
                  key={node.id}
                  onClick={() => setSelectedNode(node.id)}
                  className="cursor-pointer transition-transform hover:scale-110"
                  style={{ transformOrigin: `${node.cx}px ${node.cy}px` }}
                >
                  {isSelected && (
                    <circle
                      cx={node.cx}
                      cy={node.cy}
                      r="22"
                      fill="none"
                      stroke="white"
                      strokeWidth="2"
                      strokeDasharray="4 4"
                      className="animate-spin-slow"
                    />
                  )}
                  <circle
                    cx={node.cx}
                    cy={node.cy}
                    r="14"
                    fill="#262626"
                    stroke={color}
                    strokeWidth="3"
                    className="transition-colors duration-300"
                  />
                  <circle cx={node.cx} cy={node.cy} r="5" fill={color} />
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      <div className="w-full md:w-[450px] bg-neutral-950 p-8 flex flex-col shadow-xl overflow-y-auto">
        <div className="mb-10">
          <h3 className="text-sm uppercase tracking-widest text-neutral-500 mb-1">
            Asset Inspector
          </h3>
          <h2 className="text-3xl font-bold text-white flex items-center gap-3">
            <span className="text-blue-500">{activeNodeDef.id}</span>
            {activeNodeDef.name}
          </h2>
        </div>

        <div className="mb-12">
          <AnalogGauge score={healthScore} />
        </div>

        <div className="mb-8 p-4 bg-neutral-800 border border-neutral-700 rounded-lg">
          <h4 className="text-xs uppercase tracking-wider text-neutral-400 mb-3">
            Ideal Operating Baseline
          </h4>
          <div className="flex gap-4">
            <div className="flex-1 bg-neutral-900 p-2 rounded text-center border border-neutral-700">
              <span className="block text-[10px] text-neutral-500 uppercase mb-1">
                Target Flow
              </span>
              <span className="font-apple text-sm text-blue-300">
                {activeNodeDef.targetFlow[0]} - {activeNodeDef.targetFlow[1]} L
              </span>
            </div>
            <div className="flex-1 bg-neutral-900 p-2 rounded text-center border border-neutral-700">
              <span className="block text-[10px] text-neutral-500 uppercase mb-1">
                Target Pressure
              </span>
              <span className="font-apple text-sm text-purple-300">
                {activeNodeDef.targetPressure[0]} -{" "}
                {activeNodeDef.targetPressure[1]} P
              </span>
            </div>
          </div>
        </div>

        <div className="space-y-10 flex-1">
          <div>
            <div className="flex justify-between mb-3">
              <label className="text-sm font-semibold text-neutral-300">
                Current Flow (L/min)
              </label>
              <span className="font-apple text-blue-400 text-lg">
                {currentNodeData.flow}
              </span>
            </div>
            <input
              type="range"
              min="0"
              max={Math.max(100, activeNodeDef.targetFlow[1] * 2)}
              value={currentNodeData.flow}
              onChange={(e) => handleSliderChange("flow", e.target.value)}
              className="w-full accent-blue-500 h-2 bg-neutral-700 rounded-lg appearance-none cursor-pointer"
            />
          </div>

          <div>
            <div className="flex justify-between mb-3">
              <label className="text-sm font-semibold text-neutral-300">
                Current Pressure (PSI)
              </label>
              <span className="font-apple text-purple-400 text-lg">
                {currentNodeData.pressure}
              </span>
            </div>
            <input
              type="range"
              min="0"
              max={Math.max(100, activeNodeDef.targetPressure[1] * 1.5)}
              value={currentNodeData.pressure}
              onChange={(e) => handleSliderChange("pressure", e.target.value)}
              className="w-full accent-purple-500 h-2 bg-neutral-700 rounded-lg appearance-none cursor-pointer"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
