"""Authenticated workout and history endpoints."""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Query

from app.contracts.workout import (
    FinishWorkoutInput,
    SwapExerciseInput,
    SwapResult,
    WorkoutDetail,
    WorkoutSummary,
)
from app.core.auth import CurrentUser
from app.core.responses import ApiResponse, ok
from app.core.supabase import UserDatabase
from app.features.identity.dashboard import recent_sessions

from .schemas import LogSetInput, RestState, SetLog, StartWorkoutInput, UpdateSetInput
from .service import WorkoutService

router = APIRouter(tags=["workout"])


@router.post("/workouts", response_model=ApiResponse[WorkoutDetail])
async def start_workout(
    payload: StartWorkoutInput, user: CurrentUser, db: UserDatabase
) -> ApiResponse[WorkoutDetail]:
    return ok(await WorkoutService(db, user.id).start(payload))


@router.get("/workouts/active", response_model=ApiResponse[WorkoutDetail | None])
async def get_active_workout(
    user: CurrentUser, db: UserDatabase
) -> ApiResponse[WorkoutDetail | None]:
    return ok(await WorkoutService(db, user.id).get_active())


@router.get("/workouts/{sessionId}", response_model=ApiResponse[WorkoutDetail])
async def get_workout(
    sessionId: UUID, user: CurrentUser, db: UserDatabase
) -> ApiResponse[WorkoutDetail]:
    return ok(await WorkoutService(db, user.id).get_workout(sessionId))


@router.post("/sets", response_model=ApiResponse[SetLog])
async def log_set(payload: LogSetInput, user: CurrentUser, db: UserDatabase) -> ApiResponse[SetLog]:
    return ok(await WorkoutService(db, user.id).log_set(payload))


@router.patch("/sets/{setId}", response_model=ApiResponse[SetLog])
async def update_set(
    setId: UUID, payload: UpdateSetInput, user: CurrentUser, db: UserDatabase
) -> ApiResponse[SetLog]:
    return ok(await WorkoutService(db, user.id).update_set(setId, payload))


@router.delete("/sets/{setId}", response_model=ApiResponse[SetLog])
async def delete_set(setId: UUID, user: CurrentUser, db: UserDatabase) -> ApiResponse[SetLog]:
    return ok(await WorkoutService(db, user.id).set_deleted(setId, True))


@router.post("/sets/{setId}/restore", response_model=ApiResponse[SetLog])
async def restore_set(setId: UUID, user: CurrentUser, db: UserDatabase) -> ApiResponse[SetLog]:
    return ok(await WorkoutService(db, user.id).set_deleted(setId, False))


@router.post("/swaps", response_model=ApiResponse[SwapResult])
async def swap_exercise(
    payload: SwapExerciseInput, user: CurrentUser, db: UserDatabase
) -> ApiResponse[SwapResult]:
    return ok(await WorkoutService(db, user.id).swap(payload))


@router.put("/workouts/{sessionId}/rest", response_model=ApiResponse[RestState])
async def save_rest_state(
    sessionId: UUID, payload: RestState, user: CurrentUser, db: UserDatabase
) -> ApiResponse[RestState]:
    return ok(await WorkoutService(db, user.id).save_rest(sessionId, payload))


@router.post("/workouts/{sessionId}/finish", response_model=ApiResponse[WorkoutDetail])
async def finish_workout(
    sessionId: UUID, payload: FinishWorkoutInput, user: CurrentUser, db: UserDatabase
) -> ApiResponse[WorkoutDetail]:
    return ok(await WorkoutService(db, user.id).finish(sessionId, payload.operation_id))


@router.get("/history", response_model=ApiResponse[list[WorkoutSummary]])
async def list_history(
    user: CurrentUser,
    db: UserDatabase,
    limit: Annotated[int, Query(ge=1, le=50)] = 20,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> ApiResponse[list[WorkoutSummary]]:
    return ok(await recent_sessions(db, user.id, limit=limit, offset=offset))
