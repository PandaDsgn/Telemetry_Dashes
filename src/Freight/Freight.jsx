import React, { useState, useRef, useMemo, useEffect } from "react";

const hqNode = { id: "HQ-01", name: "MAIN OFFICE", cx: 400, cy: 50 };

const destinations = [
  { id: "HUB-01", name: "Main Plant Intake", cx: 150, cy: 150 },
  { id: "HUB-02", name: "Cold Storage Dock", cx: 150, cy: 450 },
  { id: "HUB-03", name: "Heavy Assembly Hub", cx: 400, cy: 180 },
  { id: "HUB-04", name: "Central Sorting", cx: 400, cy: 350 },
  { id: "HUB-05", name: "Chemical Depot", cx: 400, cy: 520 },
  { id: "HUB-06", name: "Eastern Outpost", cx: 650, cy: 200 },
  { id: "HUB-07", name: "Retail Distribution", cx: 650, cy: 400 },
];

const allRoutes = [
  { from: "HUB-01", to: "HUB-04" },
  { from: "HUB-02", to: "HUB-04" },
  { from: "HUB-04", to: "HUB-06" },
  { from: "HUB-04", to: "HUB-07" },
  { from: "HUB-03", to: "HUB-06" },
  { from: "HUB-05", to: "HUB-07" },
];

const FLEET_CONFIG = {
  FTL: {
    id: "TRK-FTL",
    name: "Full Truckload",
    color: "#8b5cf6",
    routeSegments: [
      { from: "HUB-01", to: "HUB-04" },
      { from: "HUB-04", to: "HUB-07" },
    ],
    validStops: ["HUB-01", "HUB-07"],
  },
  PTL: {
    id: "TRK-PTL",
    name: "Partial Truckload",
    color: "#10b981",
    routeSegments: [
      { from: "HUB-02", to: "HUB-04" },
      { from: "HUB-04", to: "HUB-06" },
      { from: "HUB-06", to: "HUB-03" },
    ],
    validStops: ["HUB-02", "HUB-04", "HUB-06", "HUB-03"],
  },
};

const STATUS_OPTIONS = [
  {
    group: "Delivery Success",
    options: [
      "Delivered - Signed",
      "Delivered - Safe Drop",
      "Delivered - Dock Received",
      "Delivered - Locker/Mailroom",
    ],
  },
  {
    group: "Transit & Hub States",
    options: [
      "Origin Picked Up",
      "Loaded on Truck",
      "Arrived at Hub",
      "Unloaded at Hub",
      "Out for Delivery",
    ],
  },
  {
    group: "Customer Exceptions",
    options: [
      "Attempted - Customer Unavailable",
      "Attempted - Business Closed",
      "Incorrect / Incomplete Address",
      "No Access / Security",
    ],
  },
  {
    group: "Package Exceptions",
    options: [
      "Damaged - Refused by Customer",
      "Damaged - Accepted with Notations",
      "Shortage / Partial Delivery",
      "Overage",
      "Missing / Lost Tag",
      "Rejected - Condition Breach",
    ],
  },
  {
    group: "Operational Delays",
    options: ["Weather / Traffic Delay", "Vehicle Breakdown"],
  },
];

const getStatusColor = (status) => {
  if (status.includes("Delivered")) return "text-emerald-400";
  if (
    status.includes("Damaged") ||
    status.includes("Missing") ||
    status.includes("Rejected") ||
    status.includes("Incorrect") ||
    status.includes("No Access")
  )
    return "text-red-400";
  if (
    status.includes("Attempted") ||
    status.includes("Delay") ||
    status.includes("Breakdown") ||
    status.includes("Shortage") ||
    status.includes("Overage")
  )
    return "text-amber-400";
  return "text-blue-400";
};

const getDistanceToSegment = (px, py, x1, y1, x2, y2) => {
  const A = px - x1;
  const B = py - y1;
  const C = x2 - x1;
  const D = y2 - y1;
  const dot = A * C + B * D;
  const lenSq = C * C + D * D;
  let param = -1;
  if (lenSq !== 0) param = dot / lenSq;
  let xx, yy;
  if (param < 0) {
    xx = x1;
    yy = y1;
  } else if (param > 1) {
    xx = x2;
    yy = y2;
  } else {
    xx = x1 + param * C;
    yy = y1 + param * D;
  }
  const dx = px - xx;
  const dy = py - yy;
  return Math.sqrt(dx * dx + dy * dy);
};

const evaluateSecurity = (truckType, data, currentHubId, distToRoute) => {
  const { doorState, ldrLevel, duration } = data;
  const config = FLEET_CONFIG[truckType];
  const isValidStop = currentHubId && config.validStops.includes(currentHubId);

  let devStatus = null;
  if (distToRoute > 80)
    devStatus = {
      score: 10,
      color: "#ef4444",
      status: "MAJOR DEVIATION",
      msg: "Truck severely off assigned route. HQ ALERTED.",
      alertHq: true,
    };
  else if (distToRoute > 30)
    devStatus = {
      score: 60,
      color: "#eab308",
      status: "MINOR DEVIATION",
      msg: "Truck deviating from planned route.",
      alertHq: false,
    };

  if (!isValidStop && doorState === "Open")
    return {
      score: 5,
      color: "#ef4444",
      status: "CRITICAL BREACH",
      msg: `Unauthorized door open outside assigned customer stops. HQ ALERTED.`,
      alertHq: true,
    };
  if (!isValidStop && doorState === "Closed" && ldrLevel > 20)
    return {
      score: 10,
      color: "#ef4444",
      status: "HULL COMPROMISED",
      msg: "Light seepage detected while doors locked on road. HQ ALERTED.",
      alertHq: true,
    };
  if (devStatus && devStatus.alertHq) return devStatus;

  if (isValidStop && doorState === "Open") {
    if (duration > 20)
      return {
        score: 40,
        color: "#f97316",
        status: "WARNING",
        msg: "Unload time exceeds ML prediction of 20m.",
        alertHq: false,
      };
    return {
      score: 85,
      color: "#22c55e",
      status: "UNLOADING",
      msg: "Authorized unloading at valid customer stop.",
      alertHq: false,
    };
  }

  if (devStatus) return devStatus;
  return {
    score: 100,
    color: "#3b82f6",
    status: "SECURE",
    msg: "All systems nominal. Asset secured on planned route.",
    alertHq: false,
  };
};

