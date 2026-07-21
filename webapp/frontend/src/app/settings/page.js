'use client';
import AppLayout from '@/app/app-layout';
import { useAuth } from '@/components/AuthProvider';
import { api } from '@/lib/api';
import { useState } from 'react';

export default function SettingsPage() {
  const { user } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [saved, setSaved] = useState(false);

  const handleSave = async (e) => {
    e.preventDefault();
    await api('/auth/profile', { method: 'PUT', body: JSON.stringify({ name }) });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <AppLayout>
      <h1 className="text-2xl font-display">Settings</h1>
      <p className="text-sm text-muted-foreground mt-1 mb-6">Manage your profile</p>
      <div className="bg-surface border border-hairline rounded-2xl p-6 max-w-lg space-y-4">
        <h2 className="font-display text-lg">Profile</h2>
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="text-xs text-muted-foreground">Name</label>
            <input value={name} onChange={e => setName(e.target.value)}
              className="w-full mt-1 px-3 py-2 rounded-lg bg-background border border-hairline text-foreground text-sm outline-none focus:border-lime/50" />
          </div>
          <div>
            <label className="text-xs text-muted-foreground">Email</label>
            <input value={user?.email || ''} disabled
              className="w-full mt-1 px-3 py-2 rounded-lg bg-background border border-hairline text-foreground text-sm opacity-50" />
          </div>
          <button className="px-4 py-2 rounded-lg bg-lime text-background text-sm font-semibold hover:brightness-110">
            {saved ? '✓ Saved' : 'Save'}
          </button>
        </form>
      </div>
    </AppLayout>
  );
}