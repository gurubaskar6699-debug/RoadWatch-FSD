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


HAZARD_ALIASES: dict[str, str] = {
    "fire_or_smoke": "fire_smoke",
    "fire/smoke": "fire_smoke",
    "hazardous_cargo_spill": "chemical_spill",
    "fog": "poor_visibility",
}


def normalize_hazard_key(raw: str) -> str:
    cleaned = raw.strip().lower().replace(" ", "_")
    return HAZARD_ALIASES.get(cleaned, cleaned)


def mask_reporter_contact(value: str | None) -> str | None:
    if not value:
        return None
    cleaned = str(value).strip()
    if not cleaned:
        return None
    if len(cleaned) <= 4:
        return "****"
    return f"{'*' * (len(cleaned) - 4)}{cleaned[-4:]}"


class IncidentCreate(BaseModel):
    id: str | None = Field(
        default=None,
        min_length=1,
        max_length=64,
        pattern=r"^[A-Za-z0-9_-]+$",
        description="Optional client/original incident ID to preserve when persisting without duplication.",
    )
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
        seen: list[str] = []
        for val in values:
            if isinstance(val, str) and val.strip():
                normalized = normalize_hazard_key(val)
                if normalized not in seen:
                    seen.append(normalized)
        return seen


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
    reporter_contact: str | None = None

    @field_validator("reporter_contact", mode="before")
    @classmethod
    def sanitize_exposed_contact(cls, value: str | None) -> str | None:
        return mask_reporter_contact(value)

    priority: str | None
    triage_assessment: dict[str, Any] | None
    status: str
    is_simulated: bool
    created_at: datetime


def serialize_incident_for_viewer(incident: Any, *, include_masked_contact: bool) -> IncidentOut:
    """
    Serialize an incident while strictly omitting reporter_contact for public callers
    and returning only masked contact metadata to authenticated operators/admins.
    """
    out = IncidentOut.model_validate(incident)
    if not include_masked_contact:
        return out.model_copy(update={"reporter_contact": None})
    return out.model_copy(update={"reporter_contact": mask_reporter_contact(out.reporter_contact)})
