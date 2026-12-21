'use client';
import { useAuth } from '@/lib/auth';
import { PlanPick } from '@/components/Plans';
import { PLAN_LABEL, daysLeft } from '@/lib/access';

/** Opened from a locked section: shows the current plan and lets the user ask for an upgrade. */
export default function Subscribe() {
  const { profile, refreshProfile } = useAuth();
  return (
    <div className="space-y-4">
      <div className="card"><b>Current plan:</b> {PLAN_LABEL[profile!.plan]}{profile!.plan_until ? ` · until ${profile!.plan_until} (${daysLeft(profile!)} days)` : ''}
        {profile!.requested_plan && <p className="mt-2 text-amber-800">Requested: {PLAN_LABEL[profile!.requested_plan as keyof typeof PLAN_LABEL]}. Pay the admin, then tap below.</p>}
        <button className="btn mt-3" onClick={refreshProfile}>Check again</button></div>
      <PlanPick existing />
    </div>);
}
