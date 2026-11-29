'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

export default function Sidebar() {
  const pathname = usePathname();
  const [user, setUser] = useState<any>(null);

  const closeSidebar = () => {
    if (typeof document !== 'undefined') {
      document.documentElement.classList.remove('sidebar-active');
    }
  };

  // Automatically close mobile sidebar on navigation
  useEffect(() => {
    closeSidebar();
  }, [pathname]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('auth_user');
      if (stored) {
        try {
          setUser(JSON.parse(stored));
        } catch (e) {
          console.error(e);
        }
      }
    }
  }, []);

  const handleLogout = () => {
    if (confirm('Are you sure you want to logout?')) {
      localStorage.removeItem('auth_token');
      localStorage.removeItem('auth_user');
      window.location.href = '/login';
    }
  };

  const navItems = [];
  if (user) {
    if (user.role === 'superadmin') {
      navItems.push(
        { href: '/', label: 'Dashboard', icon: '📊' },
        { href: '/stores', label: 'Stores', icon: '🏪' },
        { href: '/users', label: 'Users', icon: '👥' },
        { href: '/products', label: 'Products', icon: '🛒' },
        { href: '/categories', label: 'Categories', icon: '🏷️' },
        { href: '/subcategories', label: 'Subcategories', icon: '📑' },
        { href: '/orders', label: 'Orders', icon: '📦' },
        { href: '/reports', label: 'Category Sales Report', icon: '📈' },
        { href: '/feedback', label: 'Feedback & Reports', icon: '💬' },
        { href: '/settings', label: 'Settings', icon: '⚙️' },
        { href: '/backup', label: 'Database Backup', icon: '💾' },
      );
    } else {
      // store_admin
      navItems.push(
        { href: '/', label: 'Dashboard', icon: '📊' },
        { href: '/my-store', label: 'My Store', icon: '🏪' },
        { href: '/products', label: 'Products', icon: '🛒' },
        { href: '/categories', label: 'Categories', icon: '🏷️' },
        { href: '/subcategories', label: 'Subcategories', icon: '📑' },
        { href: '/orders', label: 'Orders', icon: '📦' },
        { href: '/reports', label: 'Category Sales Report', icon: '📈' },
        { href: '/settings', label: 'Store Settings', icon: '⚙️' },
      );
    }
  }

  return (
    <>
      {/* Floating Hamburger button on mobile */}
      <button
        className="mobile-nav-toggle"
        onClick={() => document.documentElement.classList.toggle('sidebar-active')}
        aria-label="Toggle Navigation"
      >
        <i className="fa-solid fa-bars" />
      </button>

      {/* Backdrop overlay on mobile */}
      <div
        className="sidebar-backdrop"
        onClick={closeSidebar}
      />

      <aside className="sidebar">
        {/* Mobile close button top-right in sidebar */}
        <button
          className="sidebar-close"
          onClick={closeSidebar}
          aria-label="Close Sidebar"
        >
          <i className="fa-solid fa-xmark" />
        </button>

        <div className="sidebar-logo">
          <div className="sidebar-logo-icon">🛍️</div>
          <div className="sidebar-logo-text">
            First<span>Mart</span>
          </div>
        </div>

        <nav className="sidebar-nav" style={{ flex: 1, overflowY: 'auto' }}>
          <div className="sidebar-nav-label">Navigation</div>
          {navItems.map((item) => {
            const isActive =
              item.href === '/'
                ? pathname === '/'
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`nav-item ${isActive ? 'active' : ''}`}
                onClick={closeSidebar}
              >
                <span style={{ fontSize: 16 }}>{item.icon}</span>
                {item.label}
              </Link>
            );
          })}
        </nav>

        {user && (
          <div style={{
            padding: '16px 20px',
            borderTop: '1px solid var(--border)',
            background: 'rgba(0, 0, 0, 0.2)',
            fontSize: 13
          }}>
            <div style={{ fontWeight: 600, color: '#ffffff', marginBottom: 2 }}>{user.name}</div>
            <div style={{ color: 'var(--text-secondary)', fontSize: 11, marginBottom: 12 }}>
              {user.role === 'superadmin' ? '🔑 Super Admin' : `🏪 Store Manager (${user.store?.name || 'Assigned Store'})`}
            </div>
            <button
              onClick={handleLogout}
              style={{
                width: '100%',
                padding: '8px 12px',
                borderRadius: 8,
                border: '1px solid var(--danger)',
                background: 'rgba(239, 68, 68, 0.1)',
                color: '#fca5a5',
                fontSize: 12,
                fontWeight: 600,
                textAlign: 'center',
                transition: 'background 0.2s'
              }}
              onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(239, 68, 68, 0.25)'}
              onMouseLeave={(e) => e.currentTarget.style.background = 'rgba(239, 68, 68, 0.1)'}
            >
              🚪 Logout
            </button>
          </div>
        )}

        <div className="sidebar-footer" style={{ padding: '12px 20px' }}>
          FirstMart Admin v1.0
        </div>
      </aside>
    </>
  );
}
