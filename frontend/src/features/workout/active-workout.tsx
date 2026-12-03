'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/layout';
import { TextField } from '@/components/ui/text-field';
import { catalogApi } from '@/features/catalog/api';
import { AlternativePicker, type AlternativeChoice } from '@/features/catalog/components/AlternativePicker';
import { FormGuide } from '@/features/catalog/components/FormGuide';
import { identityApi } from '@/features/identity/api';
import type {
  AlternativeKind, ApiResult, DisplayUnit, Exercise, LogSetInput, RestState, SetLog,
  SwapExerciseInput, UpdateSetInput, WorkoutDetail, WorkoutExercise,
} from '@/lib/contracts';
import { durationSeconds, formatClock, formatDuration } from '@/lib/dates';
import { getAccessToken as currentAccessToken } from '@/lib/supabase/client';
import { formatLoad, kgToDisplay, loadConventionLabel, parseWeightInput } from '@/lib/units';

import { workoutApi } from './api';
import { extendRest, pauseRest, remainingSeconds, resumeRest, skipRest } from './timer';

type WorkoutApi = ReturnType<typeof workoutApi>;
type Mutate = <T>(
  action: () => Promise<ApiResult<T>>,
  apply?: (detail: WorkoutDetail, data: T) => WorkoutDetail,
) => Promise<boolean>;

interface ActiveWorkoutProps {
  sessionId: string;
  getAccessToken?: () => Promise<string | null>;
  displayUnit?: DisplayUnit;
}

