"""Exercise the workout journey through FastAPI and real, isolated persistence."""

from datetime import UTC, datetime
from uuid import uuid4

import httpx
import pytest

from tests.integration.test_schedule import new_routine, plan

pytestmark = pytest.mark.anyio


async def test_planned_workout_can_be_completed_and_reopened(
    api: httpx.AsyncClient, alex: dict[str, str], bailey: dict[str, str]
) -> None:
    routine_id = await new_routine(api, alex)
    schedule = await plan(api, alex, routine_id, datetime.now(UTC).date().isoformat())
    assert schedule.status_code == 201, schedule.text
    schedule_id = schedule.json()["data"]["id"]

    async def write(method: str, path: str, body: dict[str, object] | None = None):
        response = await api.request(method, f"/api/v1{path}", headers=alex, json=body)
        assert response.status_code == 200, response.text
        return response.json()["data"]

    async def read(path: str, user: dict[str, str] = alex):
        response = await api.get(f"/api/v1{path}", headers=user)
        assert response.status_code == 200, response.text
        return response.json()["data"]

    workout = await write("POST", "/workouts", {
        "routineId": routine_id, "scheduleId": schedule_id, "operationId": str(uuid4()),
    })
    workout_path = f"/workouts/{workout['session']['id']}"
    entry = workout["exercises"][0]["entry"]
    assert (await read("/workouts/active"))["session"]["id"] == workout["session"]["id"]
    assert await read("/history") == []
    assert (await api.get(f"/api/v1{workout_path}", headers=bailey)).status_code == 404

    values = {"reps": 10, "weightKg": 60, "loadMode": "weighted"}
    log = {**values, "sessionExerciseId": entry["id"], "operationId": str(uuid4())}
    saved = await write("POST", "/sets", log)
    assert await write("POST", "/sets", log) == saved
    assert (await read(workout_path))["session"]["restState"]["status"] == "running"
    paused = {"status": "paused", "endsAt": None, "remainingSeconds": 45}
    assert await write("PUT", f"{workout_path}/rest", paused) == paused
    assert (await read(workout_path))["session"]["restState"] == paused

    alternatives = await read(f"/exercises/{entry['exerciseId']}/alternatives?kind=substitution")
    swap = await write("POST", "/swaps", {
        "sessionExerciseId": entry["id"],
        "replacementExerciseId": alternatives[0]["exercise"]["id"],
        "operationId": str(uuid4()),
        "remainingTargets": {"targetSets": 2, "targetReps": 10, "restSeconds": 90},
    })
    assert swap["replaced"]["isReplaced"]
    assert swap["replacement"]["targets"]["targetKg"] is None
    assert (await read(workout_path))["exercises"][0]["sets"] == [saved]

    finish = {"operationId": str(uuid4())}
    finished = await write("POST", f"{workout_path}/finish", finish)
    assert finished["session"]["status"] == "completed"
    assert (await write("POST", f"{workout_path}/finish", finish))["session"] == finished["session"]
    assert await read("/workouts/active") is None
    assert (await read("/schedule"))[0]["status"] == "completed"

    set_path = f"/sets/{saved['id']}"
    assert (await write("PATCH", set_path, {**values, "reps": 8}))["reps"] == 8
    assert (await write("DELETE", set_path))["isDeleted"]
    assert (await read("/history"))[0]["setCount"] == 0
    assert not (await write("POST", f"{set_path}/restore"))["isDeleted"]
    assert (await read("/history"))[0]["weightedVolumeKg"] == 480
    assert await read("/history?limit=1&offset=1") == []
    assert await read("/history", bailey) == []
