
import { useEffect, useState } from 'react';

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';

import { Layout } from '../components/Layout.jsx';
import { apiFetch } from '../lib/api';

const STATUS_COLORS = ['#f59e0b', '#38bdf8', '#10b981'];
const PRIORITY_COLORS = ['#f43f5e', '#f97316', '#38bdf8', '#64748b'];

export function AnalyticsPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch('/dashboard/analytics')
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  if (loading || !data) {
    return (
      <Layout
        title="Operational Analytics"
        subtitle="Mission performance & resource utilization"
      >
        <div className="h-72 rounded-xl border border-slate-800 bg-[#0f1623] animate-pulse" />
      </Layout>
    );
  }

  return (
    <Layout
      title="Operational Analytics"
      subtitle="Live database metrics on completion rate, hero workload, and ability demand"
    >
      {/* Top KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">

        <div className="rounded-xl border border-slate-800 bg-[#0f1623] p-4">
          <div className="text-xs text-slate-400">
            Mission Completion Rate
          </div>
          <div className="mt-1.5 text-2xl font-bold text-emerald-400">
            {data.summary.completionRate}%
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0f1623] p-4">
          <div className="text-xs text-slate-400">
            Avg. Mission Duration
          </div>
          <div className="mt-1.5 text-2xl font-bold text-sky-400">
            {data.summary.avgDurationHours}h
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0f1623] p-4">
          <div className="text-xs text-slate-400">
            Completed Operations
          </div>
          <div className="mt-1.5 text-2xl font-bold text-white">
            {data.summary.completedMissions} / {data.summary.totalMissions}
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0f1623] p-4">
          <div className="text-xs text-slate-400">
            Active Roster Size
          </div>
          <div className="mt-1.5 text-2xl font-bold text-white">
            {data.summary.totalHeroes} Heroes
          </div>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* Mission Status Distribution */}
        <div className="rounded-xl border border-slate-800 bg-[#0f1623] p-5">
          <h2 className="text-sm font-semibold text-white mb-4">
            Mission Status Distribution
          </h2>

          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data.statusDistribution}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={55}
                  outerRadius={85}
                  paddingAngle={4}
                >
                  {data.statusDistribution.map((_, idx) => (
                    <Cell
                      key={idx}
                      fill={STATUS_COLORS[idx % STATUS_COLORS.length]}
                    />
                  ))}
                </Pie>

                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f1623',
                    borderColor: '#1e293b',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />

                <Legend wrapperStyle={{ fontSize: '12px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Missions by Priority */}
        <div className="rounded-xl border border-slate-800 bg-[#0f1623] p-5">
          <h2 className="text-sm font-semibold text-white mb-4">
            Missions by Priority
          </h2>

          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.priorityDistribution}>
                <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} />
                <YAxis stroke="#94a3b8" fontSize={11} allowDecimals={false} />

                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f1623',
                    borderColor: '#1e293b',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />

                <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                  {data.priorityDistribution.map((_, idx) => (
                    <Cell
                      key={idx}
                      fill={PRIORITY_COLORS[idx % PRIORITY_COLORS.length]}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Hero Workload */}
        <div className="rounded-xl border border-slate-800 bg-[#0f1623] p-5">
          <h2 className="text-sm font-semibold text-white mb-4">
            Hero Workload (Active vs Completed)
          </h2>

          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.heroPerformance}>
                <XAxis
                  dataKey="name"
                  stroke="#94a3b8"
                  fontSize={10}
                  interval={0}
                  angle={-20}
                  textAnchor="end"
                  height={55}
                />

                <YAxis stroke="#94a3b8" fontSize={11} allowDecimals={false} />

                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f1623',
                    borderColor: '#1e293b',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />

                <Legend wrapperStyle={{ fontSize: '12px' }} />

                <Bar
                  dataKey="active"
                  name="Active/Pending"
                  fill="#38bdf8"
                  radius={[4, 4, 0, 0]}
                />

                <Bar
                  dataKey="completed"
                  name="Completed"
                  fill="#10b981"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Ability Demand */}
        <div className="rounded-xl border border-slate-800 bg-[#0f1623] p-5">
          <h2 className="text-sm font-semibold text-white mb-4">
            Ability Demand vs Hero Supply
          </h2>

          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.abilityDemand}>
                <XAxis
                  dataKey="name"
                  stroke="#94a3b8"
                  fontSize={10}
                  interval={0}
                  angle={-20}
                  textAnchor="end"
                  height={55}
                />

                <YAxis stroke="#94a3b8" fontSize={11} allowDecimals={false} />

                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f1623',
                    borderColor: '#1e293b',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />

                <Legend wrapperStyle={{ fontSize: '12px' }} />

                <Bar
                  dataKey="missions"
                  name="Missions Requiring"
                  fill="#f59e0b"
                  radius={[4, 4, 0, 0]}
                />

                <Bar
                  dataKey="heroes"
                  name="Heroes Possessing"
                  fill="#6366f1"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

      </div>
    </Layout>
  );
}
