import React, { useEffect, useState } from 'react';
import { ShieldAlert, Server, Activity, Users, FileText } from 'lucide-react';
import { api } from '../lib/api';

export const AdminPage: React.FC = () => {
  const [data, setData] = useState<any>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<'overview' | 'users' | 'audit'>('overview');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchAdminData = async () => {
      try {
        const [overviewRes, usersRes, logsRes] = await Promise.allSettled([
          api.get('/admin/overview'),
          api.get('/admin/users'),
          api.get('/admin/audit-logs'),
        ]);
        if (overviewRes.status === 'fulfilled') {
          setData(overviewRes.value.data);
        } else {
          setError('Admin privileges are required to view system telemetry.');
        }
        if (usersRes.status === 'fulfilled') setUsers(usersRes.value.data.users || []);
        if (logsRes.status === 'fulfilled') setAuditLogs(logsRes.value.data.logs || []);
      } catch (err: any) {
        setError(err.response?.data?.message || 'Unable to load administrative telemetry.');
      } finally {
        setLoading(false);
      }
    };
    fetchAdminData();
  }, []);

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800/80 pb-5">
        <div>
          <h2 className="text-2xl font-bold text-adaptive text-white tracking-tight flex items-center gap-2.5">
            <span>System Administration & Queue Health</span>
            <span className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-rose-500/10 text-rose-400 border border-rose-500/25 flex items-center gap-1">
              <ShieldAlert className="w-3 h-3" />
              <span>Admin Only</span>
            </span>
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Live queue backend telemetry, connector discovery totals, tenant user roster, and security audit trail.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {(['overview', 'users', 'audit'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold capitalize transition-colors border ${
                activeTab === tab
                  ? 'bg-indigo-600 text-white border-indigo-500'
                  : 'surface-subpanel bg-slate-900/60 border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              {tab === 'audit' ? 'Audit Logs' : tab}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="p-12 text-center text-slate-500 text-xs">Loading administrative telemetry...</div>
      ) : activeTab === 'overview' && data ? (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
            <div className="p-5 rounded-2xl surface-panel bg-[#0f131d] border border-slate-800/80">
              <span className="text-xs text-slate-400 font-medium">Registered Users</span>
              <p className="text-2xl font-bold text-adaptive text-white mt-1">{data.stats?.totalUsers ?? 0}</p>
            </div>
            <div className="p-5 rounded-2xl surface-panel bg-[#0f131d] border border-slate-800/80">
              <span className="text-xs text-slate-400 font-medium">Discovered Jobs</span>
              <p className="text-2xl font-bold text-adaptive text-white mt-1">{data.stats?.totalJobs ?? 0}</p>
            </div>
            <div className="p-5 rounded-2xl surface-panel bg-[#0f131d] border border-slate-800/80">
              <span className="text-xs text-slate-400 font-medium">Active Verified</span>
              <p className="text-2xl font-bold text-emerald-400 mt-1">{data.stats?.activeJobs ?? 0}</p>
            </div>
            <div className="p-5 rounded-2xl surface-panel bg-[#0f131d] border border-slate-800/80">
              <span className="text-xs text-slate-400 font-medium">Applications</span>
              <p className="text-2xl font-bold text-adaptive text-white mt-1">{data.stats?.totalApplications ?? 0}</p>
            </div>
            <div className="p-5 rounded-2xl surface-panel bg-[#0f131d] border border-slate-800/80">
              <span className="text-xs text-slate-400 font-medium">Audit Events</span>
              <p className="text-2xl font-bold text-adaptive text-white mt-1">{data.stats?.totalAuditLogs ?? 0}</p>
            </div>
          </div>

          <div className="p-6 rounded-2xl surface-panel bg-[#0f131d] border border-slate-800/80 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-adaptive text-white flex items-center gap-2">
                <Activity className="w-4 h-4 text-emerald-400" />
                <span>Background Queue Telemetry</span>
              </h3>
              <span className="text-[11px] font-mono px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                Backend: {data.queueBackend?.mode || 'mongodb'} ({data.queueBackend?.redisConnected ? 'Redis connected' : 'DB persistent mode'})
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
              {Object.entries(data.queueMetrics || {}).map(([queueName, metric]: any) => (
                <div key={queueName} className="p-3.5 rounded-xl surface-subpanel bg-slate-950/60 border border-slate-800/80 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-adaptive text-slate-200 truncate">{queueName}</span>
                    <span className={`w-2 h-2 rounded-full ${metric.failed > 0 ? 'bg-amber-400' : 'bg-emerald-400'}`} />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono">
                    <span>Wait: {metric.waiting ?? 0}</span>
                    <span>Act: {metric.active ?? 0}</span>
                    <span className="text-emerald-400">Done: {metric.completed ?? 0}</span>
                    {metric.failed > 0 && <span className="text-rose-400">Fail: {metric.failed}</span>}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="p-6 rounded-2xl surface-panel bg-[#0f131d] border border-slate-800/80 space-y-4">
            <h3 className="text-sm font-bold text-adaptive text-white flex items-center gap-2">
              <Server className="w-4 h-4 text-indigo-400" />
              <span>Discovery Connectors & Actual Database Totals</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {data.connectors?.map((conn: any) => (
                <div key={conn.source} className="p-4 rounded-xl surface-subpanel bg-slate-950/60 border border-slate-800/80 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-adaptive text-white truncate">{conn.displayName}</span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-300 border border-indigo-500/20">
                      {conn.lastSyncStatus}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 font-mono">Limit: {conn.rateLimitPerMinute} req/min</p>
                  <p className="text-[11px] text-slate-400">Jobs in DB: {conn.jobsFetchedTotal ?? 0}</p>
                </div>
              ))}
            </div>
          </div>
        </>
      ) : activeTab === 'users' ? (
        <div className="p-6 rounded-2xl surface-panel bg-[#0f131d] border border-slate-800/80 space-y-4 overflow-x-auto">
          <h3 className="text-sm font-bold text-adaptive text-white flex items-center gap-2">
            <Users className="w-4 h-4 text-indigo-400" />
            <span>Registered Accounts ({users.length})</span>
          </h3>
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2 pr-4">Name</th>
                <th className="py-2 pr-4">Email</th>
                <th className="py-2 pr-4">Role</th>
                <th className="py-2 pr-4">Tier</th>
                <th className="py-2">Created</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {users.map((u) => (
                <tr key={u._id} className="text-slate-300">
                  <td className="py-2.5 pr-4 font-semibold text-adaptive text-white">{u.fullName || u.name || 'User'}</td>
                  <td className="py-2.5 pr-4 font-mono">{u.email}</td>
                  <td className="py-2.5 pr-4 uppercase text-[10px]">{u.role}</td>
                  <td className="py-2.5 pr-4 uppercase text-[10px]">{u.subscriptionTier || 'starter'}</td>
                  <td className="py-2.5 text-slate-400">{new Date(u.createdAt).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="p-6 rounded-2xl surface-panel bg-[#0f131d] border border-slate-800/80 space-y-4">
          <h3 className="text-sm font-bold text-adaptive text-white flex items-center gap-2">
            <FileText className="w-4 h-4 text-indigo-400" />
            <span>Recent Security Audit Logs ({auditLogs.length})</span>
          </h3>
          <div className="space-y-2 max-h-[540px] overflow-y-auto">
            {auditLogs.length === 0 ? (
              <p className="text-xs text-slate-500">No audit events recorded yet.</p>
            ) : (
              auditLogs.map((log) => (
                <div key={log._id} className="p-3 rounded-xl surface-subpanel bg-slate-950/60 border border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <span className="font-semibold text-adaptive text-white">{log.action}</span>
                    <span className="text-slate-400 ml-2">({log.resourceType})</span>
                  </div>
                  <span className="text-[11px] font-mono text-slate-500">
                    {new Date(log.createdAt).toLocaleString()}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