export function ActiveWorkout({ sessionId, getAccessToken = currentAccessToken, displayUnit }: ActiveWorkoutProps) {
  const [detail, setDetail] = useState<WorkoutDetail | null>(null);
  const [unit, setUnit] = useState<DisplayUnit | null>(displayUnit ?? null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [confirmFinish, setConfirmFinish] = useState(false);
  const operation = useRef<string | null>(null);
  const inFlight = useRef(false);
  const api = workoutApi(getAccessToken);
  const blocked = busy || loadError !== null;

  useEffect(() => {
    let canceled = false;
    void Promise.all([
      workoutApi(getAccessToken).getWorkout(sessionId),
      displayUnit ? null : identityApi(getAccessToken).getProfile(),
    ]).then(([workout, profile]) => {
      if (canceled) return;
      setLoadError(workout.error?.message ?? profile?.error?.message ?? null);
      setDetail(workout.data);
      setUnit(displayUnit ?? profile?.data?.displayUnit ?? null);
    }).catch(() => {
      if (!canceled) setLoadError('Could not load your workout. Please try again.');
    });
    return () => { canceled = true; };
  }, [sessionId, getAccessToken, displayUnit, attempt]);

  const mutate: Mutate = async (action, apply) => {
    if (inFlight.current || !detail || loadError) return false;
    inFlight.current = true;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const result = await action();
      if (result.error) {
        setError(result.error.message);
        return false;
      }
      if (apply) {
        setDetail(apply(detail, result.data));
      } else {
        try {
          const refreshed = await api.getWorkout(sessionId);
          if (refreshed.error) setLoadError(refreshed.error.message);
          else setDetail(refreshed.data);
        } catch {
          setLoadError('Your change was saved. Reload to see your updated workout.');
        }
      }
      return true;
    } catch {
      setError('Could not confirm the change. Please try again.');
      return false;
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };

  async function finish() {
    operation.current ??= crypto.randomUUID();
    const id = operation.current;
    if (await mutate(() => api.finishWorkout(sessionId, id), (_, saved) => saved)) {
      setConfirmFinish(false);
      operation.current = null;
      setNotice('Workout saved.');
    }
  }

  const loadFeedback = loadError && (
    <div className="flex flex-col items-start gap-2">
      <p role="alert">{loadError}</p>
      <Button variant="secondary" onClick={() => setAttempt((n) => n + 1)}>
        Reload workout
      </Button>
    </div>
  );

  if (!detail || !unit) {
    return loadFeedback || <p role="status">Loading workout…</p>;
  }

  const { session, exercises } = detail;
  const active = session.status === 'active';
  const sets = exercises.reduce((count, exercise) => count + exercise.sets.filter((set) => !set.isDeleted).length, 0);

  return (
    <section className="flex flex-col gap-4" aria-label={active ? 'Active workout' : 'Workout summary'}>
      <PageHeader
        title={session.routineNameSnapshot}
        description={active ? 'Active workout' : [
          session.status === 'completed' ? 'Workout complete' : 'Workout ended early',
          `${sets} ${sets === 1 ? 'set' : 'sets'} logged`,
          session.endedAt && formatDuration(durationSeconds(session.startedAt, session.endedAt)),
        ].filter(Boolean).join(' · ')}
      />
      {loadFeedback}
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      {active && session.restState.status !== 'idle' && (
        <RestTimer
          state={session.restState}
          disabled={blocked}
          onChange={(next) => void mutate(
            () => api.saveRestState(sessionId, next),
            (previous, saved) => ({ ...previous, session: { ...previous.session, restState: saved } }),
          )}
        />
      )}
      {exercises.map((exercise, index) => (
        <ExerciseLogger
          key={exercise.entry.id}
          exercise={exercise}
          unit={unit}
          active={active}
          editable={session.status !== 'stopped'}
          disabled={blocked}
          api={api}
          getAccessToken={getAccessToken}
          mutate={mutate}
          nextExerciseId={exercises.slice(index + 1).find((item) => !item.entry.isReplaced)?.entry.id}
        />
      ))}
      {active ? (
        <div id="finish-workout" tabIndex={-1} className="flex flex-col items-start gap-2">
          {confirmFinish ? (
            <>
              <p>Finish and save this workout? You can still correct logged sets in History.</p>
              <div className="flex flex-wrap gap-2">
                <Button disabled={blocked} onClick={() => void finish()}>Save workout</Button>
                <Button disabled={blocked} variant="secondary" onClick={() => setConfirmFinish(false)}>
                  Keep going
                </Button>
              </div>
            </>
          ) : (
            <Button disabled={blocked} onClick={() => setConfirmFinish(true)}>Finish workout</Button>
          )}
        </div>
      ) : <Link href="/history" className="font-semibold text-brand">Workout history</Link>}
    </section>
  );
}

function RestTimer({ state, disabled, onChange }: {
  state: RestState;
  disabled: boolean;
  onChange: (state: RestState) => void;
}) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (state.status !== 'running') return;
    const timer = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, [state.status]);
  const seconds = remainingSeconds(state, now);

  return (
    <section aria-label="Rest timer" className="flex flex-col gap-2 rounded-lg border border-border p-4">
      <h2 className="font-semibold">{seconds ? 'Rest timer' : 'Rest complete'}</h2>
      <p role="timer" className="text-2xl tabular-nums">{formatClock(seconds)}</p>
      <div className="flex flex-wrap gap-2">
        {seconds > 0 && (
          <>
            <Button variant="secondary" disabled={disabled} onClick={() => onChange(
              state.status === 'paused' ? resumeRest(state, Date.now()) : pauseRest(state, Date.now()),
            )}>{state.status === 'paused' ? 'Resume rest' : 'Pause rest'}</Button>
            <Button variant="secondary" disabled={disabled} onClick={() => onChange(extendRest(state, Date.now()))}>
              +30 seconds
            </Button>
          </>
        )}
        <Button variant="ghost" disabled={disabled} onClick={() => onChange(skipRest())}>
          {seconds ? 'Skip rest' : 'Dismiss timer'}
        </Button>
      </div>
    </section>
  );
}

