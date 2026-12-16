from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field, field_validator


DISPATCH_STAGES: tuple[str, ...] = (
    "SOS Triggered",
    "Triage",
    "Responder Assigned",
    "En Route",
    "On Scene",
    "Hospital Handover",
    "Resolved",
)


class DispatchCreate(BaseModel):
    incident_id: str = Field(..., min_length=2, max_length=64)
    facility_id: str | None = Field(default=None, max_length=64)
    human_confirmed: bool = Field(
        ...,
        description="Explicit human operator confirmation is mandatory before initiating dispatch.",
    )
    confirmed_by: str | None = Field(
        default=None,
        max_length=120,
        description="Ignored on protected operator routes; attribution is bound server-side from the authenticated operator.",
    )
    event_note: str | None = Field(default=None, max_length=500)
    is_simulated: bool | None = Field(
        default=None,
        description="Optional; defaults to and aligns with the associated incident's is_simulated status.",
    )
    estimated_distance_km: float | None = Field(default=None, ge=0.0)
    estimated_duration_min: float | None = Field(default=None, ge=0.0)
    route_source: str = Field(default="osrm", max_length=64)

    @field_validator("confirmed_by")
    @classmethod
    def clean_operator(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None


class DispatchStageUpdate(BaseModel):
    next_stage: str | None = Field(default=None, max_length=64)
    event_note: str | None = Field(default=None, max_length=500)


class DispatchEventOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    dispatch_id: str
    stage: str
    event_note: str
    timestamp: datetime


class DispatchOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    incident_id: str
    facility_id: str | None
    current_stage: str
    current_stage_index: int
    status: str
    is_simulated: bool
    human_confirmed: bool
    confirmed_by: str
    estimated_distance_km: float | None
    estimated_duration_min: float | None
    route_source: str
    created_at: datetime
    events: list[DispatchEventOut] = []
