import type { Metadata } from 'next';

import { ActiveWorkout } from '@/features/workout/active-workout';
import { requireUser } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Workout' };

export default async function WorkoutPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireUser(`/workout/${encodeURIComponent(id)}`);
  return <ActiveWorkout key={id} sessionId={id} />;
}