function ExerciseLogger({
  exercise, unit, active, editable, disabled, api, getAccessToken, mutate, nextExerciseId,
}: {
  exercise: WorkoutExercise;
  unit: DisplayUnit;
  active: boolean;
  editable: boolean;
  disabled: boolean;
  api: WorkoutApi;
  getAccessToken: () => Promise<string | null>;
  mutate: Mutate;
  nextExerciseId?: string;
}) {
  const { entry, lastPerformance, sets } = exercise;
  const [retry, setRetry] = useState<LogSetInput | null>(null);
  const [setFeedback, setSetFeedback] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [guide, setGuide] = useState<Exercise | null>(null);
  const [guideLoading, setGuideLoading] = useState(false);
  const [guideError, setGuideError] = useState<string | null>(null);
  const [panel, setPanel] = useState<'guide' | AlternativeKind | null>(null);
  const swapRequest = useRef<SwapExerciseInput | null>(null);
  const bodyweight = entry.loadConventionSnapshot === 'bodyweight';
  const canLog = active && !entry.isReplaced;
  const remaining = entry.targets.targetSets - sets.filter((set) => !set.isDeleted).length;
  const weightLabel = `${loadConventionLabel(entry.loadConventionSnapshot)} (${unit})`;
  const initialKg = lastPerformance?.weightKg ?? entry.targets.targetKg;

  const loadOptions = useCallback(async (kind: AlternativeKind) => {
    try {
      return await catalogApi().getAlternatives(entry.exerciseId, kind, { accessToken: await getAccessToken() });
    } catch {
      return { data: null, error: { code: 'request_failed' as const, message: 'Could not load alternatives. Try again.' } };
    }
  }, [entry.exerciseId, getAccessToken]);

  async function openPanel(next: 'guide' | AlternativeKind) {
    setPanel(next);
    setGuideError(null);
    if (guide || guideLoading) return;
    setGuideLoading(true);
    try {
      const result = await catalogApi().getExercise(entry.exerciseId);
      if (result.error) setGuideError(result.error.message);
      else setGuide(result.data);
    } finally {
      setGuideLoading(false);
    }
  }

  async function swap({ option }: AlternativeChoice) {
    const previous = swapRequest.current;
    const request = previous?.replacementExerciseId === option.exercise.id && previous.remainingTargets.targetSets === remaining
      ? previous : {
        operationId: crypto.randomUUID(),
        sessionExerciseId: entry.id,
        replacementExerciseId: option.exercise.id,
        remainingTargets: {
          targetSets: remaining,
          targetReps: entry.targets.targetReps,
          restSeconds: entry.targets.restSeconds,
        },
      };
    swapRequest.current = request;
    if (await mutate(() => api.swapExercise(request))) {
      swapRequest.current = null;
      setPanel(null);
    }
  }

  function skipExercise() {
    setPanel(null);
    const next = nextExerciseId ? `exercise-${nextExerciseId}` : 'finish-workout';
    document.getElementById(next)?.focus();
  }

  function applySet(detail: WorkoutDetail, saved: SetLog): WorkoutDetail {
    return {
      ...detail,
      exercises: detail.exercises.map((item) => item.entry.id === entry.id
        ? { ...item, sets: item.sets.map((set) => set.id === saved.id ? saved : set) }
        : item),
    };
  }

  async function log(values: UpdateSetInput) {
    const payload = retry ?? { ...values, sessionExerciseId: entry.id, operationId: crypto.randomUUID() };
    await mutate(async () => {
      setSetFeedback(null);
      setRetry(payload);
      const result = await api.logSet(payload);
      if (result.data) {
        setRetry(null);
        setSetFeedback(result.data.isDeleted ? 'This set was already removed.' : 'Set saved.');
      } else if (['invalid_input', 'conflict', 'not_found', 'forbidden'].includes(result.error.code)) {
        setRetry(null);
        setSetFeedback(result.error.message);
      } else {
        setSetFeedback('Could not confirm the save. Retry the same set.');
      }
      return result;
    });
  }

  return (
    <article id={`exercise-${entry.id}`} tabIndex={-1} aria-label={entry.exerciseNameSnapshot}
      className="flex flex-col gap-3 rounded-lg border border-border p-4">
      <h2 className="text-xl font-semibold">{entry.exerciseNameSnapshot}</h2>
      {canLog && <p>{entry.targets.targetSets} planned sets · {entry.targets.targetReps} target reps</p>}
      {entry.isReplaced && <p>This exercise was replaced. Its logged sets are kept here.</p>}
      {sets.length > 0 && (
        <ol aria-label="Saved sets" className="grid gap-2">
          {sets.map((set) => (
            <li key={set.id} className="flex flex-col gap-2 border-b border-border pb-2">
              <span>Set {set.ordinal} · {set.isDeleted ? 'Removed' : `${set.reps} reps · ${formatLoad(set, entry.loadConventionSnapshot, unit)}`}</span>
              {editable && (editing === set.id ? (
                <SetEditor
                  reps={set.reps} weight={set.weightKg} unit={unit} weightLabel={weightLabel}
                  bodyweight={bodyweight} disabled={disabled} submitLabel="Save correction"
                  onCancel={() => setEditing(null)}
                  onSubmit={async (values) => {
                    if (await mutate(() => api.updateSet(set.id, values), applySet)) setEditing(null);
                  }}
                />
              ) : (
                <div className="flex flex-wrap gap-2">
                  {!set.isDeleted && (
                    <Button variant="ghost" disabled={disabled} onClick={() => setEditing(set.id)}>
                      Edit set {set.ordinal}
                    </Button>
                  )}
                  <Button variant="ghost" disabled={disabled} onClick={() => void mutate(
                    () => api.setDeleted(set.id, !set.isDeleted), applySet,
                  )}>{set.isDeleted ? `Undo removal of set ${set.ordinal}` : `Remove set ${set.ordinal}`}</Button>
                </div>
              ))}
            </li>
          ))}
        </ol>
      )}
      {canLog && (
        <>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" disabled={disabled || guideLoading} onClick={() => void openPanel('guide')}>
              Form &amp; cues
            </Button>
            {remaining > 0 && (
              <Button variant="secondary" disabled={disabled || guideLoading} onClick={() => void openPanel('substitution')}>
                Machine taken?
              </Button>
            )}
          </div>
          {guideLoading && <p role="status">Loading exercise…</p>}
          {guideError && <p role="alert">{guideError}</p>}
          {panel === 'guide' && guide && (
            <FormGuide exercise={guide} onClose={() => setPanel(null)} onSkip={skipExercise}
              onTryEasier={remaining > 0 ? () => setPanel('regression') : undefined} />
          )}
          {panel && panel !== 'guide' && guide && (
            <AlternativePicker
              key={panel}
              current={{ ...guide, targetKg: entry.targets.targetKg }}
              displayUnit={unit}
              initialKind={panel}
              loadOptions={loadOptions}
              busy={disabled}
              onConfirm={(choice) => void swap(choice)}
              onCancel={() => setPanel(null)}
              onSkip={skipExercise}
            />
          )}
          <p className="text-sm">Prefilled from {lastPerformance ? 'your prior result for this exercise' : 'routine targets'}.</p>
          <SetEditor
            reps={lastPerformance?.reps ?? entry.targets.targetReps} weight={initialKg} unit={unit}
            weightLabel={weightLabel} bodyweight={bodyweight} disabled={disabled}
            locked={retry !== null}
            submitLabel={retry ? 'Retry same set' : 'Complete set'}
            onSubmit={log}
          />
          {setFeedback && <p role="status">{setFeedback}</p>}
        </>
      )}
    </article>
  );
}

