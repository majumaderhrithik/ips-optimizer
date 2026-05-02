# ⚡ Smart IPS Load Optimizer

A full-stack household power backup calculator built for IPS/UPS systems — especially designed for Bangladesh's load-shedding context.

## 🧩 Architecture

```
smart-ips-optimizer/
├── backend/          # FastAPI (Python)
│   ├── main.py       # All API logic
│   ├── requirements.txt
│   └── render.yaml   # Render deployment config
└── frontend/         # Next.js (TypeScript)
    ├── pages/        # Next.js pages
    ├── components/   # React components
    ├── lib/          # API client
    ├── types/        # TypeScript types
    ├── styles/       # Global CSS
    └── vercel.json   # Vercel deployment config
```

## 🚀 Local Development

### Backend (FastAPI)

```bash
cd backend
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

API docs available at: http://localhost:8000/docs

### Frontend (Next.js)

```bash
cd frontend
npm install
# Set your backend URL:
echo "NEXT_PUBLIC_API_URL=http://localhost:8000" > .env.local
npm run dev
```

App available at: http://localhost:3000

---

## ☁️ Deployment

### Backend → Render

1. Push `backend/` to a GitHub repo
2. Go to [render.com](https://render.com) → New Web Service
3. Connect repo, set:
   - Build: `pip install -r requirements.txt`
   - Start: `uvicorn main:app --host 0.0.0.0 --port $PORT`
4. Copy your Render URL (e.g. `https://smart-ips-api.onrender.com`)

### Frontend → Vercel

1. Push `frontend/` to GitHub
2. Go to [vercel.com](https://vercel.com) → New Project → Import repo
3. Add environment variable:
   - `NEXT_PUBLIC_API_URL` = your Render backend URL
4. Deploy!

---

## 📡 API Reference

### `POST /calculate`

```json
{
  "devices": [
    { "device_type": "fan", "count": 3 },
    { "device_type": "light", "count": 6 },
    { "device_type": "tv", "count": 1 }
  ],
  "battery_voltage": 12,
  "efficiency": 0.8,
  "battery_capacity_ah": 100,
  "desired_backup_hours": 8
}
```

**Response:**
```json
{
  "total_load_watts": 405,
  "recommended_ah_for_4h": 169,
  "recommended_ah_for_8h": 338,
  "recommended_ah_for_12h": 506,
  "backup_time_hours": 2.37,
  "ml_adjusted_backup_hours": 2.03,
  "required_ah": 338,
  ...
}
```

### `GET /devices` — list all device types
### `GET /presets` — list preset profiles
### `GET /history?limit=10` — recent calculations

---

## ⚙️ Power Calculation Formulas

```
Total Load (W)    = Σ (device_count × watt_rating)
Backup Time (h)   = (Ah × Voltage × Efficiency) / Total Load
Required Ah       = (Total Load × Hours) / (Voltage × Efficiency)
```

### ML Adjustment Factors
- **Battery aging**: 0.90 (10% capacity loss over time)
- **Temperature** (tropical climate ~35°C): 0.95
- **Peukert effect**: 0.93–1.0 depending on load current

---

## 🏠 Device Watt Ratings

| Device | Watts |
|--------|-------|
| Ceiling Fan | 75W |
| LED Light | 15W |
| LED TV 32" | 80W |
| Refrigerator | 150W |
| Computer/Laptop | 120W |
| Air Cooler | 180W |
| WiFi Router | 10W |
| Phone Charger | 10W |
| Water Pump | 300W |

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js 14, TypeScript, Tailwind CSS, Recharts |
| Backend | FastAPI, Pydantic v2, SQLite |
| Deployment | Vercel (frontend), Render (backend) |
| Charts | Recharts |

---

## 📋 Features

- ✅ Device stepper controls (fan, lights, TV, etc.)
- ✅ Live watt preview as you add devices
- ✅ Battery voltage selector (12V / 24V)
- ✅ Efficiency slider (50%–100%)
- ✅ Optional: enter Ah → get backup time
- ✅ Optional: enter hours → get required Ah
- ✅ Recommendations for 4h / 8h / 12h backup
- ✅ ML-adjusted realistic backup estimate
- ✅ All calculations persisted to SQLite
- ✅ Preset profiles: Small Home, Medium Home, Large Home, Office
- ✅ Device breakdown bar chart
- ✅ Calculation history API
- ✅ Mobile responsive
- ✅ Full Pydantic validation
- ✅ FastAPI auto-docs at `/docs`
