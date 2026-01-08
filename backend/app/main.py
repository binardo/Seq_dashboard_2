from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
import csv
import random
import asyncio
import json
from datetime import datetime
from pathlib import Path
from typing import Dict, List, Any
from collections import defaultdict
import uuid

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

DEPARTMENTS = {
    "Operations": {"color": "#f97316", "id": "operations"},
    "Clients": {"color": "#3b82f6", "id": "clients"},
    "Investment": {"color": "#a855f7", "id": "investment"},
    "Technology": {"color": "#22c55e", "id": "other"},
    "HR": {"color": "#22c55e", "id": "other"},
    "Finance": {"color": "#22c55e", "id": "other"},
}

DEPARTMENT_DISPLAY = {
    "operations": {"displayName": "Operations", "color": "#f97316"},
    "clients": {"displayName": "Clients", "color": "#3b82f6"},
    "investment": {"displayName": "Investment", "color": "#a855f7"},
    "other": {"displayName": "Other", "color": "#22c55e"},
}

APPS = [
    {"appId": "chatgpt", "displayName": "ChatGPT", "color": "#2dd4bf"},
    {"appId": "sidekick", "displayName": "Sidekick", "color": "#42a1ad"},
    {"appId": "cursor", "displayName": "Cursor", "color": "#60a5fa"},
    {"appId": "vscode", "displayName": "VS Code", "color": "#818cf8"},
    {"appId": "aiplayground", "displayName": "AI Playground", "color": "#a78bfa"},
    {"appId": "perplexity", "displayName": "Perplexity", "color": "#c084fc"},
]

MODELS = [
    "gpt-4o", "gpt-4-turbo", "claude-3-opus", "claude-3-sonnet", 
    "gemini-pro", "llama-3", "mistral-large", "codellama"
]

employees: List[Dict[str, str]] = []
user_stats: Dict[str, Dict[str, Any]] = defaultdict(lambda: {
    "callsToday": 0,
    "tokensInToday": 0,
    "tokensOutToday": 0,
})
app_stats: Dict[str, int] = defaultdict(int)
department_stats: Dict[str, int] = defaultdict(int)
unique_users_per_dept: Dict[str, set] = defaultdict(set)
total_calls_today = 0
recent_events: List[Dict[str, Any]] = []
initial_data_loaded = False

def load_employees():
    global employees
    csv_path = Path(__file__).parent / "data" / "employees.csv"
    if csv_path.exists():
        with open(csv_path, "r") as f:
            reader = csv.DictReader(f)
            employees = list(reader)
    else:
        employees = [
            {"Full Name": "John Doe", "Email Address": "john.doe@company.com", "Department": "Operations"},
            {"Full Name": "Jane Smith", "Email Address": "jane.smith@company.com", "Department": "Clients"},
        ]

def get_department_id(dept_name: str) -> str:
    if dept_name in DEPARTMENTS:
        return DEPARTMENTS[dept_name]["id"]
    return "other"

def generate_initial_data():
    global total_calls_today, initial_data_loaded
    
    load_employees()
    
    num_initial_events = random.randint(800, 1500)
    
    for _ in range(num_initial_events):
        employee = random.choice(employees)
        app_choice = random.choice(APPS)
        dept_id = get_department_id(employee.get("Department", "Other"))
        
        tokens_in = random.randint(50, 2000)
        tokens_out = random.randint(100, 3000)
        
        user_name = employee["Full Name"]
        user_stats[user_name]["callsToday"] += 1
        user_stats[user_name]["tokensInToday"] += tokens_in
        user_stats[user_name]["tokensOutToday"] += tokens_out
        user_stats[user_name]["department"] = dept_id
        user_stats[user_name]["email"] = employee.get("Email Address", "")
        
        app_stats[app_choice["appId"]] += 1
        department_stats[dept_id] += 1
        unique_users_per_dept[dept_id].add(user_name)
        total_calls_today += 1
    
    initial_data_loaded = True

def generate_event() -> Dict[str, Any]:
    global total_calls_today
    
    employee = random.choice(employees)
    app_choice = random.choice(APPS)
    model = random.choice(MODELS)
    dept_id = get_department_id(employee.get("Department", "Other"))
    
    tokens_in = random.randint(50, 2000)
    tokens_out = random.randint(100, 3000)
    duration_ms = random.randint(500, 8000)
    
    user_name = employee["Full Name"]
    user_stats[user_name]["callsToday"] += 1
    user_stats[user_name]["tokensInToday"] += tokens_in
    user_stats[user_name]["tokensOutToday"] += tokens_out
    user_stats[user_name]["department"] = dept_id
    user_stats[user_name]["email"] = employee.get("Email Address", "")
    
    app_stats[app_choice["appId"]] += 1
    department_stats[dept_id] += 1
    unique_users_per_dept[dept_id].add(user_name)
    total_calls_today += 1
    
    event = {
        "id": str(uuid.uuid4()),
        "timestamp": datetime.now().isoformat(),
        "user": {
            "name": user_name,
            "email": employee.get("Email Address", ""),
            "department": dept_id,
        },
        "app": app_choice,
        "model": model,
        "tokensIn": tokens_in,
        "tokensOut": tokens_out,
        "durationMs": duration_ms,
    }
    
    recent_events.insert(0, event)
    if len(recent_events) > 50:
        recent_events.pop()
    
    return event

@app.on_event("startup")
async def startup_event():
    generate_initial_data()

@app.get("/healthz")
async def healthz():
    return {"status": "ok"}

@app.get("/api/config")
async def get_config():
    return {
        "departments": DEPARTMENT_DISPLAY,
        "apps": APPS,
    }

@app.get("/api/aggregates")
async def get_aggregates():
    top_users = sorted(
        [
            {
                "userDisplayName": name,
                "callsToday": stats["callsToday"],
                "tokensInToday": stats["tokensInToday"],
                "tokensOutToday": stats["tokensOutToday"],
                "department": stats.get("department", "other"),
            }
            for name, stats in user_stats.items()
        ],
        key=lambda x: x["callsToday"],
        reverse=True,
    )[:10]
    
    app_stats_list = [
        {
            "appId": app_info["appId"],
            "displayName": app_info["displayName"],
            "color": app_info["color"],
            "callsToday": app_stats.get(app_info["appId"], 0),
        }
        for app_info in APPS
    ]
    
    return {
        "totalCallsToday": total_calls_today,
        "appStats": sorted(app_stats_list, key=lambda x: x["callsToday"], reverse=True),
        "topUsers": top_users,
        "departmentCounts": dict(department_stats),
        "uniqueUsersPerDepartment": {k: len(v) for k, v in unique_users_per_dept.items()},
        "connectionStatus": "connected",
        "dataMode": "Mock Data",
        "initialDataLoaded": initial_data_loaded,
    }

@app.get("/api/events/recent")
async def get_recent_events():
    return recent_events

@app.get("/api/events/stream")
async def stream_events():
    async def event_generator():
        while True:
            await asyncio.sleep(random.uniform(2, 5))
            event = generate_event()
            yield f"data: {json.dumps(event)}\n\n"
    
    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )
