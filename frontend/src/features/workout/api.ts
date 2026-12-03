import { callApi } from '@/lib/api';
import type {
  LogSetInput, RestState, SetLog, StartWorkoutInput, SwapExerciseInput, SwapResult,
  UpdateSetInput, WorkoutDetail, WorkoutSummary,
} from '@/lib/contracts';

/** Auth supplies the current token at call time, including after token refresh. */
export function workoutApi(getAccessToken: () => Promise<string | null>) {
  return {
    async startWorkout(body: StartWorkoutInput) {
      return callApi<WorkoutDetail>('startWorkout', { accessToken: await getAccessToken(), body });
    },
    async getActiveWorkout() {
      return callApi<WorkoutDetail | null>('getActiveWorkout', { accessToken: await getAccessToken() });
    },
    async getWorkout(sessionId: string) {
      return callApi<WorkoutDetail>('getWorkout', {
        accessToken: await getAccessToken(), params: { sessionId },
      });
    },
    async logSet(body: LogSetInput) {
      return callApi<SetLog>('logSet', { accessToken: await getAccessToken(), body });
    },
    async finishWorkout(sessionId: string, operationId: string) {
      return callApi<WorkoutDetail>('finishWorkout', {
        accessToken: await getAccessToken(), params: { sessionId }, body: { operationId },
      });
    },
    async saveRestState(sessionId: string, body: RestState) {
      return callApi<RestState>('saveRestState', {
        accessToken: await getAccessToken(), params: { sessionId }, body,
      });
    },
    async updateSet(setId: string, body: UpdateSetInput) {
      return callApi<SetLog>('updateSet', {
        accessToken: await getAccessToken(), params: { setId }, body,
      });
    },
    async setDeleted(setId: string, deleted: boolean) {
      return callApi<SetLog>(deleted ? 'deleteSet' : 'restoreSet', {
        accessToken: await getAccessToken(), params: { setId },
      });
    },
    async swapExercise(body: SwapExerciseInput) {
      return callApi<SwapResult>('swapExercise', { accessToken: await getAccessToken(), body });
    },
    async listHistory(offset: number, limit: number) {
      return callApi<WorkoutSummary[]>('listHistory', {
        accessToken: await getAccessToken(), query: { offset, limit },
      });
    },
  };
}
