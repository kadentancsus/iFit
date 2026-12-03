'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Card, PageHeader } from '@/components/ui/layout';
import { identityApi } from '@/features/identity/api';
import { sessionDetails, sessionStatusLabel } from '@/features/identity/dashboard-view';
import { workoutPath } from '@/features/identity/start-workout';
import type { Profile, WorkoutSummary } from '@/lib/contracts';
import { formatLocalDate, localDateIn } from '@/lib/dates';
import { getAccessToken } from '@/lib/supabase/client';

import { workoutApi } from './api';

const PAGE_SIZE = 20;

export function WorkoutHistory() {
  const [page, setPage] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{
    page: number;
    attempt: number;
    data: { sessions: WorkoutSummary[]; profile: Profile } | null;
    error: string | null;
  } | null>(null);
  const current = result?.page === page && result.attempt === attempt ? result : null;
  const data = current?.data;

  useEffect(() => {
    let canceled = false;
    void Promise.all([
      workoutApi(getAccessToken).listHistory(page * PAGE_SIZE, PAGE_SIZE + 1),
      identityApi().getProfile(),
    ]).then(([history, profile]) => {
      if (canceled) return;
      const data = history.data && profile.data ? { sessions: history.data, profile: profile.data } : null;
      setResult({ page, attempt, data, error: history.error?.message ?? profile.error?.message ?? null });
    }).catch(() => {
      if (!canceled) setResult({ page, attempt, data: null, error: 'Could not load workout history.' });
    });
    return () => { canceled = true; };
  }, [page, attempt]);

  return (
    <>
      <PageHeader title="Workout history" />
      {!current && <p role="status">Loading history…</p>}
      {current?.error && (
        <div className="flex flex-col items-start gap-2">
          <p role="alert">{current.error}</p>
          <Button onClick={() => setAttempt(attempt + 1)}>Retry</Button>
        </div>
      )}
      {data && (
        <>
          {data.sessions.length === 0 && <p>No finished workouts on this page.</p>}
          <ul className="grid gap-2">
            {data.sessions.slice(0, PAGE_SIZE).map((session) => (
              <li key={session.id}>
                <Link href={workoutPath(session.id)} className="block rounded-lg">
                  <Card className="flex flex-col gap-1">
                    <span className="font-semibold">{session.routineNameSnapshot}</span>
                    <span className="text-sm text-muted">
                      {formatLocalDate(localDateIn(data.profile.timezone, Date.parse(session.startedAt)))}
                      {' · '}{sessionDetails(session, data.profile.displayUnit)}
                      {sessionStatusLabel(session) && ` · ${sessionStatusLabel(session)}`}
                    </span>
                  </Card>
                </Link>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2">
            {page > 0 && <Button variant="secondary" onClick={() => setPage(page - 1)}>Newer workouts</Button>}
            {data.sessions.length > PAGE_SIZE && (
              <Button variant="secondary" onClick={() => setPage(page + 1)}>Older workouts</Button>
            )}
          </div>
        </>
      )}
    </>
  );
}
