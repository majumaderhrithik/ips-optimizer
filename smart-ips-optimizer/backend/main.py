"""
Smart IPS Load Optimizer - FastAPI Backend
Calculates household power backup requirements for IPS/UPS systems.
"""

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, validator
from typing import Optional, List
import sqlite3
import json
import math
from datetime import datetime

# ─── App Initialization ────────────────────────────────────────────────────────

app = FastAPI(
    title="Smart IPS Load Optimizer API",
    description="Calculate power backup requirements for household IPS systems",
    version="1.0.0",
)

# Allow all origins for development; restrict in production via env var
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ─── Device Watt Ratings (Standard Bangladesh market values) ───────────────────

DEVICE_WATT_RATINGS = {
    "fan": 75,          # Ceiling fan (energy-saving)
    "light": 15,        # LED bulb
    "tv": 80,           # 32" LED TV
    "refrigerator": 150,
    "computer": 120,
    "router": 10,
    "phone_charger": 10,
    "iron": 1000,
    "air_cooler": 180,
    "water_pump": 300,
}

# ─── Preset Profiles ───────────────────────────────────────────────────────────

PRESET_PROFILES = {
    "small_home": {
        "name": "Small Home",
        "description": "1-2 rooms, basic essentials",
        "devices": {"fan": 2, "light": 4, "tv": 1, "router": 1, "phone_charger": 2},
    },
    "medium_home": {
        "name": "Medium Home",
        "description": "3-4 rooms, family setup",
        "devices": {"fan": 4, "light": 8, "tv": 2, "router": 1, "phone_charger": 3, "computer": 1},
    },
    "large_home": {
        "name": "Large Home",
        "description": "5+ rooms, full household",
        "devices": {"fan": 6, "light": 12, "tv": 3, "router": 1, "phone_charger": 4, "computer": 2, "refrigerator": 1},
    },
    "office": {
        "name": "Small Office",
        "description": "Office setup with workstations",
        "devices": {"fan": 4, "light": 10, "computer": 5, "router": 2, "phone_charger": 5},
    },
}

# ─── Pydantic Models ───────────────────────────────────────────────────────────

class DeviceInput(BaseModel):
    """Represents a single device type with count and optional custom wattage."""
    device_type: str = Field(..., description="Device category name")
    count: int = Field(..., ge=0, le=100, description="Number of units (0–100)")
    custom_watts: Optional[float] = Field(None, ge=1, le=5000, description="Override default wattage")

    @validator("device_type")
    def validate_device_type(cls, v):
        known = list(DEVICE_WATT_RATINGS.keys()) + ["custom"]
        if v not in known:
            raise ValueError(f"Unknown device type: {v}. Valid: {known}")
        return v


class CalculationRequest(BaseModel):
    """Full calculation request payload."""
    devices: List[DeviceInput] = Field(..., min_items=1, description="List of devices")
    battery_voltage: int = Field(12, description="Battery voltage (12V or 24V)")
    efficiency: float = Field(0.8, ge=0.5, le=1.0, description="Inverter efficiency (0.5–1.0)")
    battery_capacity_ah: Optional[float] = Field(None, ge=20, le=2000, description="Optional: specify Ah to calculate backup time")
    desired_backup_hours: Optional[float] = Field(None, ge=0.5, le=24, description="Optional: specify hours to recommend Ah")
    profile_id: Optional[str] = Field(None, description="Preset profile ID")

    @validator("battery_voltage")
    def validate_voltage(cls, v):
        if v not in [12, 24, 36, 48]:
            raise ValueError("Battery voltage must be 12V, 24V, 36V, or 48V")
        return v


class DeviceBreakdown(BaseModel):
    device_type: str
    count: int
    watts_each: float
    total_watts: float


class CalculationResponse(BaseModel):
    """Structured response for a power calculation."""
    total_load_watts: float
    device_breakdown: List[DeviceBreakdown]
    battery_voltage: int
    efficiency: float

    # Recommendations
    recommended_ah_for_4h: float
    recommended_ah_for_8h: float
    recommended_ah_for_12h: float

    # If user specified Ah → backup time
    backup_time_hours: Optional[float] = None
    battery_capacity_ah: Optional[float] = None

    # If user specified hours → Ah needed
    required_ah: Optional[float] = None
    desired_backup_hours: Optional[float] = None

    # ML-adjusted estimate
    ml_adjusted_backup_hours: Optional[float] = None

    # Metadata
    timestamp: str
    calculation_id: Optional[int] = None


