// ─── Device Types ─────────────────────────────────────────────────────────────

export interface DeviceConfig {
  device_type: string;
  label: string;
  icon: string;
  default_watts: number;
  category: "cooling" | "lighting" | "entertainment" | "appliance" | "work";
}

export const DEVICES: DeviceConfig[] = [
  { device_type: "fan",           label: "Ceiling Fan",     icon: "🌀", default_watts: 75,  category: "cooling"        },
  { device_type: "air_cooler",    label: "Air Cooler",      icon: "❄️", default_watts: 180, category: "cooling"        },
  { device_type: "light",         label: "LED Light",       icon: "💡", default_watts: 15,  category: "lighting"       },
  { device_type: "tv",            label: "LED TV (32\")",   icon: "📺", default_watts: 80,  category: "entertainment"  },
  { device_type: "refrigerator",  label: "Refrigerator",    icon: "🧊", default_watts: 150, category: "appliance"      },
  { device_type: "computer",      label: "Computer/Laptop", icon: "💻", default_watts: 120, category: "work"           },
  { device_type: "router",        label: "WiFi Router",     icon: "📡", default_watts: 10,  category: "work"           },
  { device_type: "phone_charger", label: "Phone Charger",   icon: "🔌", default_watts: 10,  category: "work"           },
  { device_type: "water_pump",    label: "Water Pump",      icon: "💧", default_watts: 300, category: "appliance"      },
];

// ─── API Request/Response ─────────────────────────────────────────────────────

export interface DeviceInput {
  device_type: string;
  count: number;
  custom_watts?: number;
}

export interface CalculationRequest {
  devices: DeviceInput[];
  battery_voltage: number;
  efficiency: number;
  battery_capacity_ah?: number;
  desired_backup_hours?: number;
}

export interface DeviceBreakdown {
  device_type: string;
  count: number;
  watts_each: number;
  total_watts: number;
}

export interface CalculationResponse {
  total_load_watts: number;
  device_breakdown: DeviceBreakdown[];
  battery_voltage: number;
  efficiency: number;
  recommended_ah_for_4h: number;
  recommended_ah_for_8h: number;
  recommended_ah_for_12h: number;
  backup_time_hours: number | null;
  battery_capacity_ah: number | null;
  required_ah: number | null;
  desired_backup_hours: number | null;
  ml_adjusted_backup_hours: number | null;
  timestamp: string;
  calculation_id: number | null;
}

// ─── Preset Profiles ──────────────────────────────────────────────────────────

export interface PresetProfile {
  name: string;
  description: string;
  devices: Record<string, number>;
}

export type PresetMap = Record<string, PresetProfile>;

// ─── Form State ───────────────────────────────────────────────────────────────

export type DeviceCounts = Record<string, number>;

export interface FormState {
  deviceCounts: DeviceCounts;
  batteryVoltage: 12 | 24;
  efficiency: number;
  batteryCapacityAh: string;
  desiredBackupHours: string;
}
