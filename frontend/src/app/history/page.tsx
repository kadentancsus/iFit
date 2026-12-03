import type { Metadata } from 'next';

import { WorkoutHistory } from '@/features/workout/workout-history';
import { requireUser } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'History' };

export default async function HistoryPage() {
  await requireUser('/history');
  return <WorkoutHistory />;
}
