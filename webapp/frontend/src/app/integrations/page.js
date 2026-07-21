'use client';
import AppLayout from '@/app/app-layout';
import { api } from '@/lib/api';

const PRESETS = [
  { type:'whatsapp', name:'WhatsApp Business API', desc:'Send notifications, driver check-ins, and order updates via WhatsApp', icon:'💬' },
  { type:'google-sheets', name:'Google Sheets Sync', desc:'Live-sync data with Google Sheets for real-time tracking', icon:'📊' },
  { type:'webhook', name:'Webhook Connector', desc:'Configurable inbound/outbound webhooks for TMS/WMS/ERP', icon:'🔗' },
];

export default function IntegrationsPage() {
  const connect = async (type, name) => {
    try { await api('/integrations', { method:'POST', body:JSON.stringify({ integrationType:type, name, config:{} }) }); alert('Connected!'); } catch(e) { alert(e.message); }
  };

  return (
    <AppLayout>
      <h1 className="text-2xl font-display">Integrations</h1>
      <p className="text-sm text-muted-foreground mt-1 mb-6">Connect Lanework to your existing tools</p>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {PRESETS.map(p => (
          <div key={p.type} className="bg-surface border border-hairline rounded-2xl p-6 space-y-3 hover:border-lime/40 transition cursor-pointer" onClick={()=>connect(p.type,p.name)}>
            <div className="text-2xl">{p.icon}</div>
            <h3 className="font-display text-lg">{p.name}</h3>
            <p className="text-sm text-muted-foreground">{p.desc}</p>
            <span className="px-3 py-1.5 rounded-lg bg-lime/10 text-lime text-sm inline-block">Connect</span>
          </div>
        ))}
      </div>
    </AppLayout>
  );
}