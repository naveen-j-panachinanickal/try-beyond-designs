from fastapi import FastAPI, File, UploadFile
from pydantic import BaseModel

from app.services.plan_processor import create_initial_plan_geometry


app = FastAPI(title="Plan To 3D API")


class Point(BaseModel):
    x: float
    y: float


class Wall(BaseModel):
    id: str
    start: Point
    end: Point
    thickness: float = 0.2
    height: float = 3.0


class PlanGeometry(BaseModel):
    scale_pixels_per_meter: float
    walls: list[Wall]
    doors: list[dict] = []
    windows: list[dict] = []
    rooms: list[dict] = []


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/plans/analyze", response_model=PlanGeometry)
async def analyze_plan(file: UploadFile = File(...)) -> PlanGeometry:
    content = await file.read()
    geometry = create_initial_plan_geometry(content, file.content_type or "")
    return PlanGeometry(**geometry)