const ThreatGauge = ({ score, color, status }) => {
  const rotation = -90 + (score / 100) * 180;
  return (
    <div className="flex flex-col items-center justify-center w-full bg-neutral-900 border border-neutral-800 rounded-xl py-8 shadow-inner">
      <svg viewBox="0 0 180 100" className="w-48 h-28 overflow-visible">
        <defs>
          <linearGradient id="threatGradient" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#ef4444" />
            <stop offset="50%" stopColor="#f97316" />
            <stop offset="100%" stopColor="#3b82f6" />
          </linearGradient>
        </defs>
        <path
          d="M 10 90 A 80 80 0 0 1 170 90"
          fill="none"
          stroke="url(#threatGradient)"
          strokeWidth="12"
          strokeLinecap="round"
        />
        <g
          style={{
            transform: `rotate(${rotation}deg)`,
            transformOrigin: "90px 90px",
            transition: "transform 0.3s cubic-bezier(0.34, 1.56, 0.64, 1)",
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
        className="text-[16px] uppercase font-bold mt-8 tracking-widest transition-colors"
        style={{ color }}
      >
        {status}
      </span>
    </div>
  );
};

export default function Freight() {
  const svgRef = useRef(null);

  const [activeTab, setActiveTab] = useState("FTL");
  const [inspectorView, setInspectorView] = useState("telematics");

  const [draggingTruck, setDraggingTruck] = useState(null);
  const dragOffset = useRef({ x: 0, y: 0 });

  const [scannedPackage, setScannedPackage] = useState(null);
  const [selectedStatusInput, setSelectedStatusInput] = useState("");

  const [fleetState, setFleetState] = useState({
    FTL: {
      x: destinations[0].cx,
      y: destinations[0].cy,
      doorState: "Closed",
      ldrLevel: 0,
      duration: 0,
      manifest: [
        {
          id: "EPC-9901",
          desc: "High-Value Server Rack",
          status: "In Transit",
          prevStatus: null,
        },
      ],
    },
    PTL: {
      x: destinations[1].cx,
      y: destinations[1].cy,
      doorState: "Closed",
      ldrLevel: 0,
      duration: 0,
      manifest: [
        {
          id: "EPC-4421",
          desc: "Auto Parts (Pallet A)",
          status: "In Transit",
          prevStatus: null,
        },
        {
          id: "EPC-4422",
          desc: "Auto Parts (Pallet B)",
          status: "In Transit",
          prevStatus: null,
        },
        {
          id: "EPC-8830",
          desc: "Industrial Lubricants",
          status: "In Transit",
          prevStatus: null,
        },
      ],
    },
  });

  const updateTruckData = (truckId, metric, value) => {
    setFleetState((prev) => ({
      ...prev,
      [truckId]: { ...prev[truckId], [metric]: value },
    }));
  };

  const submitPackageStatus = (truckId, pkgId) => {
    if (!selectedStatusInput) return;
    setFleetState((prev) => {
      const truck = prev[truckId];
      const updatedManifest = truck.manifest.map((pkg) => {
        if (pkg.id === pkgId)
          return {
            ...pkg,
            prevStatus: pkg.status,
            status: selectedStatusInput,
          };
        return pkg;
      });
      return { ...prev, [truckId]: { ...truck, manifest: updatedManifest } };
    });
    setScannedPackage(null);
    setSelectedStatusInput("");
  };

  const undoPackageStatus = (truckId, pkgId) => {
    setFleetState((prev) => {
      const truck = prev[truckId];
      const updatedManifest = truck.manifest.map((pkg) => {
        if (pkg.id === pkgId && pkg.prevStatus)
          return { ...pkg, status: pkg.prevStatus, prevStatus: null };
        return pkg;
      });
      return { ...prev, [truckId]: { ...truck, manifest: updatedManifest } };
    });
  };

  const getMinDistToRoute = (truckType, px, py) => {
    const segments = FLEET_CONFIG[truckType].routeSegments;
    let minDist = Infinity;
    segments.forEach((seg) => {
      const p1 = destinations.find((d) => d.id === seg.from);
      const p2 = destinations.find((d) => d.id === seg.to);
      const dist = getDistanceToSegment(px, py, p1.cx, p1.cy, p2.cx, p2.cy);
      if (dist < minDist) minDist = dist;
    });
    return minDist;
  };

  const getCurrentHub = (px, py) =>
    destinations.find(
      (hub) => Math.sqrt((hub.cx - px) ** 2 + (hub.cy - py) ** 2) < 30,
    );

  const getSvgCoordinates = (clientX, clientY) => {
    if (!svgRef.current) return { x: 0, y: 0 };
    const rect = svgRef.current.getBoundingClientRect();
    const scaleX = 800 / rect.width;
    const scaleY = 600 / rect.height;
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDownTruck = (e, truckId) => {
    e.stopPropagation();
    e.target.setPointerCapture(e.pointerId);
    setDraggingTruck(truckId);
    setActiveTab(truckId);

    const pt = getSvgCoordinates(e.clientX, e.clientY);
    dragOffset.current = {
      x: pt.x - fleetState[truckId].x,
      y: pt.y - fleetState[truckId].y,
    };
  };

  const handlePointerMoveSVG = (e) => {
    if (!draggingTruck) return;
    const pt = getSvgCoordinates(e.clientX, e.clientY);
    updateTruckData(draggingTruck, "x", pt.x - dragOffset.current.x);
    updateTruckData(draggingTruck, "y", pt.y - dragOffset.current.y);
  };

  const handlePointerUpSVG = () => {
    setDraggingTruck(null);
  };

  const ftlHub = getCurrentHub(fleetState.FTL.x, fleetState.FTL.y);
  const ptlHub = getCurrentHub(fleetState.PTL.x, fleetState.PTL.y);
  const ftlSecurity = evaluateSecurity(
    "FTL",
    fleetState.FTL,
    ftlHub?.id,
    getMinDistToRoute("FTL", fleetState.FTL.x, fleetState.FTL.y),
  );
  const ptlSecurity = evaluateSecurity(
    "PTL",
    fleetState.PTL,
    ptlHub?.id,
    getMinDistToRoute("PTL", fleetState.PTL.x, fleetState.PTL.y),
  );

  const activeData = fleetState[activeTab];
  const activeSecurity = activeTab === "FTL" ? ftlSecurity : ptlSecurity;
  const activeHub = activeTab === "FTL" ? ftlHub : ptlHub;
  const config = FLEET_CONFIG[activeTab];
  const isHqAlarmed = ftlSecurity.alertHq || ptlSecurity.alertHq;

  const isAtValidStop = activeHub && config.validStops.includes(activeHub.id);

  return (
    <div className="flex flex-col md:flex-row h-screen bg-neutral-950 text-white font-sans selection:bg-blue-500/30">
      <div className="flex-1 p-8 border-r border-neutral-800 flex flex-col">
        <h2 className="text-2xl font-bold mb-2 tracking-tight">
          Active Fleet Topology
        </h2>
        <p className="text-neutral-500 mb-8 text-sm font-apple tracking-wide">
          SEC_NET // HQ OVERVIEW
        </p>

        <div className="flex-1 bg-neutral-900 rounded-xl border border-neutral-800 relative overflow-hidden shadow-2xl">
          <svg
            ref={svgRef}
            viewBox="0 0 800 600"
            className="w-full h-full touch-none"
            onPointerMove={handlePointerMoveSVG}
            onPointerUp={handlePointerUpSVG}
            onPointerLeave={handlePointerUpSVG}
          >
            {allRoutes.map((route, i) => {
              const fromNode = destinations.find((n) => n.id === route.from);
              const toNode = destinations.find((n) => n.id === route.to);
              return (
                <line
                  key={i}
                  x1={fromNode.cx}
                  y1={fromNode.cy}
                  x2={toNode.cx}
                  y2={toNode.cy}
                  stroke="#27272a"
                  strokeWidth="4"
                  strokeDasharray="4 4"
                />
              );
            })}
            {config.routeSegments.map((route, i) => {
              const fromNode = destinations.find((n) => n.id === route.from);
              const toNode = destinations.find((n) => n.id === route.to);
              return (
                <line
                  key={`active-${i}`}
                  x1={fromNode.cx}
                  y1={fromNode.cy}
                  x2={toNode.cx}
                  y2={toNode.cy}
                  stroke={config.color}
                  strokeWidth="8"
                  strokeLinecap="round"
                  className="opacity-30"
                />
              );
            })}

            {ftlSecurity.alertHq && (
              <line
                x1={fleetState.FTL.x}
                y1={fleetState.FTL.y}
                x2={hqNode.cx}
                y2={hqNode.cy}
                stroke="#ef4444"
                strokeWidth="3"
                strokeDasharray="8 8"
                className="animate-pulse"
              />
            )}
            {ptlSecurity.alertHq && (
              <line
                x1={fleetState.PTL.x}
                y1={fleetState.PTL.y}
                x2={hqNode.cx}
                y2={hqNode.cy}
                stroke="#ef4444"
                strokeWidth="3"
                strokeDasharray="8 8"
                className="animate-pulse"
              />
            )}

            <g transform={`translate(${hqNode.cx}, ${hqNode.cy})`}>
              {isHqAlarmed && (
                <circle
                  cx="0"
                  cy="0"
                  r="50"
                  fill="#ef4444"
                  fillOpacity="0.2"
                  className="animate-ping"
                />
              )}
              <rect
                x="-70"
                y="-20"
                width="140"
                height="40"
                rx="6"
                fill="#171717"
                stroke={isHqAlarmed ? "#ef4444" : "#52525b"}
                strokeWidth="3"
                className="shadow-2xl"
              />
              <text
                x="0"
                y="5"
                fill={isHqAlarmed ? "#ef4444" : "#a1a1aa"}
                fontSize="14"
                fontFamily="applespace"
                textAnchor="middle"
                fontWeight="bold"
                className="pointer-events-none select-none"
              >
                {hqNode.name}
              </text>
            </g>

            {destinations.map((node) => {
              const isValidStopForActive = config.validStops.includes(node.id);
              const isOccupiedByActive = activeHub && activeHub.id === node.id;
              return (
                <g key={node.id}>
                  {isOccupiedByActive && (
                    <circle
                      cx={node.cx}
                      cy={node.cy}
                      r="35"
                      fill={config.color}
                      fillOpacity="0.2"
                      className="animate-pulse"
                    />
                  )}
                  <rect
                    x={node.cx - 20}
                    y={node.cy - 20}
                    width="40"
                    height="40"
                    rx="4"
                    fill="#171717"
                    stroke={isValidStopForActive ? config.color : "#3f3f46"}
                    strokeWidth="3"
                  />
                  <text
                    x={node.cx}
                    y={node.cy + 40}
                    fill="#a1a1aa"
                    fontSize="12"
                    fontFamily="applespace"
                    textAnchor="middle"
                    className="pointer-events-none font-bold select-none"
                  >
                    {node.id}
                  </text>
                </g>
              );
            })}

            <g
              transform={`translate(${fleetState.FTL.x}, ${fleetState.FTL.y})`}
              onPointerDown={(e) => handlePointerDownTruck(e, "FTL")}
              className="cursor-grab"
            >
              <circle
                cx="0"
                cy="0"
                r="24"
                fill={ftlSecurity.color}
                fillOpacity={activeTab === "FTL" ? "0.3" : "0.1"}
                stroke={ftlSecurity.color}
                strokeWidth={activeTab === "FTL" ? "2" : "0"}
                strokeDasharray="4 4"
                className={activeTab === "FTL" ? "animate-spin-slow" : ""}
              />
              <rect
                x="-14"
                y="-10"
                width="28"
                height="20"
                rx="4"
                fill={ftlSecurity.color}
                stroke="#fff"
                strokeWidth="2"
                className="pointer-events-none"
              />
              <text
                x="0"
                y="-18"
                fill={ftlSecurity.color}
                fontSize="12"
                fontFamily="applespace"
                textAnchor="middle"
                fontWeight="bold"
                className="pointer-events-none select-none"
              >
                FTL
              </text>
            </g>

            <g
              transform={`translate(${fleetState.PTL.x}, ${fleetState.PTL.y})`}
              onPointerDown={(e) => handlePointerDownTruck(e, "PTL")}
              className="cursor-grab"
            >
              <circle
                cx="0"
                cy="0"
                r="24"
                fill={ptlSecurity.color}
                fillOpacity={activeTab === "PTL" ? "0.3" : "0.1"}
                stroke={ptlSecurity.color}
                strokeWidth={activeTab === "PTL" ? "2" : "0"}
                strokeDasharray="4 4"
                className={activeTab === "PTL" ? "animate-spin-slow" : ""}
              />
              <polygon
                points="-12,-8 12,-8 16,4 16,8 -12,8"
                fill={ptlSecurity.color}
                stroke="#fff"
                strokeWidth="2"
                className="pointer-events-none"
              />
              <text
                x="0"
                y="-18"
                fill={ptlSecurity.color}
                fontSize="12"
                fontFamily="applespace"
                textAnchor="middle"
                fontWeight="bold"
                className="pointer-events-none select-none"
              >
                PTL
              </text>
            </g>
          </svg>
        </div>
      </div>

      <div className="w-full md:w-[450px] bg-neutral-900 flex flex-col shadow-2xl border-l border-neutral-800">
        <div className="flex border-b border-neutral-800">
          <button
            onClick={() => setActiveTab("FTL")}
            className={`flex-1 py-4 font-apple text-sm font-bold transition-colors ${activeTab === "FTL" ? "bg-neutral-800 text-purple-400 border-b-2 border-purple-500" : "text-neutral-500 hover:bg-neutral-800/50"}`}
          >
            TRK-FTL {ftlSecurity.alertHq && "⚠️"}
          </button>
          <button
            onClick={() => setActiveTab("PTL")}
            className={`flex-1 py-4 font-apple text-sm font-bold transition-colors ${activeTab === "PTL" ? "bg-neutral-800 text-emerald-400 border-b-2 border-emerald-500" : "text-neutral-500 hover:bg-neutral-800/50"}`}
          >
            TRK-PTL {ptlSecurity.alertHq && "⚠️"}
          </button>
        </div>

        <div className="flex bg-neutral-950 p-2 border-b border-neutral-800">
          <button
            onClick={() => setInspectorView("telematics")}
            className={`flex-1 py-2 text-xs font-bold uppercase tracking-widest rounded transition-colors ${inspectorView === "telematics" ? "bg-blue-600/20 text-blue-400" : "text-neutral-500 hover:text-white"}`}
          >
            HQ Telematics
          </button>
          <button
            onClick={() => {
              setInspectorView("driverApp");
              setScannedPackage(null);
              setSelectedStatusInput("");
            }}
            className={`flex-1 py-2 text-xs font-bold uppercase tracking-widest rounded transition-colors ${inspectorView === "driverApp" ? "bg-emerald-600/20 text-emerald-400" : "text-neutral-500 hover:text-white"}`}
          >
            Driver Mobile App
          </button>
        </div>

        <div className="p-8 overflow-y-auto flex-1">
          {inspectorView === "telematics" && (
            <div className="animate-fade-in">
              <div className="mb-6 border-b border-neutral-800 pb-6">
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h3 className="text-xs uppercase tracking-widest text-neutral-500 mb-2">
                      Target Asset
                    </h3>
                    <h2 className="text-2xl font-bold text-white">
                      <span
                        style={{ color: config.color }}
                        className="font-apple text-sm block"
                      >
                        {config.id}
                      </span>
                      {config.name}
                    </h2>
                  </div>
                  <div
                    className={`p-2 rounded border font-apple text-[10px] text-center w-24 ${activeSecurity.alertHq ? "bg-red-900/30 border-red-500 text-red-500 animate-pulse" : "bg-neutral-800 border-neutral-700 text-neutral-500"}`}
                  >
                    HQ LINK: <br />{" "}
                    {activeSecurity.alertHq ? "ACTIVE ALARM" : "STANDBY"}
                  </div>
                </div>
                <div
                  className={`p-3 rounded-md border font-apple text-xs flex justify-between items-center ${activeHub ? (config.validStops.includes(activeHub.id) ? "bg-blue-900/20 border-blue-800/50 text-blue-400" : "bg-red-900/20 border-red-800/50 text-red-400") : "bg-neutral-800 border-neutral-700 text-neutral-300"}`}
                >
                  <span>CURRENT LOC:</span>
                  <span className="font-bold">
                    {activeHub
                      ? `GEOFENCE: ${activeHub.id}`
                      : "IN TRANSIT (HIGHWAY)"}
                  </span>
                </div>
              </div>

              <div className="mb-6">
                <ThreatGauge
                  score={activeSecurity.score}
                  color={activeSecurity.color}
                  status={activeSecurity.status}
                />
                <div className="mt-4 p-3 bg-neutral-950 border border-neutral-800 rounded-lg text-center">
                  <span className="font-apple text-xs text-neutral-400">
                    {activeSecurity.msg}
                  </span>
                </div>
              </div>

              <div className="space-y-8 border-t border-neutral-800 pt-8">
                <div>
                  <label className="text-xs uppercase font-semibold text-neutral-400 tracking-wider block mb-3">
                    Hall Effect Door Sensor
                  </label>
                  <div className="flex bg-neutral-950 rounded-lg p-1 border border-neutral-800">
                    {["Closed", "Open"].map((state) => (
                      <button
                        key={state}
                        onClick={() =>
                          updateTruckData(activeTab, "doorState", state)
                        }
                        className={`flex-1 py-2 text-sm font-apple rounded-md transition-all ${activeData.doorState === state ? (state === "Open" ? "bg-orange-500 text-white" : "bg-neutral-700 text-white") : "text-neutral-500 hover:text-white"}`}
                      >
                        {state === "Closed"
                          ? "SECURED (CLOSED)"
                          : "BREACHED (OPEN)"}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="flex justify-between mb-3">
                    <label className="text-xs uppercase font-semibold text-neutral-400 tracking-wider">
                      Internal LDR Level
                    </label>
                    <span className="font-apple text-yellow-400 text-sm">
                      {activeData.ldrLevel}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={activeData.ldrLevel}
                    onChange={(e) =>
                      updateTruckData(
                        activeTab,
                        "ldrLevel",
                        parseInt(e.target.value),
                      )
                    }
                    className="w-full accent-yellow-500 h-2 bg-neutral-800 rounded-lg appearance-none cursor-pointer"
                  />
                </div>
                <div
                  className={
                    activeHub && activeData.doorState === "Open"
                      ? "opacity-100"
                      : "opacity-30 pointer-events-none"
                  }
                >
                  <div className="flex justify-between mb-3">
                    <label className="text-xs uppercase font-semibold text-neutral-400 tracking-wider block">
                      Door Open Duration
                    </label>
                    <span
                      className={`font-apple text-sm ${activeData.duration > 20 ? "text-red-400" : "text-neutral-300"}`}
                    >
                      {activeData.duration} Mins
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="60"
                    value={activeData.duration}
                    onChange={(e) =>
                      updateTruckData(
                        activeTab,
                        "duration",
                        parseInt(e.target.value),
                      )
                    }
                    className="w-full accent-neutral-400 h-2 bg-neutral-800 rounded-lg appearance-none cursor-pointer"
                  />
                </div>
              </div>
            </div>
          )}

          {inspectorView === "driverApp" && (
            <div className="animate-fade-in bg-black rounded-3xl border-4 border-neutral-800 p-6 shadow-2xl h-full flex flex-col relative overflow-hidden">
              <div className="absolute top-0 left-1/2 -translate-x-1/2 w-32 h-6 bg-neutral-800 rounded-b-2xl"></div>

              <div className="mt-6 flex justify-between items-center text-neutral-500 text-xs font-bold mb-6">
                <span>9:41 AM</span>
                <span>{activeTab} 📶</span>
              </div>

              <h2 className="text-xl font-bold mb-1 text-white">
                Logistics ePOD
              </h2>
              <p className="text-xs text-neutral-400 mb-6 border-b border-neutral-800 pb-4">
                NFC/RFID Scanner Dashboard
              </p>

              {!isAtValidStop && (
                <div className="bg-red-900/20 border border-red-800/50 rounded-lg p-3 mb-6 flex items-start gap-3 animate-pulse">
                  <span className="text-xl">🔒</span>
                  <div>
                    <p className="text-red-400 font-bold text-xs uppercase mb-1">
                      Geofence Lock Active
                    </p>
                    <p className="text-neutral-400 text-[10px] leading-tight">
                      Asset is outside verified customer zones. Scanning
                      functions physically disabled to prevent chain-of-custody
                      tampering.
                    </p>
                  </div>
                </div>
              )}

              {!scannedPackage && (
                <div className="flex-1 flex flex-col">
                  <h3 className="text-sm font-bold text-neutral-300 mb-3">
                    Manifest: {config.name}
                  </h3>
                  <div className="space-y-3 flex-1 overflow-y-auto pr-2">
                    {activeData.manifest.map((pkg) => (
                      <div
                        key={pkg.id}
                        className="bg-neutral-900 border border-neutral-800 rounded-lg p-3 flex justify-between items-center"
                      >
                        <div>
                          <p className="font-apple text-xs text-blue-400">
                            {pkg.id}
                          </p>
                          <p className="text-sm font-bold truncate w-32">
                            {pkg.desc}
                          </p>
                          <p className="text-[10px] uppercase mt-1 text-neutral-500">
                            Status:{" "}
                            <span
                              className={`font-bold ${getStatusColor(pkg.status)}`}
                            >
                              {pkg.status}
                            </span>
                          </p>
                        </div>
                        <div className="flex flex-col gap-2">
                          <button
                            onClick={() => setScannedPackage(pkg)}
                            disabled={!isAtValidStop}
                            className={`text-xs font-bold py-2 px-3 rounded-md transition-colors shadow-lg ${isAtValidStop ? "bg-blue-600 hover:bg-blue-500 text-white" : "bg-neutral-800 text-neutral-600 cursor-not-allowed"}`}
                          >
                            {isAtValidStop ? "SCAN" : "LOCKED"}
                          </button>
                          {pkg.prevStatus && isAtValidStop && (
                            <button
                              onClick={() =>
                                undoPackageStatus(activeTab, pkg.id)
                              }
                              className="bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-[10px] font-apple py-1 px-2 rounded border border-neutral-700 transition-colors"
                            >
                              ↺ UNDO
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {scannedPackage && (
                <div className="flex-1 flex flex-col items-center justify-center animate-fade-in">
                  <div className="w-20 h-20 rounded-full bg-blue-900/30 flex items-center justify-center mb-4 animate-pulse">
                    <div className="w-14 h-14 rounded-full bg-blue-600 flex items-center justify-center shadow-[0_0_30px_rgba(37,99,235,0.5)]">
                      <svg
                        className="w-6 h-6 text-white"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="2"
                          d="M12 4v16m8-8H4"
                        ></path>
                      </svg>
                    </div>
                  </div>
                  <h3 className="text-lg font-bold text-white mb-1">
                    Tag Detected
                  </h3>
                  <p className="font-apple text-blue-400 mb-4">
                    {scannedPackage.id}
                  </p>

                  <div className="w-full bg-neutral-900 border border-neutral-800 p-3 rounded-lg mb-4 text-center">
                    <p className="text-xs text-neutral-500 uppercase">
                      Contents
                    </p>
                    <p className="font-bold">{scannedPackage.desc}</p>
                  </div>

                  <div className="w-full flex-1 flex flex-col justify-end space-y-3">
                    <select
                      value={selectedStatusInput}
                      onChange={(e) => setSelectedStatusInput(e.target.value)}
                      disabled={!isAtValidStop}
                      className="w-full bg-neutral-900 border border-neutral-700 text-white text-sm rounded-lg p-3 appearance-none focus:outline-none focus:border-blue-500 shadow-inner"
                    >
                      <option value="" disabled>
                        -- Select New Status --
                      </option>
                      {STATUS_OPTIONS.map((group, idx) => (
                        <optgroup key={idx} label={group.group}>
                          {group.options.map((opt, oIdx) => (
                            <option key={oIdx} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </select>

                    <button
                      onClick={() =>
                        submitPackageStatus(activeTab, scannedPackage.id)
                      }
                      disabled={!selectedStatusInput || !isAtValidStop}
                      className={`w-full font-bold py-3 rounded-lg shadow-lg transition-colors ${selectedStatusInput && isAtValidStop ? "bg-blue-600 hover:bg-blue-500 text-white" : "bg-neutral-800 text-neutral-600 cursor-not-allowed"}`}
                    >
                      SUBMIT LOG
                    </button>
                    <button
                      onClick={() => {
                        setScannedPackage(null);
                        setSelectedStatusInput("");
                      }}
                      className="w-full bg-transparent border border-neutral-700 text-neutral-400 font-bold py-2 rounded-lg hover:bg-neutral-800 transition-colors"
                    >
                      CANCEL
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
