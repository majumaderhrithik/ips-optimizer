/**
 * ResultsPanel — displays the calculation results in a styled panel.
 */

import React from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import type { CalculationResponse } from "../types";

interface Props {
  result: CalculationResponse;
}

const COLORS = ["#4ade80", "#38bdf8", "#facc15", "#f472b6", "#a78bfa", "#fb923c"];

function StatCard({
  label,
  value,
  unit,
  highlight,
  note,
}: {
  label: string;
  value: string | number;
  unit: string;
  highlight?: boolean;
  note?: string;
}) {
  return (
    <div
      className="stat-block"
      style={
        highlight
          ? { borderColor: "rgba(250, 204, 21, 0.4)", background: "rgba(250, 204, 21, 0.07)" }
          : undefined
      }
    >
      <div className="text-xs font-medium mb-1" style={{ color: "var(--text-muted)", letterSpacing: "0.06em" }}>
        {label.toUpperCase()}
      </div>
      <div className="flex items-baseline gap-2">
        <span
          style={{
            fontFamily: "'JetBrains Mono', monospace",
            fontSize: "2rem",
            fontWeight: 700,
            color: highlight ? "var(--accent-yellow)" : "var(--accent-green)",
            lineHeight: 1,
          }}
        >
          {value}
        </span>
        <span className="text-sm" style={{ color: "var(--text-muted)" }}>{unit}</span>
      </div>
      {note && (
        <div className="mt-1 text-xs" style={{ color: "var(--text-muted)" }}>
          {note}
        </div>
      )}
    </div>
  );
}

// Custom tooltip for chart
function CustomTooltip({ active, payload }: { active?: boolean; payload?: Array<{ value: number; payload: { name: string } }> }) {
  if (!active || !payload?.length) return null;
  return (
    <div
      style={{
        background: "rgba(13, 21, 32, 0.95)",
        border: "1px solid rgba(74, 222, 128, 0.3)",
        borderRadius: 10,
        padding: "10px 14px",
        fontFamily: "'JetBrains Mono', monospace",
        fontSize: 13,
      }}
    >
      <div style={{ color: "var(--text-muted)" }}>{payload[0].payload.name}</div>
      <div style={{ color: "var(--accent-green)", fontWeight: 700 }}>{payload[0].value}W</div>
    </div>
  );
}

