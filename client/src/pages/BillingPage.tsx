import React, { useEffect, useState } from 'react';
import { Check, Activity } from 'lucide-react';
import { useAuthStore } from '../store/useAuthStore';
import { api } from '../lib/api';

export const BillingPage: React.FC = () => {
  const { user } = useAuthStore();
  const currentTier = user?.subscriptionTier || 'starter';
  const [settings, setSettings] = useState<any>(null);
  const [metrics, setMetrics] = useState<any>(null);

  useEffect(() => {
    const loadUsage = async () => {
      try {
        const [settingsRes, metricsRes] = await Promise.allSettled([
          api.get('/settings'),
          api.get('/analytics/metrics'),
        ]);
        if (settingsRes.status === 'fulfilled') setSettings(settingsRes.value.data.settings);
        if (metricsRes.status === 'fulfilled') setMetrics(metricsRes.value.data.metrics);
      } catch {
        // Ignore usage load failures if unavailable
      }
    };
    loadUsage();
  }, []);

  const plans = [
    {
      id: 'starter',
      name: 'Starter Candidate',
      price: '$29',
      period: '/ month',
      description: 'Ideal for active job seekers looking for targeted opportunities.',
      features: [
        'Verified public ATS board discovery (Greenhouse, Lever, Ashby, Workable)',
        'AI Resume factual parsing & PDF/DOCX export',
        'Up to 25 autonomous submissions / day',
        '10 recruiter outreach emails / day',
        'Gmail OAuth & SMTP reply monitoring',
      ],
      highlighted: false,
    },
    {
      id: 'pro',
      name: 'Pro Autonomous Hunter',
      price: '$79',
      period: '/ month',
      description: 'Autonomous workflow acceleration with custom rules and interview detection.',
      features: [
        'Everything in Starter',
        'Unlimited tailored resume versions',
        'Up to 75 autonomous submissions / day',
        '25 recruiter outreach emails / day',
        'WhatsApp Business Cloud notifications',
        'Priority BullMQ worker queues',
      ],
      highlighted: true,
    },
    {
      id: 'enterprise',
      name: 'Executive & Organization',
      price: '$199',
      period: '/ month',
      description: 'Multi-tenant organization workspaces with strict RBAC and audit telemetry.',
      features: [
        'Everything in Pro',
        'Multi-seat workspace organization support',
        'Up to 200 autonomous submissions / day',
        'Admin audit log & connector telemetry',
        'Dedicated worker concurrency isolation',
      ],
      highlighted: false,
    },
  ];

  const maxDailyApps = settings?.dailyApplicationLimit ?? 25;
  const submittedToday = metrics?.applicationsSubmitted ?? 0;

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-6xl mx-auto">
      <div className="border-b border-slate-800/80 pb-5">
        <h2 className="text-2xl font-bold text-adaptive text-white tracking-tight flex flex-wrap items-center gap-2.5">
          <span>Subscription & Usage Quotas</span>
          <span className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-indigo-500/10 text-indigo-400 border border-indigo-500/30 uppercase">
            Active: {currentTier}
          </span>
        </h2>
        <p className="text-xs text-slate-400 mt-1">
          Live account throughput and tier limits enforced by the autonomous application engine.
        </p>
      </div>

      {/* Real Quota Telemetry */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 rounded-2xl surface-panel bg-[#0f131d] border border-slate-800/80 space-y-1">
          <span className="text-xs text-slate-400 flex items-center gap-1.5">
            <Activity className="w-3.5 h-3.5 text-indigo-400" />
            Daily Application Cap
          </span>
          <p className="text-2xl font-bold text-adaptive text-white">{maxDailyApps} / day</p>
          <p className="text-[11px] text-slate-500">Total verified submissions: {submittedToday}</p>
        </div>
        <div className="p-5 rounded-2xl surface-panel bg-[#0f131d] border border-slate-800/80 space-y-1">
          <span className="text-xs text-slate-400">Daily Outreach Cap</span>
          <p className="text-2xl font-bold text-adaptive text-white">{settings?.dailyEmailOutreachLimit ?? 15} / day</p>
          <p className="text-[11px] text-slate-500">Autopilot: {settings?.enabled ? 'Active' : 'Paused'}</p>
        </div>
        <div className="p-5 rounded-2xl surface-panel bg-[#0f131d] border border-slate-800/80 space-y-1">
          <span className="text-xs text-slate-400">Minimum Match Threshold</span>
          <p className="text-2xl font-bold text-adaptive text-white">{settings?.autoApplyThreshold ?? 75}%</p>
          <p className="text-[11px] text-slate-500">
            Active hours: {settings?.workingHours?.enabled ? `${settings.workingHours.startHour}:00-${settings.workingHours.endHour}:00 UTC` : '24/7'}
          </p>
        </div>
      </div>

      {/* Plans Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {plans.map((plan) => {
          const isCurrent = currentTier.toLowerCase() === plan.id;
          return (
            <div
              key={plan.id}
              className={`p-6 rounded-2xl surface-panel border flex flex-col justify-between space-y-6 transition-all ${
                plan.highlighted
                  ? 'border-indigo-500/60 bg-indigo-950/20 shadow-lg shadow-indigo-500/5'
                  : 'border-slate-800/80 bg-[#0f131d]'
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-base text-adaptive text-white">{plan.name}</h3>
                  {plan.highlighted && (
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 uppercase">
                      Recommended
                    </span>
                  )}
                </div>

                <div className="mt-4 flex items-baseline gap-1">
                  <span className="text-3xl font-bold text-adaptive text-white">{plan.price}</span>
                  <span className="text-xs text-slate-400">{plan.period}</span>
                </div>

                <p className="text-xs text-slate-400 mt-2">{plan.description}</p>

                <div className="mt-4 pt-4 border-t border-slate-800/80 space-y-2.5">
                  <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
                    Included Capabilities
                  </span>
                  {plan.features.map((feat, i) => (
                    <div key={i} className="flex items-start gap-2 text-xs text-slate-300">
                      <Check className="w-3.5 h-3.5 text-indigo-400 shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <div
                  className={`w-full py-2.5 px-4 rounded-xl font-semibold text-xs text-center border ${
                    isCurrent
                      ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
                      : 'border-slate-700/80 text-slate-400 surface-subpanel bg-slate-900/50'
                  }`}
                >
                  {isCurrent ? 'Current Active Plan' : 'Managed via Organization Billing Admin'}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