# ─── Database Setup ────────────────────────────────────────────────────────────

def init_db():
    """Initialize SQLite database for storing calculations."""
    conn = sqlite3.connect("calculations.db")
    cursor = conn.cursor()
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS calculations (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            timestamp TEXT NOT NULL,
            devices_json TEXT NOT NULL,
            total_load_watts REAL NOT NULL,
            battery_voltage INTEGER NOT NULL,
            efficiency REAL NOT NULL,
            backup_time_hours REAL,
            battery_capacity_ah REAL,
            recommended_ah_4h REAL NOT NULL,
            recommended_ah_8h REAL NOT NULL,
            recommended_ah_12h REAL NOT NULL
        )
    """)
    conn.commit()
    conn.close()


def save_calculation(data: dict) -> int:
    """Save a calculation record and return its ID."""
    conn = sqlite3.connect("calculations.db")
    cursor = conn.cursor()
    cursor.execute("""
        INSERT INTO calculations
            (timestamp, devices_json, total_load_watts, battery_voltage,
             efficiency, backup_time_hours, battery_capacity_ah,
             recommended_ah_4h, recommended_ah_8h, recommended_ah_12h)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    """, (
        data["timestamp"], data["devices_json"], data["total_load_watts"],
        data["battery_voltage"], data["efficiency"], data.get("backup_time_hours"),
        data.get("battery_capacity_ah"), data["recommended_ah_4h"],
        data["recommended_ah_8h"], data["recommended_ah_12h"],
    ))
    conn.commit()
    calc_id = cursor.lastrowid
    conn.close()
    return calc_id


# ─── ML Adjustment (Heuristic model) ──────────────────────────────────────────

def ml_adjust_backup_time(
    backup_time_hours: float,
    total_load_watts: float,
    efficiency: float,
    voltage: int,
) -> float:
    """
    Heuristic-based ML adjustment for realistic backup time.
    Accounts for:
    - Battery aging (≈10% capacity loss assumed)
    - Load variance (high loads degrade battery faster non-linearly)
    - Temperature factor (Bangladesh climate: ~35°C → ~5% efficiency loss)
    - Peukert effect: higher current draw = less effective capacity
    """
    # Battery aging correction
    aging_factor = 0.90

    # Temperature correction for tropical climate (Dhaka avg ~30-35°C)
    temp_factor = 0.95

    # Peukert effect: nonlinear capacity at high loads
    # C-rate = load_amps / capacity_amps (approximated)
    load_amps = total_load_watts / voltage
    peukert_factor = 1.0
    if load_amps > 20:
        peukert_factor = 0.93
    elif load_amps > 10:
        peukert_factor = 0.97

    adjusted = backup_time_hours * aging_factor * temp_factor * peukert_factor
    return round(adjusted, 2)


# ─── Core Calculation Logic ────────────────────────────────────────────────────

def calculate_backup_time(total_watts: float, ah: float, voltage: int, efficiency: float) -> float:
    """
    Backup Time (h) = (Ah × Voltage × Efficiency) / Total Load (W)
    """
    if total_watts == 0:
        return 0.0
    return round((ah * voltage * efficiency) / total_watts, 2)


def calculate_required_ah(total_watts: float, hours: float, voltage: int, efficiency: float) -> float:
    """
    Required Ah = (Total Load × Hours) / (Voltage × Efficiency)
    """
    if voltage == 0 or efficiency == 0:
        raise ValueError("Voltage and efficiency must be non-zero")
    return math.ceil((total_watts * hours) / (voltage * efficiency))


# ─── API Routes ────────────────────────────────────────────────────────────────

@app.on_event("startup")
async def startup_event():
    init_db()


@app.get("/", tags=["Health"])
def root():
    return {"status": "ok", "message": "Smart IPS Load Optimizer API v1.0"}


@app.get("/devices", tags=["Reference"])
def list_devices():
    """Return all supported device types and their default watt ratings."""
    return {
        "devices": [
            {"type": k, "default_watts": v}
            for k, v in DEVICE_WATT_RATINGS.items()
        ]
    }


@app.get("/presets", tags=["Reference"])
def list_presets():
    """Return all available preset profiles."""
    return {"presets": PRESET_PROFILES}


@app.post("/calculate", response_model=CalculationResponse, tags=["Calculator"])
def calculate(request: CalculationRequest):
    """
    Main calculation endpoint.
    Accepts device list, battery specs, and returns:
    - Total load, breakdown, recommended Ah, backup times
    """
    breakdown: List[DeviceBreakdown] = []
    total_load = 0.0

    for device in request.devices:
        if device.count == 0:
            continue

        # Determine wattage: custom > lookup > error
        if device.custom_watts is not None:
            watts = device.custom_watts
        elif device.device_type in DEVICE_WATT_RATINGS:
            watts = DEVICE_WATT_RATINGS[device.device_type]
        else:
            raise HTTPException(
                status_code=422,
                detail=f"No wattage for '{device.device_type}'. Provide custom_watts."
            )

        line_total = device.count * watts
        total_load += line_total
        breakdown.append(DeviceBreakdown(
            device_type=device.device_type,
            count=device.count,
            watts_each=watts,
            total_watts=line_total,
        ))

    if total_load == 0:
        raise HTTPException(status_code=422, detail="Total load is 0W. Add at least one device with count > 0.")

    # Recommended Ah for standard backup windows
    rec_4h  = calculate_required_ah(total_load, 4,  request.battery_voltage, request.efficiency)
    rec_8h  = calculate_required_ah(total_load, 8,  request.battery_voltage, request.efficiency)
    rec_12h = calculate_required_ah(total_load, 12, request.battery_voltage, request.efficiency)

    # Optional: backup time from specified Ah
    backup_time = None
    ml_adjusted = None
    if request.battery_capacity_ah:
        backup_time = calculate_backup_time(
            total_load, request.battery_capacity_ah,
            request.battery_voltage, request.efficiency
        )
        ml_adjusted = ml_adjust_backup_time(
            backup_time, total_load, request.efficiency, request.battery_voltage
        )

    # Optional: required Ah from desired hours
    required_ah = None
    if request.desired_backup_hours:
        required_ah = calculate_required_ah(
            total_load, request.desired_backup_hours,
            request.battery_voltage, request.efficiency
        )

    timestamp = datetime.utcnow().isoformat() + "Z"

    # Persist to DB
    calc_id = save_calculation({
        "timestamp": timestamp,
        "devices_json": json.dumps([d.dict() for d in request.devices]),
        "total_load_watts": total_load,
        "battery_voltage": request.battery_voltage,
        "efficiency": request.efficiency,
        "backup_time_hours": backup_time,
        "battery_capacity_ah": request.battery_capacity_ah,
        "recommended_ah_4h": rec_4h,
        "recommended_ah_8h": rec_8h,
        "recommended_ah_12h": rec_12h,
    })

    return CalculationResponse(
        total_load_watts=total_load,
        device_breakdown=breakdown,
        battery_voltage=request.battery_voltage,
        efficiency=request.efficiency,
        recommended_ah_for_4h=rec_4h,
        recommended_ah_for_8h=rec_8h,
        recommended_ah_for_12h=rec_12h,
        backup_time_hours=backup_time,
        battery_capacity_ah=request.battery_capacity_ah,
        required_ah=required_ah,
        desired_backup_hours=request.desired_backup_hours,
        ml_adjusted_backup_hours=ml_adjusted,
        timestamp=timestamp,
        calculation_id=calc_id,
    )


@app.get("/history", tags=["History"])
def get_history(limit: int = 10):
    """Retrieve recent calculation history from the database."""
    conn = sqlite3.connect("calculations.db")
    cursor = conn.cursor()
    cursor.execute(
        "SELECT * FROM calculations ORDER BY id DESC LIMIT ?", (limit,)
    )
    rows = cursor.fetchall()
    conn.close()
    columns = [
        "id", "timestamp", "devices_json", "total_load_watts",
        "battery_voltage", "efficiency", "backup_time_hours",
        "battery_capacity_ah", "recommended_ah_4h",
        "recommended_ah_8h", "recommended_ah_12h",
    ]
    return {"history": [dict(zip(columns, row)) for row in rows]}