export function ResultsPanel({ result }: Props) {
  const chartData = result.device_breakdown.map((d) => ({
    name: d.device_type.replace("_", " "),
    watts: d.total_watts,
  }));

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h2
          className="text-xl font-bold"
          style={{ fontFamily: "'Space Grotesk', sans-serif", color: "var(--accent-green)" }}
        >
          ⚡ Calculation Results
        </h2>
        <span className="badge-green">
          #{result.calculation_id} saved
        </span>
      </div>

      {/* Primary stats grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <StatCard
          label="Total Load"
          value={result.total_load_watts}
          unit="Watts"
        />
        <StatCard
          label="Battery Voltage"
          value={result.battery_voltage}
          unit="V"
        />
        {result.backup_time_hours !== null && (
          <StatCard
            label="Estimated Backup"
            value={result.backup_time_hours}
            unit="hours"
            highlight
            note="Based on specified battery capacity"
          />
        )}
        {result.ml_adjusted_backup_hours !== null && (
          <StatCard
            label="ML-Adjusted Backup"
            value={result.ml_adjusted_backup_hours}
            unit="hours"
            note="Adjusted for aging, temp & Peukert effect"
          />
        )}
        {result.required_ah !== null && (
          <StatCard
            label="Required Battery"
            value={result.required_ah}
            unit="Ah"
            highlight
            note={`For ${result.desired_backup_hours}h backup`}
          />
        )}
      </div>

      {/* Recommended Ah table */}
      <div className="card p-5">
        <h3
          className="text-sm font-semibold mb-4"
          style={{
            fontFamily: "'Space Grotesk', sans-serif",
            color: "var(--text-muted)",
            letterSpacing: "0.08em",
          }}
        >
          BATTERY RECOMMENDATIONS
        </h3>
        <div className="space-y-3">
          {[
            { hours: 4,  ah: result.recommended_ah_for_4h  },
            { hours: 8,  ah: result.recommended_ah_for_8h  },
            { hours: 12, ah: result.recommended_ah_for_12h },
          ].map(({ hours, ah }) => (
            <div key={hours} className="flex items-center justify-between">
              <span className="text-sm" style={{ color: "var(--text-muted)" }}>
                {hours}h backup
              </span>
              <div className="flex items-center gap-3 flex-1 mx-4">
                <div
                  className="flex-1 rounded-full overflow-hidden"
                  style={{ height: 6, background: "rgba(255,255,255,0.06)" }}
                >
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${(hours / 12) * 100}%`,
                      background: `linear-gradient(90deg, #4ade80, #38bdf8)`,
                      transition: "width 0.8s ease",
                    }}
                  />
                </div>
              </div>
              <span
                style={{
                  fontFamily: "'JetBrains Mono', monospace",
                  fontWeight: 700,
                  color: "var(--accent-green)",
                  minWidth: 70,
                  textAlign: "right",
                }}
              >
                {ah} Ah
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Device breakdown chart */}
      {chartData.length > 0 && (
        <div className="card p-5">
          <h3
            className="text-sm font-semibold mb-4"
            style={{
              fontFamily: "'Space Grotesk', sans-serif",
              color: "var(--text-muted)",
              letterSpacing: "0.08em",
            }}
          >
            DEVICE LOAD BREAKDOWN
          </h3>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={chartData} barCategoryGap="30%">
              <XAxis
                dataKey="name"
                tick={{ fill: "var(--text-muted)", fontSize: 11, fontFamily: "DM Sans" }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: "var(--text-muted)", fontSize: 11, fontFamily: "'JetBrains Mono'" }}
                axisLine={false}
                tickLine={false}
                unit="W"
              />
              <Tooltip content={<CustomTooltip />} cursor={{ fill: "rgba(74,222,128,0.05)" }} />
              <Bar dataKey="watts" radius={[6, 6, 0, 0]}>
                {chartData.map((_, index) => (
                  <Cell key={index} fill={COLORS[index % COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Detailed device table */}
      <div className="card p-5">
        <h3
          className="text-sm font-semibold mb-4"
          style={{
            fontFamily: "'Space Grotesk', sans-serif",
            color: "var(--text-muted)",
            letterSpacing: "0.08em",
          }}
        >
          DEVICE DETAILS
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr style={{ borderBottom: "1px solid var(--border)" }}>
                {["Device", "Count", "W/unit", "Total"].map((h) => (
                  <th
                    key={h}
                    className="pb-2 text-left"
                    style={{
                      color: "var(--text-muted)",
                      fontFamily: "'Space Grotesk', sans-serif",
                      fontWeight: 500,
                      fontSize: "0.75rem",
                      letterSpacing: "0.06em",
                    }}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {result.device_breakdown.map((d, i) => (
                <tr
                  key={i}
                  style={{ borderBottom: "1px solid rgba(255,255,255,0.04)" }}
                >
                  <td className="py-2 capitalize" style={{ color: "var(--text-primary)" }}>
                    {d.device_type.replace("_", " ")}
                  </td>
                  <td className="py-2" style={{ color: "var(--text-muted)", fontFamily: "'JetBrains Mono'" }}>
                    ×{d.count}
                  </td>
                  <td className="py-2" style={{ color: "var(--text-muted)", fontFamily: "'JetBrains Mono'" }}>
                    {d.watts_each}W
                  </td>
                  <td
                    className="py-2 font-bold"
                    style={{ color: "var(--accent-green)", fontFamily: "'JetBrains Mono'" }}
                  >
                    {d.total_watts}W
                  </td>
                </tr>
              ))}
              <tr>
                <td colSpan={3} className="pt-3 font-bold" style={{ fontFamily: "'Space Grotesk'" }}>
                  Total Load
                </td>
                <td
                  className="pt-3 font-bold text-base"
                  style={{ color: "var(--accent-yellow)", fontFamily: "'JetBrains Mono'" }}
                >
                  {result.total_load_watts}W
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
