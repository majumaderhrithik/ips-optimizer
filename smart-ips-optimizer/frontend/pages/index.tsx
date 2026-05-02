/**
 * Smart IPS Load Optimizer — Main Page
 * A full-featured household IPS/UPS power backup calculator.
 */

import React, { useState, useCallback, useEffect } from "react";
import Head from "next/head";
import { DeviceStepper } from "../components/DeviceStepper";
import { ResultsPanel } from "../components/ResultsPanel";
import { calculate, fetchPresets } from "../lib/api";
import { DEVICES } from "../types";
import type {
  DeviceCounts,
  CalculationResponse,
  PresetMap,
} from "../types";

// ─── Helpers ──────────────────────────────────────────────────────────────────

const defaultCounts = (): DeviceCounts =>
  Object.fromEntries(DEVICES.map((d) => [d.device_type, 0]));

// ─── Component ────────────────────────────────────────────────────────────────

export default function HomePage() {
  // Form state
  const [counts, setCounts]           = useState<DeviceCounts>(defaultCounts);
  const [voltage, setVoltage]         = useState<12 | 24>(12);
  const [efficiency, setEfficiency]   = useState(0.8);
  const [capacityAh, setCapacityAh]   = useState("");
  const [desiredHours, setDesiredHours] = useState("");
  const [activePreset, setActivePreset] = useState<string | null>(null);

  // Result / loading / error
  const [result, setResult]   = useState<CalculationResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState<string | null>(null);

  // Presets from backend
  const [presets, setPresets] = useState<PresetMap>({});

  // Total live load preview
  const totalLiveWatts = DEVICES.reduce((sum, d) => {
    return sum + (counts[d.device_type] ?? 0) * d.default_watts;
  }, 0);

  useEffect(() => {
    fetchPresets()
      .then((data) => setPresets(data.presets))
      .catch(() => {});
  }, []);

  // ── Handlers ────────────────────────────────────────────────────────────────

  const handleCount = useCallback((type: string, count: number) => {
    setCounts((prev) => ({ ...prev, [type]: count }));
    setActivePreset(null);
  }, []);

  const applyPreset = (presetId: string) => {
    const preset = presets[presetId];
    if (!preset) return;
    const next = defaultCounts();
    Object.entries(preset.devices).forEach(([k, v]) => {
      if (k in next) next[k] = v;
    });
    setCounts(next);
    setActivePreset(presetId);
  };

  const handleSubmit = async () => {
    const deviceList = DEVICES
      .filter((d) => (counts[d.device_type] ?? 0) > 0)
      .map((d) => ({ device_type: d.device_type, count: counts[d.device_type] }));

    if (deviceList.length === 0) {
      setError("Please add at least one device.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await calculate({
        devices: deviceList,
        battery_voltage: voltage,
        efficiency,
        battery_capacity_ah: capacityAh ? parseFloat(capacityAh) : undefined,
        desired_backup_hours: desiredHours ? parseFloat(desiredHours) : undefined,
      });
      setResult(res);

      // Scroll to results on mobile
      setTimeout(() => {
        document.getElementById("results")?.scrollIntoView({ behavior: "smooth" });
      }, 100);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Calculation failed. Is the backend running?");
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setCounts(defaultCounts());
    setResult(null);
    setError(null);
    setCapacityAh("");
    setDesiredHours("");
    setActivePreset(null);
  };

  // ── Render ──────────────────────────────────────────────────────────────────

  return (
    <>
      <Head>
        <title>Smart IPS Load Optimizer</title>
        <meta name="description" content="Calculate household IPS/UPS power backup requirements" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>⚡</text></svg>" />
      </Head>

      <div className="relative z-10 min-h-screen">
        {/* ── Header ── */}
        <header className="border-b" style={{ borderColor: "var(--border)" }}>
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center text-lg animate-glow"
                style={{ background: "rgba(74, 222, 128, 0.15)", border: "1px solid rgba(74, 222, 128, 0.3)" }}
              >
                ⚡
              </div>
              <div>
                <div
                  className="text-lg font-bold leading-tight"
                  style={{ fontFamily: "'Space Grotesk', sans-serif", color: "var(--accent-green)" }}
                >
                  Smart IPS Optimizer
                </div>
                <div className="text-xs" style={{ color: "var(--text-muted)" }}>
                  Household Power Backup Calculator
                </div>
              </div>
            </div>

            {/* Live watt counter in header */}
            {totalLiveWatts > 0 && (
              <div
                className="hidden sm:flex items-center gap-2 px-4 py-2 rounded-xl"
                style={{
                  background: "rgba(74, 222, 128, 0.08)",
                  border: "1px solid rgba(74, 222, 128, 0.2)",
                }}
              >
                <span className="text-xs" style={{ color: "var(--text-muted)" }}>Live Load</span>
                <span
                  style={{
                    fontFamily: "'JetBrains Mono', monospace",
                    fontWeight: 700,
                    color: "var(--accent-green)",
                    fontSize: "1.1rem",
                  }}
                >
                  {totalLiveWatts}W
                </span>
              </div>
            )}
          </div>
        </header>

        <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_420px] gap-8">

            {/* ── LEFT COLUMN: Input Form ── */}
            <div className="space-y-6">

              {/* Preset profiles */}
              {Object.keys(presets).length > 0 && (
                <section className="card p-5">
                  <div
                    className="text-xs font-semibold mb-3"
                    style={{
                      color: "var(--text-muted)",
                      letterSpacing: "0.08em",
                      fontFamily: "'Space Grotesk', sans-serif",
                    }}
                  >
                    QUICK PRESETS
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {Object.entries(presets).map(([id, preset]) => (
                      <button
                        key={id}
                        className={`preset-btn ${activePreset === id ? "active" : ""}`}
                        onClick={() => applyPreset(id)}
                      >
                        <div className="font-semibold text-sm">{preset.name}</div>
                        <div
                          className="text-xs mt-0.5"
                          style={{ color: "var(--text-muted)", lineHeight: 1.3 }}
                        >
                          {preset.description}
                        </div>
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {/* Device grid */}
              <section>
                <div
                  className="text-xs font-semibold mb-3"
                  style={{
                    color: "var(--text-muted)",
                    letterSpacing: "0.08em",
                    fontFamily: "'Space Grotesk', sans-serif",
                  }}
                >
                  SELECT YOUR DEVICES
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {DEVICES.map((device) => (
                    <DeviceStepper
                      key={device.device_type}
                      device={device}
                      count={counts[device.device_type] ?? 0}
                      onChange={handleCount}
                    />
                  ))}
                </div>
              </section>

              {/* Battery configuration */}
              <section className="card p-5">
                <div
                  className="text-xs font-semibold mb-4"
                  style={{
                    color: "var(--text-muted)",
                    letterSpacing: "0.08em",
                    fontFamily: "'Space Grotesk', sans-serif",
                  }}
                >
                  BATTERY CONFIGURATION
                </div>

                {/* Voltage selector */}
                <div className="mb-5">
                  <div className="text-sm mb-2" style={{ color: "var(--text-primary)" }}>
                    Battery Voltage
                  </div>
                  <div className="flex gap-2">
                    {([12, 24] as const).map((v) => (
                      <button
                        key={v}
                        className={`volt-btn ${voltage === v ? "active" : ""}`}
                        onClick={() => setVoltage(v)}
                      >
                        {v}V
                      </button>
                    ))}
                  </div>
                </div>

                {/* Efficiency slider */}
                <div className="mb-5">
                  <div className="flex justify-between items-center mb-2">
                    <div className="text-sm" style={{ color: "var(--text-primary)" }}>
                      Inverter Efficiency
                    </div>
                    <span
                      style={{
                        fontFamily: "'JetBrains Mono', monospace",
                        fontWeight: 700,
                        color: "var(--accent-green)",
                        fontSize: "0.9rem",
                      }}
                    >
                      {Math.round(efficiency * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={1.0}
                    step={0.05}
                    value={efficiency}
                    onChange={(e) => setEfficiency(parseFloat(e.target.value))}
                    aria-label="Inverter efficiency"
                  />
                  <div className="flex justify-between text-xs mt-1" style={{ color: "var(--text-muted)" }}>
                    <span>50% (old)</span>
                    <span>80% (default)</span>
                    <span>100% (ideal)</span>
                  </div>
                </div>

                {/* Optional inputs row */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      className="text-sm block mb-1"
                      style={{ color: "var(--text-primary)" }}
                    >
                      Battery Capacity (Ah){" "}
                      <span style={{ color: "var(--text-muted)", fontSize: "0.75rem" }}>
                        optional
                      </span>
                    </label>
                    <input
                      type="number"
                      className="num-input"
                      style={{ width: "100%", textAlign: "left", padding: "10px 14px", fontSize: "0.95rem" }}
                      placeholder="e.g. 100"
                      value={capacityAh}
                      onChange={(e) => setCapacityAh(e.target.value)}
                      min={20}
                      max={2000}
                    />
                    <div className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>
                      → calculates backup time
                    </div>
                  </div>

                  <div>
                    <label
                      className="text-sm block mb-1"
                      style={{ color: "var(--text-primary)" }}
                    >
                      Desired Backup (hours){" "}
                      <span style={{ color: "var(--text-muted)", fontSize: "0.75rem" }}>
                        optional
                      </span>
                    </label>
                    <input
                      type="number"
                      className="num-input"
                      style={{ width: "100%", textAlign: "left", padding: "10px 14px", fontSize: "0.95rem" }}
                      placeholder="e.g. 8"
                      value={desiredHours}
                      onChange={(e) => setDesiredHours(e.target.value)}
                      min={0.5}
                      max={24}
                      step={0.5}
                    />
                    <div className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>
                      → recommends Ah needed
                    </div>
                  </div>
                </div>
              </section>

              {/* Error message */}
              {error && (
                <div
                  className="p-4 rounded-xl text-sm"
                  style={{
                    background: "rgba(239, 68, 68, 0.08)",
                    border: "1px solid rgba(239, 68, 68, 0.3)",
                    color: "#fca5a5",
                    fontFamily: "'JetBrains Mono', monospace",
                  }}
                >
                  ⚠ {error}
                </div>
              )}

              {/* Action buttons */}
              <div className="flex flex-wrap gap-3">
                <button
                  className="calc-btn flex-1 sm:flex-none flex items-center justify-center gap-2"
                  onClick={handleSubmit}
                  disabled={loading || totalLiveWatts === 0}
                >
                  {loading ? (
                    <>
                      <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
                      </svg>
                      Calculating…
                    </>
                  ) : (
                    <>⚡ Calculate Backup</>
                  )}
                </button>

                {(totalLiveWatts > 0 || result) && (
                  <button
                    onClick={handleReset}
                    className="px-6 py-4 rounded-xl text-sm font-medium transition-all"
                    style={{
                      background: "rgba(255,255,255,0.04)",
                      border: "1px solid rgba(255,255,255,0.1)",
                      color: "var(--text-muted)",
                      cursor: "pointer",
                      fontFamily: "'Space Grotesk', sans-serif",
                    }}
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>

            {/* ── RIGHT COLUMN: Results ── */}
            <div id="results">
              {result ? (
                <ResultsPanel result={result} />
              ) : (
                /* Placeholder state */
                <div className="card p-8 text-center h-full flex flex-col items-center justify-center gap-4 lg:sticky lg:top-8">
                  <div
                    className="w-20 h-20 rounded-2xl flex items-center justify-center text-4xl animate-pulse-slow"
                    style={{
                      background: "rgba(74, 222, 128, 0.08)",
                      border: "1px solid rgba(74, 222, 128, 0.15)",
                    }}
                  >
                    🔋
                  </div>
                  <div>
                    <div
                      className="text-lg font-bold mb-2"
                      style={{ fontFamily: "'Space Grotesk', sans-serif" }}
                    >
                      Ready to Calculate
                    </div>
                    <div className="text-sm" style={{ color: "var(--text-muted)", maxWidth: 260, margin: "0 auto" }}>
                      Add your devices, configure battery settings, then hit{" "}
                      <span style={{ color: "var(--accent-green)" }}>Calculate Backup</span> to see your results.
                    </div>
                  </div>

                  {/* Quick tips */}
                  <div
                    className="mt-4 p-4 rounded-xl text-left w-full text-xs space-y-2"
                    style={{
                      background: "rgba(56, 189, 248, 0.06)",
                      border: "1px solid rgba(56, 189, 248, 0.15)",
                      color: "var(--text-muted)",
                    }}
                  >
                    <div className="font-semibold mb-2" style={{ color: "var(--accent-blue)", fontFamily: "'Space Grotesk'" }}>
                      💡 TIPS
                    </div>
                    <div>• Use presets to quickly populate common setups</div>
                    <div>• Enter your battery Ah to get exact backup hours</div>
                    <div>• The ML model adjusts for real-world conditions</div>
                    <div>• All calculations saved to history automatically</div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </main>

        {/* ── Footer ── */}
        <footer
          className="text-center py-8 text-xs border-t mt-12"
          style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}
        >
          Smart IPS Load Optimizer • Built for Bangladesh power backup needs •{" "}
          <span style={{ color: "var(--accent-green)" }}>FastAPI + Next.js</span>
        </footer>
      </div>
    </>
  );
}
