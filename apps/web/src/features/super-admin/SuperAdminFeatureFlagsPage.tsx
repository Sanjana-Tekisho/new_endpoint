import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '../../lib/query-keys/index.js';
import { listOrganizations, type OrgDto } from '../../lib/api/organizations.js';
import { listOrgFeatureFlags, upsertOrgFeatureFlag, type FeatureFlagDto } from '../../lib/api/feature-flags.js';

interface FlagMeta {
  key: string;
  label: string;
  description: string;
}

const FLAG_META: FlagMeta[] = [
  { key: 'booking:in_person',    label: 'In-Person Appointments',     description: 'Allow patients to book in-person clinic visits.' },
  { key: 'booking:online',       label: 'Online / Telehealth',         description: 'Enable video and phone consultations.' },
  { key: 'ai_suggestions',       label: 'AI Scheduling Suggestions',   description: 'Surface AI-powered slot recommendations.' },
  { key: 'recurring_bookings',   label: 'Recurring Appointments',      description: 'Allow patients to set up recurring appointment series.' },
  { key: 'public_booking_page',  label: 'Public Booking Page',         description: "Show the org's public booking page to unauthenticated users." },
  { key: 'webhook_events',       label: 'Webhook Events',              description: 'Send real-time webhook notifications for booking events.' },
  { key: 'calendar_sync',        label: 'Calendar Sync',               description: 'Sync appointments with Google Calendar / Outlook.' },
];

function ToggleSwitch({
  enabled,
  onChange,
  loading,
}: {
  enabled: boolean;
  onChange: (v: boolean) => void;
  loading: boolean;
}): React.ReactElement {
  return (
    <button
      type="button"
      onClick={() => onChange(!enabled)}
      disabled={loading}
      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 ${
        enabled ? 'bg-blue-600' : 'bg-slate-200'
      }`}
    >
      <span
        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
          enabled ? 'translate-x-6' : 'translate-x-1'
        }`}
      />
    </button>
  );
}

export default function SuperAdminFeatureFlagsPage(): React.ReactElement {
  const qc = useQueryClient();
  const [selectedOrgId, setSelectedOrgId] = useState<string>('');

  const { data: orgs = [], isLoading: orgsLoading } = useQuery({
    queryKey: queryKeys.organizations.all,
    queryFn: listOrganizations,
  });

  const { data: flags = [], isLoading: flagsLoading } = useQuery({
    queryKey: queryKeys.organizations.featureFlags(selectedOrgId),
    queryFn: () => listOrgFeatureFlags(selectedOrgId),
    enabled: !!selectedOrgId,
  });

  const toggleMutation = useMutation({
    mutationFn: ({ key, enabled }: { key: string; enabled: boolean }) =>
      upsertOrgFeatureFlag(selectedOrgId, key, { enabled }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.organizations.featureFlags(selectedOrgId) });
    },
  });

  function getFlagEnabled(key: string): boolean {
    return flags.find((f: FeatureFlagDto) => f.key === key)?.enabled ?? false;
  }

  const selectedOrg = orgs.find((o: OrgDto) => o.id === selectedOrgId);

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-slate-800">Feature Flags</h1>
        <p className="text-slate-500 mt-1">Manage feature flags per organization.</p>
      </div>

      {/* Org selector */}
      <div className="mb-8">
        <label className="block text-sm font-medium text-slate-700 mb-2">
          Select Organization
        </label>
        {orgsLoading ? (
          <div className="text-sm text-slate-400">Loading organizations…</div>
        ) : (
          <select
            value={selectedOrgId}
            onChange={(e) => setSelectedOrgId(e.target.value)}
            className="w-80 border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
          >
            <option value="">— Select an organization —</option>
            {orgs
              .filter((o: OrgDto) => o.slug !== '__platform__')
              .map((o: OrgDto) => (
                <option key={o.id} value={o.id}>
                  {o.name} ({o.slug})
                </option>
              ))}
          </select>
        )}
      </div>

      {/* Flags grid */}
      {!selectedOrgId ? (
        <div className="py-16 text-center text-slate-400 bg-white rounded-xl border border-slate-200">
          <p className="text-sm">Select an organization above to manage its feature flags.</p>
        </div>
      ) : flagsLoading ? (
        <div className="py-12 text-center text-slate-400">Loading feature flags…</div>
      ) : (
        <>
          <p className="text-sm text-slate-500 mb-4">
            Managing flags for <span className="font-semibold text-slate-700">{selectedOrg?.name}</span>
          </p>
          <div className="grid grid-cols-2 gap-4 xl:grid-cols-3">
            {FLAG_META.map((meta) => {
              const enabled = getFlagEnabled(meta.key);
              return (
                <div
                  key={meta.key}
                  className={`bg-white rounded-xl border-2 p-5 transition-all ${
                    enabled ? 'border-blue-200 shadow-sm' : 'border-slate-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <h3 className="text-sm font-semibold text-slate-800">{meta.label}</h3>
                      <p className="mt-1 text-xs text-slate-500 leading-relaxed">{meta.description}</p>
                      <p className="mt-2 text-xs text-slate-400 font-mono">{meta.key}</p>
                    </div>
                    <ToggleSwitch
                      enabled={enabled}
                      loading={toggleMutation.isPending}
                      onChange={(v) => toggleMutation.mutate({ key: meta.key, enabled: v })}
                    />
                  </div>
                  <div className={`mt-3 text-xs font-medium ${enabled ? 'text-blue-600' : 'text-slate-400'}`}>
                    {enabled ? 'Enabled' : 'Disabled'}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
