'use client';
import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { getOrders, updateOrderStatus, getStores } from '@/services/api';
import Toast from '@/components/Toast';

interface Order {
  _id: string;
  mobile: string;
  totalAmount: number;
  status: string;
  createdAt: string;
  items: { name: string; quantity: number; price: number }[];
  latitude: number;
  longitude: number;
  address?: string;
  customerName?: string;
  instructions?: string;
  store?: {
    _id: string;
    name: string;
  };
}

interface Store {
  _id: string;
  name: string;
}

const STATUS_OPTIONS = [
  { value: 'pending', label: '⏳ Pending' },
  { value: 'confirmed', label: '✅ Confirmed' },
  { value: 'out_for_delivery', label: '🚴 Out for Delivery' },
  { value: 'delivered', label: '📦 Delivered' },
  { value: 'closed', label: '🔒 Closed' },
  { value: 'cancelled', label: '❌ Cancelled' },
];

export default function OrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [stores, setStores] = useState<Store[]>([]);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [shareOrder, setShareOrder] = useState<Order | null>(null);
  const [shareText, setShareText] = useState('');
  const [user, setUser] = useState<any>(null);
  const [selectedStoreId, setSelectedStoreId] = useState('');

  // 1. Resolve Auth user & stores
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
            getStores().then((res) => setStores(res.data)).catch(console.error);
          }
        } catch (e) {
          console.error(e);
        }
      }
    }
  }, []);

  const load = useCallback((storeFilterId: string = '') => {
    setLoading(true);
    const params = storeFilterId ? { store: storeFilterId } : undefined;
    getOrders(params)
      .then((res) => {
        const sorted = [...res.data].sort((a, b) => 
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        setOrders(sorted);
      })
      .catch((err) => {
        console.error(err);
        setToast({ message: 'Failed to load orders', type: 'error' });
      })
      .finally(() => setLoading(false));
  }, []);

  // 2. Fetch orders on change of user/storeId
  useEffect(() => {
    if (user === null) return;
    load(selectedStoreId);
  }, [user, selectedStoreId, load]);

  const handleStatusChange = async (id: string, status: string) => {
    setUpdating(id);
    try {
      await updateOrderStatus(id, status);
      setOrders((prev) => prev.map((o) => o._id === id ? { ...o, status } : o));
      setToast({ message: 'Status updated!', type: 'success' });
    } catch {
      setToast({ message: 'Failed to update status', type: 'error' });
    } finally {
      setUpdating(null);
    }
  };

  const handleShare = (order: Order) => {
    const text = `📦 Order #${order._id.slice(-6).toUpperCase()}
👤 Customer: ${order.customerName || 'Guest'}
📱 Mobile: ${order.mobile}
🏠 Address: ${order.address || 'No Address Provided'}
📍 Location: https://www.google.com/maps?q=${order.latitude},${order.longitude}${order.instructions ? `\n📝 Instructions: ${order.instructions}` : ''}`;
    setShareOrder(order);
    setShareText(text);
  };

  const handleStoreChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setSelectedStoreId(e.target.value);
  };

  const statusLabel: Record<string, string> = {
    pending: 'Pending',
    confirmed: 'Confirmed',
    out_for_delivery: 'Out for Delivery',
    delivered: 'Delivered',
    closed: 'Closed',
    cancelled: 'Cancelled',
  };

  return (
    <>
      <div className="topbar" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div className="topbar-title">Orders</div>
          <span className="topbar-badge">{orders.length} Total</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {user?.role === 'superadmin' && (
            <select
              value={selectedStoreId}
              onChange={handleStoreChange}
              style={{
                padding: '10px 12px',
                borderRadius: 10,
                border: '1px solid var(--border)',
                background: 'var(--bg-card)',
                color: '#ffffff',
                outline: 'none',
                fontSize: 13
              }}
            >
              <option value="">All Stores</option>
              {stores.map((s) => (
                <option key={s._id} value={s._id}>{s.name}</option>
              ))}
            </select>
          )}

          {user?.role === 'store_admin' && (
            <span style={{
              padding: '8px 12px',
              borderRadius: 8,
              background: 'rgba(59, 130, 246, 0.15)',
              color: 'var(--info)',
              fontSize: 12,
              fontWeight: 600
            }}>
              🏪 {user.store?.name || 'My Store'}
            </span>
          )}
        </div>
      </div>

      <div className="page-content">
        {loading ? (
          <div className="loading-spinner"><div className="spinner" /></div>
        ) : orders.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">📦</div>
            <div className="empty-state-text">No orders yet</div>
          </div>
        ) : (
          <div className="card">
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>Order ID</th>
                    <th>Customer</th>
                    <th>Store</th>
                    <th>Items</th>
                    <th>Total</th>
                    <th>Delivery Details</th>
                    <th>Date</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((order) => (
                    <tr key={order._id}>
                      <td style={{ fontFamily: 'monospace', fontSize: 12 }}>
                        <Link href={`/orders/${order._id}`} style={{ color: 'var(--accent)' }}>
                          #{order._id.slice(-6).toUpperCase()}
                        </Link>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{order.customerName || 'Guest'}</div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>📱 {order.mobile}</div>
                      </td>
                      <td>
                        <span style={{
                          fontSize: 11,
                          fontWeight: 600,
                          padding: '2px 6px',
                          borderRadius: 4,
                          background: order.store ? 'rgba(59, 130, 246, 0.15)' : 'rgba(168, 85, 247, 0.15)',
                          color: order.store ? 'var(--info)' : 'var(--accent)'
                        }}>
                          {order.store?.name || 'GLOBAL'}
                        </span>
                      </td>
                      <td>
                        {order.items.slice(0, 2).map((i, idx) => (
                          <div key={idx} style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                            {i.name} × {i.quantity}
                          </div>
                        ))}
                        {order.items.length > 2 && (
                          <div style={{ fontSize: 11, color: 'var(--text-muted)', fontStyle: 'italic' }}>
                            + {order.items.length - 2} more...
                          </div>
                        )}
                      </td>
                      <td className="text-accent fw-bold">₹{order.totalAmount}</td>
                      <td>
                        <div style={{ fontSize: 12, maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={order.address}>
                          🏠 {order.address || 'No address'}
                        </div>
                        <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                          <a
                            href={`https://www.google.com/maps?q=${order.latitude},${order.longitude}`}
                            target="_blank"
                            rel="noreferrer"
                            style={{ fontSize: 11, color: 'var(--accent)', textDecoration: 'underline' }}
                          >
                            📍 View on Maps
                          </a>
                          <button
                            onClick={() => handleShare(order)}
                            style={{ background: 'none', border: 'none', padding: 0, fontSize: 11, color: 'var(--info)', textDecoration: 'underline', cursor: 'pointer' }}
                          >
                            📤 Share Details
                          </button>
                        </div>
                      </td>
                      <td style={{ color: 'var(--text-muted)', fontSize: 12 }}>
                        {new Date(order.createdAt).toLocaleDateString()}
                      </td>
                      <td>
                        <select
                          className="form-input"
                          value={order.status}
                          disabled={updating === order._id}
                          onChange={(e) => handleStatusChange(order._id, e.target.value)}
                          style={{
                            padding: '6px 10px',
                            fontSize: 12,
                            borderRadius: 6,
                            border: '1px solid var(--border)',
                            background: 'var(--bg-card)',
                            color: '#ffffff',
                            width: 'auto',
                            cursor: 'pointer'
                          }}
                        >
                          {STATUS_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {shareOrder && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0,0,0,0.6)',
          zIndex: 1000,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center'
        }}>
          <div className="card" style={{ maxWidth: 450, width: '90%', padding: 24 }}>
            <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 12, marginBottom: 16 }}>
              <div className="card-title">📤 Share Order Details</div>
              <button onClick={() => setShareOrder(null)} style={{ border: 'none', background: 'none', color: '#fff', fontSize: 18 }}>✕</button>
            </div>
            <textarea
              className="form-input form-textarea"
              readOnly
              value={shareText}
              style={{ minHeight: 160, fontFamily: 'monospace', fontSize: 12, marginBottom: 16 }}
            />
            <button
              className="btn btn-primary"
              onClick={() => {
                navigator.clipboard.writeText(shareText);
                setToast({ message: 'Copied to clipboard!', type: 'success' });
                setShareOrder(null);
              }}
              style={{ width: '100%' }}
            >
              📋 Copy to Clipboard
            </button>
          </div>
        </div>
      )}

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </>
  );
}
