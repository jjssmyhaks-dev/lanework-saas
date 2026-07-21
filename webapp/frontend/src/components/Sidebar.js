'use client';
import { useAuth } from '@/components/AuthProvider';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import Image from 'next/image';

const NAV = [
  { id: 'dashboard', label: 'Dashboard', href: '/dashboard', icon: '⊡' },
  { id: 'shipments', label: 'Shipments', href: '/shipments', icon: '◆' },
  { id: 'inventory', label: 'Inventory', href: '/inventory', icon: '⊞' },
  { id: 'routes', label: 'Routes', href: '/routes', icon: '⇗' },
  { id: 'fleet', label: 'Fleet', href: '/fleet', icon: '△' },
  { id: 'customers', label: 'Customers', href: '/customers', icon: '●' },
  { id: 'orders', label: 'Orders', href: '/orders', icon: '◈' },
  { id: 'chat', label: 'AI Copilot', href: '/chat', icon: '💬' },
  { id: 'integrations', label: 'Integrations', href: '/integrations', icon: '⚡' },
  { id: 'import', label: 'Import/Export', href: '/import', icon: '📂' },
  { id: 'settings', label: 'Settings', href: '/settings', icon: '⚙' },
];

export default function Sidebar() {
  const { user, logout } = useAuth();
  const pathname = usePathname();

  return (
    <aside className="w-64 border-r border-hairline bg-surface/50 flex flex-col shrink-0">
      <div className="p-5 border-b border-hairline flex items-center gap-2.5">
        <Image src="/lanework-mark.png" alt="" width={28} height={28} className="h-7 w-7" />
        <span className="font-semibold text-foreground">Lanework</span>
      </div>
      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {NAV.map(item => (
          <Link key={item.id} href={item.href}
            className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition ${pathname.startsWith(item.href) ? 'bg-lime/10 text-lime font-medium' : 'text-muted-foreground hover:text-foreground hover:bg-surface'}`}>
            <span className="text-xs w-5">{item.icon}</span> {item.label}
          </Link>
        ))}
      </nav>
      <div className="p-4 border-t border-hairline">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-lime/20 flex items-center justify-center text-lime text-sm font-semibold">
            {user?.name?.[0]?.toUpperCase() || 'L'}
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-sm font-medium truncate">{user?.name}</div>
            <div className="text-xs text-muted-foreground truncate">{user?.email}</div>
          </div>
          <button onClick={logout} className="text-muted-foreground hover:text-red-400 text-xs">⏏</button>
        </div>
      </div>
    </aside>
  );
}