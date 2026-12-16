from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    JSON,
    String,
    Text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.connection import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class SchemaMigrationModel(Base):
    __tablename__ = "schema_migrations"

    id: Mapped[str] = mapped_column(String(120), primary_key=True)
    applied_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now)


class OperatorUserModel(Base):
    __tablename__ = "operators"
    __table_args__ = (
        CheckConstraint("role IN ('operator', 'admin')", name="ck_operators_role"),
    )

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    username: Mapped[str] = mapped_column(String(64), unique=True, index=True, nullable=False)
    display_name: Mapped[str] = mapped_column(String(120), nullable=False)
    role: Mapped[str] = mapped_column(String(32), nullable=False, default="operator")
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    token_version: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now)

    sessions: Mapped[list["OperatorSessionModel"]] = relationship(
        back_populates="operator", cascade="all, delete-orphan"
    )


class OperatorSessionModel(Base):
    __tablename__ = "operator_sessions"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    operator_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("operators.id", ondelete="CASCADE"), nullable=False, index=True
    )
    issued_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    operator: Mapped[OperatorUserModel] = relationship(back_populates="sessions")


class IncidentModel(Base):
    __tablename__ = "incidents"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    incident_type: Mapped[str] = mapped_column(String(64), nullable=False)
    latitude: Mapped[float] = mapped_column(Float, nullable=False)
    longitude: Mapped[float] = mapped_column(Float, nullable=False)
    location_label: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    reported_injury_severity: Mapped[str] = mapped_column(String(64), nullable=False, default="unknown")
    people_involved: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    road_blockage: Mapped[str] = mapped_column(String(64), nullable=False, default="unknown")
    immediate_hazards: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    reporter_contact: Mapped[str | None] = mapped_column(String(120), nullable=True)
    priority: Mapped[str | None] = mapped_column(String(32), nullable=True)
    triage_assessment: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="reported")
    is_simulated: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now)

    dispatches: Mapped[list["DispatchModel"]] = relationship(
        back_populates="incident", cascade="all, delete-orphan"
    )


class FacilityModel(Base):
    __tablename__ = "facilities"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    facility_type: Mapped[str] = mapped_column(String(64), nullable=False)
    latitude: Mapped[float] = mapped_column(Float, nullable=False)
    longitude: Mapped[float] = mapped_column(Float, nullable=False)
    area: Mapped[str] = mapped_column(String(200), nullable=False)
    capabilities: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    availability_status: Mapped[str] = mapped_column(String(120), nullable=False, default="Unknown")
    data_source: Mapped[str] = mapped_column(String(255), nullable=False)
    is_sample_data: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    phone_display: Mapped[str] = mapped_column(String(64), nullable=False, default="Sample Directory")


class DispatchModel(Base):
    __tablename__ = "dispatches"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    incident_id: Mapped[str] = mapped_column(String(64), ForeignKey("incidents.id", ondelete="CASCADE"), nullable=False)
    facility_id: Mapped[str | None] = mapped_column(String(64), ForeignKey("facilities.id", ondelete="SET NULL"), nullable=True)
    current_stage: Mapped[str] = mapped_column(String(64), nullable=False)
    current_stage_index: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="active")
    is_simulated: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    human_confirmed: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    confirmed_by: Mapped[str] = mapped_column(String(120), nullable=False, default="Human Operator")
    estimated_distance_km: Mapped[float | None] = mapped_column(Float, nullable=True)
    estimated_duration_min: Mapped[float | None] = mapped_column(Float, nullable=True)
    route_source: Mapped[str] = mapped_column(String(64), nullable=False, default="unavailable")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now)

    incident: Mapped[IncidentModel] = relationship(back_populates="dispatches")
    facility: Mapped[FacilityModel | None] = relationship()
    events: Mapped[list["DispatchEventModel"]] = relationship(
        back_populates="dispatch",
        cascade="all, delete-orphan",
        order_by="DispatchEventModel.id",
    )


class DispatchEventModel(Base):
    __tablename__ = "dispatch_events"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    dispatch_id: Mapped[str] = mapped_column(String(64), ForeignKey("dispatches.id", ondelete="CASCADE"), nullable=False)
    stage: Mapped[str] = mapped_column(String(64), nullable=False)
    event_note: Mapped[str] = mapped_column(Text, nullable=False)
    timestamp: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now)

    dispatch: Mapped[DispatchModel] = relationship(back_populates="events")
