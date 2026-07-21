'use client';
import AppLayout from '@/app/app-layout';
import { api } from '@/lib/api';
import { useState, useEffect } from 'react';
import { statusBadge } from '@/lib/api';
import Link from 'next/link';

const STATS_CONFIG = [
  ['Active Shipments', 'shipments', 'in_transit', 'text-blue-400'],
  ['Delayed', 'shipments', 'delayed', 'text-red-400'],
  ['Low Stock', null, 'lowStock', 'text-yellow-400'],
  ['Active Routes', 'routes', 'in_progress', 'text-lime'],
  ['Drivers', null, 'active', ''],
  ['Vehicles', null, 'active', ''],
];

export default function DashboardPage() {
  const [stats, setStats] = useState(null);
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api('/dashboard/stats'),
      api('/dashboard/recent-activity'),
    ]).then(([s, a]) => { setStats(s.stats); setActivities(a.activities); }).catch(() => {}).finally(() => setLoading(false));
  }, []);

  if (loading) return <AppLayout><div className="text-center py-20 text-muted-foreground">Loading...</div></AppLayout>;

  const s = stats || {};
  const cards = [
    { label: 'Active Shipments', value: s.shipments?.byStatus?.in_transit || 0 },
    { label: 'Delayed', value: s.shipments?.byStatus?.delayed || 0 },
    { label: 'Low Stock Items', value: s.inventory?.lowStock || 0 },
    { label: 'Active Routes', value: s.routes?.byStatus?.pending || 0 },
    { label: 'Drivers', value: s.drivers?.active || 0 },
    { label: 'Vehicles', value: s.vehicles?.active || 0 },
  ];

  return (
    <AppLayout>
      <h1 className="text-2xl font-display">Dashboard</h1>
      <p className="text-sm text-muted-foreground mt-1 mb-6">Real-time overview of your logistics operation</p>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-6">
        {cards.map((c, i) => (
          <div key={i} className="bg-surface border border-hairline rounded-2xl p-5">
            <div className="text-xs text-muted-foreground uppercase tracking-wider">{c.label}</div>
            <div className="mt-2 font-display text-3xl">{c.value}</div>
          </div>
        ))}
      </div>

      <div className="bg-surface border border-hairline rounded-2xl p-6">
        <h2 className="font-display text-lg mb-4">Recent Agent Activity</h2>
        {activities.length === 0 ? (
          <p className="text-sm text-muted-foreground">No recent activity. Create a shipment or add inventory to get started.</p>
        ) : (
          <div className="space-y-3">
            {activities.slice(0, 10).map(a => (
              <div key={a.id} className="flex items-start gap-3 p-2 rounded-lg hover:bg-surface2 transition">
                <span className={`mt-0.5 w-2 h-2 rounded-full shrink-0 ${a.status === 'auto_executed' ? 'bg-lime' : a.status === 'failed' ? 'bg-red-400' : 'bg-yellow-400'}`} />
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium capitalize">{a.action_type?.replace(/_/g, ' ')}</div>
                  <div className="text-xs text-muted-foreground mt-0.5">{(a.reasoning_trace || '').substring(0, 120)}</div>
                </div>
                <div className="text-xs text-muted-foreground whitespace-nowrap">{timeAgo(a.created_at)}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}

function timeAgo(d) {
  if (!d) return '';
  const s = Math.floor((Date.now() - new Date(d).getTime()) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return Math.floor(s / 60) + 'm ago';
  if (s < 86400) return Math.floor(s / 3600) + 'h ago';
  return Math.floor(s / 86400) + 'd ago';
}