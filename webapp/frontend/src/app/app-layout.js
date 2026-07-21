'use client';
import { useAuth } from '@/components/AuthProvider';
import Sidebar from '@/components/Sidebar';
import { useRouter, usePathname } from 'next/navigation';
import { useEffect } from 'react';

export default function AppLayout({ children }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!loading && !user && !pathname.startsWith('/login') && !pathname.startsWith('/register')) {
      router.push('/login');
    }
  }, [user, loading, router, pathname]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-background">
        <div className="text-muted-foreground flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-lime animate-pulse"></span>
          Loading...
        </div>
      </div>
    );
  }

  if (!user && !pathname.startsWith('/login') && !pathname.startsWith('/register')) {
    return null;
  }

  if (pathname.startsWith('/login') || pathname.startsWith('/register')) {
    return children;
  }

  return (
    <div className="flex min-h-screen bg-background">
      <Sidebar />
      <main className="flex-1 overflow-auto p-6">
        {children}
      </main>
    </div>
  );
}