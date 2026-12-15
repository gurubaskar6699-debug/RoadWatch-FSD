from datetime import datetime
from typing import Any, Literal
from pydantic import BaseModel, ConfigDict, Field, field_validator


InjurySeverity = Literal[
    "none",
    "minor",
    "moderate",
    "severe",
    "critical_life_threatening",
    "unknown",
]

RoadBlockageStatus = Literal[
    "none",
    "partial_lane",
    "full_carriageway",
    "unknown",
]


class IncidentCreate(BaseModel):
    incident_type: str = Field(
        default="collision",
        min_length=2,
        max_length=64,
        description="Accident or hazard category (e.g., collision, pedestrian_hit, rollover, two_wheeler_crash, multi_vehicle_pileup).",
    )
    latitude: float = Field(..., ge=-90.0, le=90.0)
    longitude: float = Field(..., ge=-180.0, le=180.0)
    location_label: str = Field(..., min_length=2, max_length=200)
    description: str = Field(..., min_length=5, max_length=2000)
    reported_injury_severity: InjurySeverity = "unknown"
    people_involved: int = Field(default=1, ge=1, le=500)
    road_blockage: RoadBlockageStatus = "unknown"
    immediate_hazards: list[str] = Field(default_factory=list, max_length=12)
    reporter_contact: str | None = Field(default=None, max_length=120)
    is_simulated: bool = False
    auto_assess_priority: bool = True

    @field_validator("incident_type", "location_label", "description")
    @classmethod
    def strip_required_text(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Field cannot be blank or whitespace only.")
        return cleaned

    @field_validator("reporter_contact")
    @classmethod
    def normalize_contact(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None

    @field_validator("immediate_hazards")
    @classmethod
    def sanitize_hazards(cls, values: list[str]) -> list[str]:
        return [v.strip().lower().replace(" ", "_") for v in values if isinstance(v, str) and v.strip()]


class TriageFactor(BaseModel):
    factor: str
    value: Any
    points: int
    rationale: str


class TriageResultSchema(BaseModel):
    incident_id: str
    priority_level: Literal["CRITICAL", "HIGH", "MEDIUM", "LOW"]
    score: int
    reasons: list[str]
    factors_considered: list[TriageFactor]
    timestamp: datetime
    requires_human_review: bool = True
    disclaimer: str


class IncidentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    incident_type: str
    latitude: float
    longitude: float
    location_label: str
    description: str
    reported_injury_severity: str
    people_involved: int
    road_blockage: str
    immediate_hazards: list[str]
    reporter_contact: str | None
    priority: str | None
    triage_assessment: dict[str, Any] | None
    status: str
    is_simulated: bool
    created_at: datetime
