import React, { useState, useEffect, useRef } from "react";

const ZONES = {
  RACKS: {
    id: "RACKS",
    name: "High-Bay Racks",
    cx: 150,
    cy: 150,
    primarySensor: "HC-SR04",
  },
  OUTBOUND: {
    id: "OUTBOUND",
    name: "Pickup / Dispatch",
    cx: 400,
    cy: 150,
    primarySensor: "Optical Scanner",
  },
  SECURE: {
    id: "SECURE",
    name: "Secure Cage",
    cx: 650,
    cy: 150,
    primarySensor: "PIR",
  },
  CHEM: {
    id: "CHEM",
    name: "Chemical Depot",
    cx: 150,
    cy: 450,
    primarySensor: "DHT11",
  },
  OUTLET: {
    id: "OUTLET",
    name: "Conveyor Outlet",
    cx: 400,
    cy: 450,
    primarySensor: "IR-2",
  },
  INLET: {
    id: "INLET",
    name: "Unloading Dock",
    cx: 650,
    cy: 450,
    primarySensor: "IR-1",
  },
};

export default function WarehouseDashboard() {
  const svgRef = useRef(null);

  const [inventories, setInventories] = useState({
    INLET: 0,
    OUTLET: 0,
    RACKS: 50,
    CHEM: 5,
    SECURE: 2,
    OUTBOUND: 0,
  });

  const [sensors, setSensors] = useState({
    inletCount: 0,
    outletCount: 0,
    dht11: {
      RACKS: { temp: 22, humidity: 40 },
      OUTBOUND: { temp: 23, humidity: 42 },
      SECURE: { temp: 21, humidity: 38 },
      CHEM: { temp: 24, humidity: 42 },
      OUTLET: { temp: 24, humidity: 45 },
      INLET: { temp: 26, humidity: 50 },
      tempThreshold: 35,
      humThreshold: 65,
    },
    motion: { value: false },
    impact: { value: false },
    fires: {
      RACKS: false,
      OUTBOUND: false,
      SECURE: false,
      CHEM: false,
      OUTLET: false,
      INLET: false,
    },
  });

  const [agv, setAgv] = useState({
    x: ZONES.OUTLET.cx,
    y: ZONES.OUTLET.cy + 60,
    payload: 0,
    maxPayload: 10,
    position: "OUTLET",
    isDragging: false,
  });

  const [conveyorState, setConveyorState] = useState({
    isRunning: false,
    movingBoxes: [],
  });
  const [rfidLogs, setRfidLogs] = useState([]);
  const [activeAlerts, setActiveAlerts] = useState([]);

  const [fireTarget, setFireTarget] = useState("RACKS");
  const [envTarget, setEnvTarget] = useState("CHEM");

  const rackFillPercentage = Math.min(inventories.RACKS, 100);
  const rackDistance = 500 - rackFillPercentage * 4.5;

  useEffect(() => {
    const alerts = [];

    Object.entries(inventories).forEach(([zoneKey, count]) => {
      if (count >= 100 && zoneKey !== "INLET") {
        alerts.push({
          id: ZONES[zoneKey].name,
          msg: `Storage Critical - ${ZONES[zoneKey].name} Full`,
          level: "warn",
        });
      }
    });

    if (rackFillPercentage < 20)
      alerts.push({
        id: ZONES.RACKS.name,
        msg: "Restock Required - Capacity < 20%",
        level: "critical",
      });

    if (sensors.motion.value)
      alerts.push({
        id: ZONES.SECURE.name,
        msg: "Intrusion Detected in Secure Area",
        level: "critical",
      });
    if (sensors.impact.value)
      alerts.push({
        id: ZONES.INLET.name,
        msg: "High Impact Event Logged",
        level: "warn",
      });

    Object.entries(sensors.dht11).forEach(([zoneKey, data]) => {
      if (zoneKey === "tempThreshold" || zoneKey === "humThreshold") return;
      if (data.humidity > sensors.dht11.humThreshold)
        alerts.push({
          id: ZONES[zoneKey].name,
          msg: "Corrosion Risk - High Humidity",
          level: "warn",
        });
      if (data.temp > sensors.dht11.tempThreshold)
        alerts.push({
          id: ZONES[zoneKey].name,
          msg: "Overheating - Temp Critical",
          level: "critical",
        });
    });

    Object.entries(sensors.fires).forEach(([zoneKey, isOnFire]) => {
      if (isOnFire)
        alerts.push({
          id: ZONES[zoneKey].name,
          msg: "🔥 FIRE HAZARD DETECTED",
          level: "critical",
        });
    });

    setActiveAlerts(alerts);
  }, [sensors, inventories, rackFillPercentage]);

  const triggerConveyorUnload = () => {
    if (conveyorState.isRunning) return;
    setConveyorState((prev) => ({ ...prev, isRunning: true }));
    let count = 0;

    const interval = setInterval(() => {
      if (count >= 10) {
        clearInterval(interval);
        setConveyorState((prev) => ({ ...prev, isRunning: false }));
        return;
      }

      const boxId = Date.now() + count;

      setConveyorState((prev) => ({
        ...prev,
        movingBoxes: [...prev.movingBoxes, { id: boxId, stage: "inlet" }],
      }));
      setSensors((prev) => ({ ...prev, inletCount: prev.inletCount + 1 }));

      setTimeout(() => {
        setConveyorState((prev) => ({
          ...prev,
          movingBoxes: prev.movingBoxes.map((b) =>
            b.id === boxId ? { ...b, stage: "moving" } : b,
          ),
        }));
      }, 50);

      setTimeout(() => {
        setConveyorState((prev) => ({
          ...prev,
          movingBoxes: prev.movingBoxes.filter((b) => b.id !== boxId),
        }));
        setSensors((prev) => ({ ...prev, outletCount: prev.outletCount + 1 }));
        setInventories((prev) => ({
          ...prev,
          OUTLET: Math.min(prev.OUTLET + 1, 100),
        }));
      }, 2000);

      count++;
    }, 600);
  };

  const dispatchOutbound = () => {
    if (inventories.OUTBOUND <= 0) return;
    const shippedCount = inventories.OUTBOUND;
    setInventories((prev) => ({ ...prev, OUTBOUND: 0 }));

    const newLog = {
      uid: `BATCH-${shippedCount} PKGS`,
      zone: "SHIPPED OUT",
      time: new Date().toLocaleTimeString("en-US", {
        hour12: false,
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      }),
    };
    setRfidLogs((prev) => [newLog, ...prev].slice(0, 8));
  };

  const handlePointerDown = (e) => {
    e.target.setPointerCapture(e.pointerId);
    setAgv((prev) => ({ ...prev, isDragging: true }));
  };

  const handlePointerMove = (e) => {
    if (!agv.isDragging || !svgRef.current) return;
    const CTM = svgRef.current.getScreenCTM();
    const x = (e.clientX - CTM.e) / CTM.a;
    const y = (e.clientY - CTM.f) / CTM.d;
    setAgv((prev) => ({ ...prev, x, y, position: "TRANSIT" }));
  };

  const handlePointerUp = (e) => {
    e.target.releasePointerCapture(e.pointerId);
    let snappedZone = null;
    let minDistance = 80;

    Object.values(ZONES).forEach((zone) => {
      const dist = Math.hypot(zone.cx - agv.x, zone.cy - agv.y);
      if (dist < minDistance) {
        minDistance = dist;
        snappedZone = zone;
      }
    });

    if (snappedZone) {
      setAgv((prev) => ({
        ...prev,
        x: snappedZone.cx,
        y: snappedZone.cy + 60,
        position: snappedZone.id,
        isDragging: false,
      }));
    } else {
      setAgv((prev) => ({ ...prev, isDragging: false }));
    }
  };

  const loadAgv = () => {
    if (agv.position === "TRANSIT" || agv.payload >= agv.maxPayload) return;
    if (inventories[agv.position] > 0) {
      setInventories((prev) => ({
        ...prev,
        [agv.position]: prev[agv.position] - 1,
      }));
      setAgv((prev) => ({ ...prev, payload: prev.payload + 1 }));
    }
  };

  const unloadAgv = () => {
    if (agv.position === "TRANSIT" || agv.payload <= 0) return;
    if (inventories[agv.position] >= 100) return;

    setInventories((prev) => ({
      ...prev,
      [agv.position]: prev[agv.position] + 1,
    }));
    setAgv((prev) => ({ ...prev, payload: prev.payload - 1 }));

    const newUid =
      "UID-" + Math.random().toString(36).substring(2, 8).toUpperCase();
    const newLog = {
      uid: newUid,
      zone: ZONES[agv.position].name,
      time: new Date().toLocaleTimeString("en-US", {
        hour12: false,
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      }),
    };
    setRfidLogs((prev) => [newLog, ...prev].slice(0, 8));
  };

  const triggerImpact = () => {
    setSensors((prev) => ({ ...prev, impact: { value: true } }));
    setTimeout(
      () => setSensors((prev) => ({ ...prev, impact: { value: false } })),
      3000,
    );
  };
  const igniteFire = () =>
    setSensors((prev) => ({
      ...prev,
      fires: { ...prev.fires, [fireTarget]: true },
    }));
  const extinguishFire = () =>
    setSensors((prev) => ({
      ...prev,
      fires: { ...prev.fires, [fireTarget]: false },
    }));

  const getAlertColor = (zoneName) => {
    const alert = activeAlerts.find((a) => a.id === zoneName);
    return alert
      ? alert.level === "critical"
        ? "#ef4444"
        : "#f59e0b"
      : "#27272a";
  };

  const renderAgvPayload = () => {
    const boxes = [];
    for (let i = 0; i < agv.payload; i++) {
      boxes.push(
        <rect
          key={i}
          x={-25 + (i % 2) * 12}
          y={-10 - Math.floor(i / 2) * 10}
          width="10"
          height="8"
          fill="#8b5cf6"
          stroke="#5b21b6"
          strokeWidth="1"
          rx="1"
        />,
      );
    }
    return boxes;
  };

  const inTransitCount = sensors.inletCount - sensors.outletCount;

  return (
    <div className="flex flex-col md:flex-row h-screen bg-neutral-950 text-white font-sans overflow-hidden selection:bg-emerald-500/30">
      <div className="flex-1 p-6 border-r border-neutral-800 flex flex-col relative">
        <div className="mb-4">
          <h2 className="text-2xl font-bold tracking-tight">
            Facility Spatial Topology
          </h2>
          <p className="text-neutral-500 text-sm font-mono tracking-wide">
            DRAG_DROP_AGV // MAX_CAP_100 // 6_ZONE_CLIMATE
          </p>
        </div>

        <div className="flex-1 bg-neutral-900 rounded-xl border border-neutral-800 relative overflow-hidden shadow-2xl mb-4">
          <svg
            ref={svgRef}
            viewBox="0 0 800 600"
            className="w-full h-full touch-none"
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={handlePointerUp}
          >
            <pattern
              id="grid"
              width="40"
              height="40"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M 40 0 L 0 0 0 40"
                fill="none"
                stroke="#27272a"
                strokeWidth="1"
              />
            </pattern>
            <rect width="800" height="600" fill="url(#grid)" />

            <line
              x1={ZONES.INLET.cx}
              y1={ZONES.INLET.cy}
              x2={ZONES.OUTLET.cx}
              y2={ZONES.OUTLET.cy}
              stroke="#3f3f46"
              strokeWidth="24"
              strokeLinecap="round"
            />
            <line
              x1={ZONES.INLET.cx}
              y1={ZONES.INLET.cy}
              x2={ZONES.OUTLET.cx}
              y2={ZONES.OUTLET.cy}
              stroke="#171717"
              strokeWidth="20"
              strokeLinecap="round"
            />
            <line
              x1={ZONES.OUTLET.cx}
              y1={ZONES.OUTLET.cy - 12}
              x2={ZONES.OUTLET.cx}
              y2={ZONES.OUTLET.cy + 12}
              stroke="#ef4444"
              strokeWidth="2"
              strokeDasharray="2 2"
              className="opacity-50"
            />

            {conveyorState.movingBoxes.map((box) => (
              <rect
                key={box.id}
                x={
                  box.stage === "inlet"
                    ? ZONES.INLET.cx - 10
                    : ZONES.OUTLET.cx - 10
                }
                y={ZONES.INLET.cy - 10}
                width="20"
                height="20"
                fill="#3b82f6"
                rx="3"
                style={{
                  transition:
                    box.stage === "moving" ? "x 1.95s linear" : "none",
                }}
              />
            ))}

            {Object.values(ZONES).map((zone) => (
              <g key={zone.id} transform={`translate(${zone.cx}, ${zone.cy})`}>
                <rect
                  x="-60"
                  y="-60"
                  width="120"
                  height="120"
                  fill="#111"
                  stroke={getAlertColor(zone.name)}
                  strokeWidth="2"
                  rx={zone.id === "CHEM" ? 60 : 6}
                  strokeDasharray={zone.id === "SECURE" ? "5 5" : "none"}
                />
                <text
                  x="0"
                  y="-20"
                  fill="#a1a1aa"
                  fontSize="11"
                  fontFamily="monospace"
                  textAnchor="middle"
                  className="font-bold"
                >
                  {zone.name}
                </text>

                {zone.id !== "INLET" && (
                  <g>
                    <rect
                      x="-30"
                      y="10"
                      width="60"
                      height="20"
                      fill="#27272a"
                      rx="4"
                    />
                    <text
                      x="0"
                      y="24"
                      fill={inventories[zone.id] >= 100 ? "#ef4444" : "#a855f7"}
                      fontSize="12"
                      fontFamily="monospace"
                      textAnchor="middle"
                      className="font-bold"
                    >
                      {inventories[zone.id]}/100
                    </text>
                  </g>
                )}

                {zone.id === "RACKS" && (
                  <g transform="translate(-45, -45)">
                    <rect
                      x="0"
                      y="0"
                      width="90"
                      height="6"
                      fill="#333"
                      rx="3"
                    />
                    <rect
                      x="0"
                      y="0"
                      width={(rackFillPercentage / 100) * 90}
                      height="6"
                      fill={
                        rackFillPercentage >= 100
                          ? "#ef4444"
                          : rackFillPercentage < 20
                            ? "#ef4444"
                            : "#22c55e"
                      }
                      rx="3"
                      style={{ transition: "width 0.3s" }}
                    />
                  </g>
                )}
                {zone.id === "OUTBOUND" && (
                  <path
                    d="M-20,40 L20,40 L30,55 L-30,55 Z"
                    fill="#3b82f6"
                    opacity="0.3"
                  />
                )}

                {zone.id === "INLET" && sensors.impact.value && (
                  <circle
                    cx="0"
                    cy="0"
                    r="60"
                    fill="#f59e0b"
                    fillOpacity="0.4"
                    className="animate-bounce pointer-events-none"
                  />
                )}
                {(sensors.dht11[zone.id].humidity >
                  sensors.dht11.humThreshold ||
                  sensors.dht11[zone.id].temp >
                    sensors.dht11.tempThreshold) && (
                  <circle
                    cx="0"
                    cy="0"
                    r="80"
                    fill="#ef4444"
                    fillOpacity="0.2"
                    className="animate-ping pointer-events-none"
                  />
                )}
              </g>
            ))}

            {Object.entries(sensors.fires).map(([zoneKey, isOnFire]) => {
              if (!isOnFire) return null;
              return (
                <g
                  key={`fire-${zoneKey}`}
                  transform={`translate(${ZONES[zoneKey].cx}, ${ZONES[zoneKey].cy})`}
                  className="pointer-events-none"
                >
                  <circle
                    cx="0"
                    cy="0"
                    r="80"
                    fill="#ef4444"
                    fillOpacity="0.3"
                    className="animate-ping"
                  />
                  <circle
                    cx="0"
                    cy="0"
                    r="50"
                    fill="#f97316"
                    fillOpacity="0.5"
                    className="animate-pulse"
                  />
                </g>
              );
            })}

            <g
              onPointerDown={handlePointerDown}
              style={{
                transform: `translate(${agv.x}px, ${agv.y}px)`,
                transition: agv.isDragging
                  ? "none"
                  : "transform 0.3s cubic-bezier(0.34, 1.56, 0.64, 1)",
                cursor: agv.isDragging ? "grabbing" : "grab",
              }}
            >
              <rect x="-35" y="-25" width="70" height="50" fill="transparent" />
              <rect
                x="-20"
                y="-15"
                width="40"
                height="30"
                fill={agv.isDragging ? "#facc15" : "#ca8a04"}
                rx="4"
              />
              <rect x="-35" y="-5" width="15" height="4" fill="#666" />
              <rect x="-35" y="6" width="15" height="4" fill="#666" />
              <circle
                cx="0"
                cy="0"
                r="4"
                fill="#22c55e"
                className={agv.isDragging ? "animate-pulse" : ""}
              />
              {renderAgvPayload()}
            </g>
          </svg>
        </div>

        <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-4 grid grid-cols-1 xl:grid-cols-4 gap-4">
          <div className="space-y-2 flex flex-col justify-between">
            <h3 className="text-[10px] uppercase font-bold text-blue-400 tracking-widest border-b border-neutral-800 pb-1">
              1. Conveyor / Inbound
            </h3>
            <button
              onClick={triggerConveyorUnload}
              disabled={conveyorState.isRunning || inventories.OUTLET >= 100}
              className={`w-full py-1.5 rounded text-[10px] font-bold ${conveyorState.isRunning || inventories.OUTLET >= 100 ? "bg-neutral-800 text-neutral-600" : "bg-blue-600 hover:bg-blue-500"}`}
            >
              {conveyorState.isRunning
                ? "UNLOADING..."
                : inventories.OUTLET >= 100
                  ? "OUTLET FULL"
                  : "UNLOAD 10 BATCH"}
            </button>
            <div className="bg-neutral-950 p-1.5 rounded border border-neutral-800">
              <div className="flex justify-between text-[9px] font-mono text-neutral-400">
                <span>
                  IR-1:{" "}
                  <span className="text-blue-400">{sensors.inletCount}</span>
                </span>
                <span>
                  IR-2:{" "}
                  <span className="text-purple-400">{sensors.outletCount}</span>
                </span>
                <span>
                  TRANSIT:{" "}
                  <span
                    className={
                      inTransitCount === 0
                        ? "text-emerald-400"
                        : "text-amber-400 animate-pulse"
                    }
                  >
                    {inTransitCount}
                  </span>
                </span>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() =>
                  setSensors((prev) => ({
                    ...prev,
                    motion: { value: !prev.motion.value },
                  }))
                }
                className={`flex-1 text-[9px] font-mono py-1 rounded ${sensors.motion.value ? "bg-red-900/50 text-red-400" : "bg-neutral-800"}`}
              >
                [!] MOTION
              </button>
              <button
                onClick={triggerImpact}
                className="flex-1 bg-neutral-800 text-[9px] font-mono py-1 rounded"
              >
                [!] DROP
              </button>
            </div>
          </div>

          <div className="space-y-2 xl:border-l xl:border-neutral-800 xl:pl-4 flex flex-col">
            <h3 className="text-[10px] uppercase font-bold text-cyan-400 tracking-widest border-b border-neutral-800 pb-1">
              2. Outbound / Shipping
            </h3>
            <button
              onClick={dispatchOutbound}
              disabled={inventories.OUTBOUND === 0}
              className="w-full bg-cyan-600 hover:bg-cyan-500 disabled:bg-neutral-800 disabled:text-neutral-600 text-white py-1.5 rounded text-[10px] font-bold transition-colors"
            >
              DISPATCH SHIPMENT
            </button>
            <p className="text-[9px] text-neutral-500 font-mono leading-tight mt-auto">
              Clears Outbound inventory and logs a BATCH scan to telemetry.
            </p>
          </div>

          <div className="space-y-2 xl:border-l xl:border-neutral-800 xl:pl-4 flex flex-col">
            <h3 className="text-[10px] uppercase font-bold text-yellow-500 tracking-widest flex justify-between border-b border-neutral-800 pb-1">
              <span>3. AGV Loader</span>
              <span className="text-neutral-500">[{agv.position}]</span>
            </h3>
            <p className="text-[9px] text-neutral-500 font-mono leading-tight mb-1">
              Drag & Drop forklift to any bay to enable loading.
            </p>
            <div className="flex gap-2 mt-auto">
              <button
                onClick={loadAgv}
                disabled={
                  agv.position === "TRANSIT" ||
                  agv.payload >= agv.maxPayload ||
                  inventories[agv.position] === 0 ||
                  agv.position === "INLET"
                }
                className="flex-1 bg-purple-600 hover:bg-purple-500 disabled:bg-neutral-800 disabled:text-neutral-600 text-white py-1.5 rounded text-[10px] font-bold"
              >
                LOAD +1
              </button>
              <button
                onClick={unloadAgv}
                disabled={
                  agv.position === "TRANSIT" ||
                  agv.payload === 0 ||
                  agv.position === "INLET" ||
                  inventories[agv.position] >= 100
                }
                className="flex-1 bg-emerald-600 hover:bg-emerald-500 disabled:bg-neutral-800 disabled:text-neutral-600 text-white py-1.5 rounded text-[10px] font-bold"
              >
                UNLOAD -1
              </button>
            </div>
          </div>

          <div className="space-y-2 xl:border-l xl:border-neutral-800 xl:pl-4 flex flex-col">
            <h3 className="text-[10px] uppercase font-bold text-orange-400 tracking-widest flex justify-between border-b border-neutral-800 pb-1">
              <span>4. Hazards</span>
              <select
                value={envTarget}
                onChange={(e) => {
                  setEnvTarget(e.target.value);
                  setFireTarget(e.target.value);
                }}
                className="bg-neutral-950 border border-neutral-700 text-white text-[9px] font-mono rounded px-1"
              >
                {Object.entries(ZONES).map(([key, zone]) => (
                  <option key={key} value={key}>
                    {zone.name}
                  </option>
                ))}
              </select>
            </h3>
            <div className="flex items-center gap-2">
              <span className="text-[9px] font-mono text-neutral-500 w-8">
                TEMP:
              </span>
              <input
                type="range"
                min="-50"
                max="100"
                value={sensors.dht11[envTarget].temp}
                onChange={(e) =>
                  setSensors((prev) => ({
                    ...prev,
                    dht11: {
                      ...prev.dht11,
                      [envTarget]: {
                        ...prev.dht11[envTarget],
                        temp: parseInt(e.target.value),
                      },
                    },
                  }))
                }
                className="flex-1 accent-orange-500 h-1 bg-neutral-800 rounded appearance-none"
              />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[9px] font-mono text-neutral-500 w-8">
                HUMID:
              </span>
              <input
                type="range"
                min="0"
                max="100"
                value={sensors.dht11[envTarget].humidity}
                onChange={(e) =>
                  setSensors((prev) => ({
                    ...prev,
                    dht11: {
                      ...prev.dht11,
                      [envTarget]: {
                        ...prev.dht11[envTarget],
                        humidity: parseInt(e.target.value),
                      },
                    },
                  }))
                }
                className="flex-1 accent-blue-500 h-1 bg-neutral-800 rounded appearance-none"
              />
            </div>
            <div className="flex gap-2 mt-auto">
              <button
                onClick={igniteFire}
                className="flex-1 bg-red-900/40 text-red-400 text-[9px] font-bold py-1 rounded"
              >
                IGNITE
              </button>
              <button
                onClick={extinguishFire}
                className="flex-1 bg-blue-900/40 text-blue-400 text-[9px] font-bold py-1 rounded"
              >
                PUT OUT
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="w-full md:w-[350px] bg-neutral-900 border-l border-neutral-800 flex flex-col p-6 space-y-6 overflow-y-auto">
        <h3 className="text-lg font-bold border-b border-neutral-800 pb-4">
          System Telemetry
        </h3>

        {activeAlerts.length > 0 && (
          <div className="bg-red-950/40 border border-red-900/50 p-3 rounded-lg">
            <span className="text-red-400 text-xs font-bold uppercase tracking-widest">
              Active Exceptions
            </span>
            <ul className="space-y-1 mt-2">
              {activeAlerts.map((alert, idx) => (
                <li key={idx} className="text-[10px] font-mono text-red-300">
                  [{alert.id}] {alert.msg}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="p-4 rounded-lg border border-purple-900/50 bg-purple-900/10">
          <p className="text-[10px] uppercase font-bold text-purple-400 mb-2">
            Live RFID Ledger
          </p>
          {rfidLogs.length === 0 ? (
            <p className="text-[10px] font-mono text-neutral-600 text-center py-4">
              Waiting for AGV dropoff or Dispatch...
            </p>
          ) : (
            <div className="space-y-2">
              {rfidLogs.map((log, idx) => (
                <div
                  key={idx}
                  className="flex justify-between items-center text-[10px] font-mono border-b border-purple-900/20 pb-1"
                >
                  <span className="text-purple-300">{log.uid}</span>
                  <span className="text-neutral-400 truncate w-24 text-right">
                    {log.zone}
                  </span>
                  <span className="text-neutral-600">{log.time}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="p-4 rounded-lg border border-neutral-800 bg-neutral-950">
          <p className="text-[10px] uppercase font-bold text-yellow-500 mb-2">
            AGV Payload Cap ({agv.payload}/{agv.maxPayload})
          </p>
          <div className="w-full bg-neutral-800 h-2 rounded-full overflow-hidden mb-2">
            <div
              className="bg-yellow-500 h-full transition-all"
              style={{ width: `${(agv.payload / agv.maxPayload) * 100}%` }}
            ></div>
          </div>
          <p className="text-[10px] font-mono text-neutral-500 text-right">
            LOC: {agv.position}
          </p>
        </div>

        <div
          className={`p-4 rounded-lg border ${rackFillPercentage < 20 || rackFillPercentage >= 100 ? "border-red-900 bg-red-900/10" : "border-neutral-800 bg-neutral-950"}`}
        >
          <p className="text-[10px] uppercase font-bold text-emerald-500 mb-2">
            HC-SR04 High-Bay Rack Data
          </p>
          <div className="flex justify-between items-end mb-2">
            <span
              className={`text-2xl font-bold ${rackFillPercentage < 20 || rackFillPercentage >= 100 ? "text-red-400" : "text-emerald-400"}`}
            >
              {inventories.RACKS}{" "}
              <span className="text-xs text-neutral-500">boxes</span>
            </span>
            <div className="text-right">
              <p className="text-xs font-mono text-neutral-500">
                {rackFillPercentage.toFixed(0)}% Fill
              </p>
              <p className="text-[9px] font-mono text-purple-400">
                DIST: {rackDistance.toFixed(0)}cm
              </p>
            </div>
          </div>
          <div className="w-full bg-neutral-800 h-2 rounded-full overflow-hidden mb-2">
            <div
              className={`h-full transition-all ${rackFillPercentage >= 100 ? "bg-red-500" : rackFillPercentage < 20 ? "bg-red-500 animate-pulse" : "bg-emerald-500"}`}
              style={{ width: `${rackFillPercentage}%` }}
            ></div>
          </div>
          {rackFillPercentage < 20 && (
            <button
              onClick={() =>
                setInventories((prev) => ({ ...prev, RACKS: 100 }))
              }
              className="w-full bg-red-900/40 hover:bg-red-800/60 text-red-400 text-[10px] font-bold py-1.5 rounded transition-colors mt-1"
            >
              RESTOCK RACKS (100%)
            </button>
          )}
        </div>

        <div className="p-4 rounded-lg border border-neutral-800 bg-neutral-950">
          <p className="text-[10px] uppercase font-bold text-orange-400 mb-3">
            DHT11 Full Facility Rollup
          </p>
          <div className="space-y-2">
            {Object.entries(sensors.dht11)
              .filter(
                ([key]) => key !== "tempThreshold" && key !== "humThreshold",
              )
              .map(([zone, data]) => (
                <div
                  key={zone}
                  className="flex justify-between text-[10px] font-mono"
                >
                  <span className="text-neutral-500 w-16">{zone}</span>
                  <span
                    className={
                      data.temp > sensors.dht11.tempThreshold
                        ? "text-red-400 animate-pulse font-bold"
                        : "text-orange-400"
                    }
                  >
                    {data.temp}°C
                  </span>
                  <span
                    className={
                      data.humidity > sensors.dht11.humThreshold
                        ? "text-red-400 animate-pulse font-bold"
                        : "text-blue-400"
                    }
                  >
                    {data.humidity}%
                  </span>
                </div>
              ))}
          </div>
        </div>
      </div>
    </div>
  );
}
