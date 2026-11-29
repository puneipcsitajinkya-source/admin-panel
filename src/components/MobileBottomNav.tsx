'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

export default function MobileBottomNav() {
  const pathname = usePathname();

  const toggleSidebar = () => {
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('sidebar-active');
    }
  };

  const navItems = [
    { href: '/', label: 'Home', icon: '📊' },
    { href: '/orders', label: 'Orders', icon: '📦' },
    { href: '/products', label: 'Products', icon: '🛒' },
    { href: '/categories', label: 'Categories', icon: '🏷️' },
  ];

  return (
    <nav className="mobile-bottom-nav">
      {navItems.map((item) => {
        const isActive =
          item.href === '/'
            ? pathname === '/'
            : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`mobile-bottom-tab ${isActive ? 'active' : ''}`}
          >
            <span className="mobile-tab-icon">{item.icon}</span>
            <span className="mobile-tab-label">{item.label}</span>
          </Link>
        );
      })}
      <button
        type="button"
        className="mobile-bottom-tab"
        onClick={toggleSidebar}
        aria-label="Open full menu"
      >
        <span className="mobile-tab-icon">☰</span>
        <span className="mobile-tab-label">More</span>
      </button>
    </nav>
  );
}
