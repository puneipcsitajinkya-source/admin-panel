'use client';
import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Sidebar from '@/components/Sidebar';
import MobileBottomNav from '@/components/MobileBottomNav';

export default function RootLayoutClient({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);

  useEffect(() => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('auth_token') : null;
    const isLoginPath = pathname === '/login';

    if (!token) {
      setAuthenticated(false);
      if (!isLoginPath) {
        router.push('/login');
      }
    } else {
      setAuthenticated(true);
      if (isLoginPath) {
        router.push('/');
      }
    }
  }, [pathname, router]);

  const isLoginPath = pathname === '/login';

  // If loading or checking authentication (except for /login itself to allow instant load)
  if (authenticated === null && !isLoginPath) {
    return (
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '100vh',
        background: '#0a0e1a',
        color: '#f0f4ff'
      }}>
        <div className="loading-spinner"><div className="spinner" /></div>
      </div>
    );
  }

  if (isLoginPath) {
    return <>{children}</>;
  }

  return (
    <div className="admin-layout">
      <Sidebar />
      <div className="main-content">{children}</div>
      <MobileBottomNav />
    </div>
  );
}
