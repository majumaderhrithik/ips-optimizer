/**
 * DeviceStepper — compact card for a single device with +/- controls.
 */

import React from "react";
import type { DeviceConfig } from "../types";

interface Props {
  device: DeviceConfig;
  count: number;
  onChange: (deviceType: string, count: number) => void;
}

export function DeviceStepper({ device, count, onChange }: Props) {
  const watts = device.default_watts * count;
  const isActive = count > 0;

  const increment = () => onChange(device.device_type, Math.min(count + 1, 20));
  const decrement = () => onChange(device.device_type, Math.max(count - 1, 0));

  const handleInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseInt(e.target.value, 10);
    if (!isNaN(val) && val >= 0 && val <= 20) {
      onChange(device.device_type, val);
    }
  };

  return (
    <div
      className={`card p-4 transition-all duration-200 ${
        isActive ? "border-opacity-50" : ""
      }`}
      style={{
        borderColor: isActive
          ? "rgba(74, 222, 128, 0.3)"
          : undefined,
        boxShadow: isActive ? "0 0 16px rgba(74, 222, 128, 0.1)" : undefined,
      }}
    >
      {/* Top: icon + label + watt badge */}
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-2">
          <span className="text-2xl" role="img" aria-label={device.label}>
            {device.icon}
          </span>
          <div>
            <div
              className="text-sm font-semibold"
              style={{
                fontFamily: "'Space Grotesk', sans-serif",
                color: isActive ? "var(--accent-green)" : "var(--text-primary)",
              }}
            >
              {device.label}
            </div>
            <div className="text-xs" style={{ color: "var(--text-muted)" }}>
              {device.default_watts}W each
            </div>
          </div>
        </div>

        {/* Live watt total */}
        {isActive && (
          <div
            className="badge-green"
            style={{ fontFamily: "'JetBrains Mono', monospace" }}
          >
            {watts}W
          </div>
        )}
      </div>

      {/* Stepper controls */}
      <div className="flex items-center gap-2 justify-center">
        <button
          className="step-btn"
          onClick={decrement}
          disabled={count === 0}
          aria-label={`Decrease ${device.label} count`}
        >
          −
        </button>

        <input
          type="number"
          className="num-input"
          value={count}
          onChange={handleInput}
          min={0}
          max={20}
          aria-label={`${device.label} count`}
        />

        <button
          className="step-btn"
          onClick={increment}
          disabled={count === 20}
          aria-label={`Increase ${device.label} count`}
        >
          +
        </button>
      </div>
    </div>
  );
}