function SetEditor({
  reps, weight, unit, weightLabel, bodyweight, disabled, locked, submitLabel, onSubmit, onCancel,
}: {
  reps: number;
  weight: number | null;
  unit: DisplayUnit;
  weightLabel: string;
  bodyweight: boolean;
  disabled: boolean;
  locked?: boolean;
  submitLabel: string;
  onSubmit: (values: UpdateSetInput) => Promise<void>;
  onCancel?: () => void;
}) {
  const [repsText, setRepsText] = useState(String(reps));
  const initialWeightText = weight === null ? '' : String(kgToDisplay(weight, unit));
  const [weightText, setWeightText] = useState(initialWeightText);
  const [error, setError] = useState<string | null>(null);

  function submit() {
    const count = Number(repsText);
    if (!/^\d+$/.test(repsText) || count < 1 || count > 100) {
      setError('Enter 1–100 whole reps.');
      return;
    }
    if (bodyweight) {
      setError(null);
      void onSubmit({ reps: count, loadMode: 'bodyweight', weightKg: null });
      return;
    }
    const parsed = weight !== null && weightText === initialWeightText
      ? { ok: true as const, kg: weight }
      : parseWeightInput(weightText, unit);
    if (!parsed.ok) {
      setError(parsed.message);
      return;
    }
    setError(null);
    void onSubmit({ reps: count, loadMode: 'weighted', weightKg: parsed.kg });
  }

  return (
    <form className="flex flex-col gap-2" onSubmit={(event) => { event.preventDefault(); submit(); }}>
      <TextField label="Actual reps" type="number" min={1} max={100} step={1} value={repsText}
        disabled={disabled || locked} onChange={(event) => setRepsText(event.target.value)} />
      {bodyweight ? <p>Bodyweight · no added load</p> : (
        <TextField label={weightLabel} inputMode="decimal" value={weightText} disabled={disabled || locked}
          onChange={(event) => setWeightText(event.target.value)} />
      )}
      {error && <p role="alert">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={disabled}>{submitLabel}</Button>
        {onCancel && <Button variant="secondary" disabled={disabled} onClick={onCancel}>Cancel edit</Button>}
      </div>
    </form>
  );
}
