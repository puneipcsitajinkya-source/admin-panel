'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { getOrderStats, getProductStats, getOrders, getStores, exportDatabaseBackup } from '@/services/api';
import Toast from '@/components/Toast';

interface Stats {
  products: number;
  orders: number;
  pending: number;
  delivered: number;
  confirmed: number;
  outForDelivery: number;
  totalRevenue: number;
  deliveredRevenue: number;
}

interface Order {
  _id: string;
  mobile: string;
  customerName?: string;
  totalAmount: number;
  status: string;
  createdAt: string;
  items: { name: string; quantity: number }[];
}

interface Store {
  _id: string;
  name: string;
}

export default function DashboardPage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [recentOrders, setRecentOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<any>(null);
  const [stores, setStores] = useState<Store[]>([]);
  const [selectedStoreId, setSelectedStoreId] = useState('');
  const [backingUp, setBackingUp] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const handleQuickBackup = async () => {
    setBackingUp(true);
    try {
      const res = await exportDatabaseBackup();
      const backupData = res.data;
      const jsonString = JSON.stringify(backupData, null, 2);
      const blob = new Blob([jsonString], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const now = new Date();
      const dateStr = now.toISOString().slice(0, 10);
      const timeStr = `${String(now.getHours()).padStart(2, '0')}-${String(now.getMinutes()).padStart(2, '0')}`;
      const fileName = `FirstMart_DB_Backup_${dateStr}_${timeStr}.json`;
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      setToast({ message: `✅ Database backup saved: ${fileName}`, type: 'success' });
    } catch (err: any) {
      console.error(err);
      setToast({ message: '❌ Failed to download backup', type: 'error' });
    } finally {
      setBackingUp(false);
    }
  };

  // 1. Initial Load of Auth user
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('auth_user');
      if (stored) {
        try {
          const parsed = JSON.parse(stored);
          setUser(parsed);
          if (parsed.role === 'store_admin') {
            const storeId = parsed.store?._id || parsed.store;
            setSelectedStoreId(storeId || '');
          } else if (parsed.role === 'superadmin') {
            getStores().then((res) => {
              const storeList = res.data || [];
              setStores(storeList);
              const savedStore = localStorage.getItem('admin_selected_store');
              const defaultStore = (savedStore && storeList.some((s: any) => s._id === savedStore))
                ? savedStore
                : (storeList[0]?._id || '');
              setSelectedStoreId(defaultStore);
              if (defaultStore && typeof window !== 'undefined') {
                localStorage.setItem('admin_selected_store', defaultStore);
              }
            }).catch(console.error);
          }
        } catch (e) {
          console.error(e);
        }
      }
    }
  }, []);

  // 2. Fetch statistics and recent orders whenever selectedStoreId changes
  useEffect(() => {
    if (user === null) return; // Wait for user initialization

    setLoading(true);
    const params: any = selectedStoreId ? { store: selectedStoreId } : undefined;

    Promise.allSettled([
      getOrderStats(params),
      getProductStats(params),
      getOrders(params),
    ])
      .then(([orderRes, productRes, ordersRes]) => {
        const orderData = orderRes.status === 'fulfilled' ? orderRes.value.data : null;
        const productData = productRes.status === 'fulfilled' ? productRes.value.data : null;
        const ordersData = ordersRes.status === 'fulfilled' ? ordersRes.value.data : null;

        // Log any failures for debugging
        if (orderRes.status === 'rejected') console.error('Failed to fetch order stats:', orderRes.reason);
        if (productRes.status === 'rejected') console.error('Failed to fetch product stats:', productRes.reason);
        if (ordersRes.status === 'rejected') console.error('Failed to fetch orders:', ordersRes.reason);

        setStats({
          products: productData?.total ?? 0,
          orders: orderData?.total ?? 0,
          pending: orderData?.pending ?? 0,
          delivered: orderData?.delivered ?? 0,
          confirmed: orderData?.confirmed ?? 0,
          outForDelivery: orderData?.outForDelivery ?? 0,
          totalRevenue: orderData?.totalRevenue ?? 0,
          deliveredRevenue: orderData?.deliveredRevenue ?? 0,
        });
        const validOrders = Array.isArray(ordersData) ? ordersData : [];
        setRecentOrders(validOrders.slice(0, 8));
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [user, selectedStoreId]);

  const statusLabel: Record<string, string> = {
    pending: 'Pending',
    confirmed: 'Confirmed',
    out_for_delivery: 'Out for Delivery',
    delivered: 'Delivered',
    closed: 'Closed',
    cancelled: 'Cancelled',
  };

  const handleStoreChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    setSelectedStoreId(val);
    if (typeof window !== 'undefined') {
      localStorage.setItem('admin_selected_store', val);
    }
  };

  return (
    <>
      <div className="topbar" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <div className="topbar-title">📊 Dashboard</div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {user?.role === 'superadmin' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 13, color: 'var(--text-secondary)', fontWeight: 500 }}>Store:</span>
              <select
                value={selectedStoreId}
                onChange={handleStoreChange}
                style={{
                  padding: '8px 12px',
                  borderRadius: 8,
                  border: '1px solid var(--border)',
                  background: 'var(--bg-card)',
                  color: '#ffffff',
                  outline: 'none',
                  fontSize: 13
                }}
              >
                {Array.isArray(stores) && stores.map((s) => (
                  <option key={s._id} value={s._id}>{s.name}</option>
                ))}
              </select>
            </div>
          )}

          {user?.role === 'store_admin' && (
            <span style={{
              padding: '6px 12px',
              borderRadius: 8,
              background: 'rgba(59, 130, 246, 0.15)',
              color: 'var(--info)',
              fontSize: 12,
              fontWeight: 600
            }}>
              🏪 {user.store?.name || 'My Store'}
            </span>
          )}

          {user?.role === 'superadmin' && (
            <button
              type="button"
              onClick={handleQuickBackup}
              disabled={backingUp}
              className="btn btn-secondary btn-sm"
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, padding: '6px 12px' }}
              title="Download complete database backup JSON"
            >
              {backingUp ? (
                <>
                  <i className="fa-solid fa-spinner fa-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <span>💾</span>
                  <span>Backup DB</span>
                </>
              )}
            </button>
          )}

          <Link
            href="/reports"
            style={{
              background: 'var(--accent-glow)',
              border: '1px solid rgba(168, 85, 247, 0.3)',
              color: 'var(--accent)',
              padding: '6px 12px',
              fontSize: 12,
              fontWeight: 700,
              borderRadius: 8,
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              textDecoration: 'none'
            }}
          >
            📈 Category Sales Report
          </Link>

          <span className="topbar-badge">🟢 Live</span>
        </div>
      </div>

      <div className="page-content">
        {loading ? (
          <div className="loading-spinner" style={{ minHeight: 200 }}><div className="spinner" /></div>
        ) : (
          <>
            <div className="stats-grid">
              <div className="stat-card">
                <div className="stat-icon purple">🛒</div>
                <div className="stat-info">
                  <div className="stat-label">Total Products</div>
                  <div className="stat-value text-accent">{stats?.products ?? 0}</div>
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-icon blue">📦</div>
                <div className="stat-info">
                  <div className="stat-label">Total Orders</div>
                  <div className="stat-value">{stats?.orders ?? 0}</div>
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-icon green">💰</div>
                <div className="stat-info">
                  <div className="stat-label">Total Revenue</div>
                  <div className="stat-value text-accent">₹{stats?.totalRevenue ?? 0}</div>
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-icon green">🏆</div>
                <div className="stat-info">
                  <div className="stat-label">Delivered Rev.</div>
                  <div className="stat-value text-accent">₹{stats?.deliveredRevenue ?? 0}</div>
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-icon amber">⏳</div>
                <div className="stat-info">
                  <div className="stat-label">Pending</div>
                  <div className="stat-value" style={{ color: 'var(--warning)' }}>{stats?.pending ?? 0}</div>
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-icon purple">🚴</div>
                <div className="stat-info">
                  <div className="stat-label">Out for Delivery</div>
                  <div className="stat-value" style={{ color: 'var(--purple)' }}>{stats?.outForDelivery ?? 0}</div>
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-icon purple">✅</div>
                <div className="stat-info">
                  <div className="stat-label">Delivered</div>
                  <div className="stat-value text-accent">{stats?.delivered ?? 0}</div>
                </div>
              </div>
            </div>

            <div className="card" style={{ marginTop: 24 }}>
              <div className="card-header">
                <div className="card-title">📋 Recent Orders</div>
              </div>
              <div className="table-wrapper">
                <table>
                  <thead>
                    <tr>
                      <th>Order ID</th>
                      <th>Customer</th>
                      <th>Items</th>
                      <th>Total</th>
                      <th>Status</th>
                      <th>Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {!Array.isArray(recentOrders) || recentOrders.length === 0 ? (
                      <tr>
                        <td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '40px' }}>
                          No orders yet
                        </td>
                      </tr>
                    ) : (
                      recentOrders.map((order) => (
                        <tr key={order._id}>
                          <td style={{ fontFamily: 'monospace', fontSize: 12 }}>#{order._id.slice(-6).toUpperCase()}</td>
                          <td>
                            <div style={{ fontWeight: 600 }}>{order.customerName || 'Guest'}</div>
                            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>📱 {order.mobile}</div>
                          </td>
                          <td>{order.items.length} item(s)</td>
                          <td className="text-accent fw-bold">₹{order.totalAmount}</td>
                          <td>
                            <span className={`badge badge-${order.status}`}>
                              {statusLabel[order.status] || order.status}
                            </span>
                          </td>
                          <td style={{ color: 'var(--text-muted)', fontSize: 12 }}>
                            {new Date(order.createdAt).toLocaleDateString()}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </>
  );
}
