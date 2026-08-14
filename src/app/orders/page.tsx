'use client';
import { useEffect, useState, useCallback, useRef } from 'react';
import Link from 'next/link';
import { getOrders, updateOrderStatus, getStores } from '@/services/api';
import Toast from '@/components/Toast';

// ─── Continuous Alarm that loops for up to 2 minutes ───
// Returns a stop() function to cancel the alarm early
function startNewOrderAlarm(): () => void {
  let stopped = false;
  let intervalId: ReturnType<typeof setInterval> | null = null;
  let timeoutId: ReturnType<typeof setTimeout> | null = null;

  function playOneRing() {
    if (stopped) return;
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      const ctx = new AudioCtx();

      const playTone = (freq: number, harmFreq: number, startTime: number, volume: number) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(volume, startTime);
        gain.gain.exponentialRampToValueAtTime(0.01, startTime + 0.45);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(startTime);
        osc.stop(startTime + 0.45);

        // Harmonic overtone
        const osc2 = ctx.createOscillator();
        const gain2 = ctx.createGain();
        osc2.type = 'sine';
        osc2.frequency.value = harmFreq;
        gain2.gain.setValueAtTime(volume * 0.35, startTime);
        gain2.gain.exponentialRampToValueAtTime(0.01, startTime + 0.35);
        osc2.connect(gain2);
        gain2.connect(ctx.destination);
        osc2.start(startTime);
        osc2.stop(startTime + 0.35);
      }

      const now = ctx.currentTime;
      // DING (high)
      playTone(830, 1660, now, 0.7);
      // DONG (low, slightly delayed)
      playTone(620, 1240, now + 0.3, 0.7);
    } catch (_) {
      // AudioContext not supported
    }
  }

  // Play first ring immediately
  playOneRing();

  // Then repeat every 2 seconds
  intervalId = setInterval(() => {
    if (stopped) {
      if (intervalId) clearInterval(intervalId);
      return;
    }
    playOneRing();
  }, 2000);

  // Auto-stop after 2 minutes (120 seconds)
  timeoutId = setTimeout(() => {
    stopped = true;
    if (intervalId) clearInterval(intervalId);
  }, 120000);

  // Return a stop function
  return () => {
    stopped = true;
    if (intervalId) clearInterval(intervalId);
    if (timeoutId) clearTimeout(timeoutId);
  };
}

// ─── CSS keyframes for bell animation (injected once) ───
const ALARM_STYLES_ID = 'new-order-alarm-styles';
function injectAlarmStyles() {
  if (typeof document === 'undefined') return;
  if (document.getElementById(ALARM_STYLES_ID)) return;
  const style = document.createElement('style');
  style.id = ALARM_STYLES_ID;
  style.textContent = `
    @keyframes bellShake {
      0%, 100% { transform: rotate(0deg); }
      10% { transform: rotate(20deg); }
      20% { transform: rotate(-20deg); }
      30% { transform: rotate(15deg); }
      40% { transform: rotate(-15deg); }
      50% { transform: rotate(10deg); }
      60% { transform: rotate(-10deg); }
      70% { transform: rotate(5deg); }
      80% { transform: rotate(-5deg); }
      90% { transform: rotate(2deg); }
    }
    @keyframes pulseGlow {
      0%, 100% { box-shadow: 0 0 20px rgba(239, 68, 68, 0.3); }
      50% { box-shadow: 0 0 40px rgba(239, 68, 68, 0.7), 0 0 60px rgba(239, 68, 68, 0.3); }
    }
    @keyframes fadeInUp {
      from { opacity: 0; transform: translateY(30px) scale(0.95); }
      to { opacity: 1; transform: translateY(0) scale(1); }
    }
  `;
  document.head.appendChild(style);
}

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

interface NewOrderPopupData {
  orders: Order[];
  stopAlarm: () => void;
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
  const [newOrderPopup, setNewOrderPopup] = useState<NewOrderPopupData | null>(null);

  // Inject CSS animations on mount
  useEffect(() => { injectAlarmStyles(); }, []);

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

  // 3. Auto-refresh every 30s + alarm popup on new orders
  const knownOrderIdsRef = useRef<Set<string>>(new Set());
  const initialLoadDoneRef = useRef(false);
  const selectedStoreIdRef = useRef(selectedStoreId);
  selectedStoreIdRef.current = selectedStoreId;
  const alarmStopRef = useRef<(() => void) | null>(null);

  // Seed known IDs after initial load
  useEffect(() => {
    if (!loading && !initialLoadDoneRef.current) {
      initialLoadDoneRef.current = true;
      knownOrderIdsRef.current = new Set(orders.map((o) => o._id));
    }
  }, [loading, orders]);

  // Dismiss popup & stop alarm
  const dismissPopup = useCallback(() => {
    if (alarmStopRef.current) {
      alarmStopRef.current();
      alarmStopRef.current = null;
    }
    setNewOrderPopup(null);
  }, []);

  // Auto-dismiss popup after 2 minutes
  const popupTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (newOrderPopup) {
      popupTimerRef.current = setTimeout(() => {
        dismissPopup();
      }, 120000); // 2 minutes
      return () => {
        if (popupTimerRef.current) clearTimeout(popupTimerRef.current);
      };
    }
  }, [newOrderPopup, dismissPopup]);

  // Background poll function
  const pollForNewOrders = useCallback(() => {
    if (!initialLoadDoneRef.current) return;
    const params = selectedStoreIdRef.current ? { store: selectedStoreIdRef.current } : undefined;
    getOrders(params)
      .then((res) => {
        const freshOrders: Order[] = res.data;
        const sorted = [...freshOrders].sort((a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );

        // Detect new orders
        const newOrders = sorted.filter((o) => !knownOrderIdsRef.current.has(o._id));
        if (newOrders.length > 0) {
          // Stop any existing alarm first
          if (alarmStopRef.current) alarmStopRef.current();

          // Start continuous alarm & show popup
          const stopFn = startNewOrderAlarm();
          alarmStopRef.current = stopFn;
          setNewOrderPopup({ orders: newOrders, stopAlarm: stopFn });
        }

        // Update known IDs & orders list
        knownOrderIdsRef.current = new Set(sorted.map((o) => o._id));
        setOrders(sorted);
      })
      .catch(() => {});
  }, []);

  // 30-second polling interval
  useEffect(() => {
    if (user === null) return;

    const interval = setInterval(() => {
      if (document.hidden) return;
      pollForNewOrders();
    }, 30000);

    const handleVisibility = () => {
      if (!document.hidden) pollForNewOrders();
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [user, pollForNewOrders]);

  // Cleanup alarm on unmount
  useEffect(() => {
    return () => {
      if (alarmStopRef.current) alarmStopRef.current();
    };
  }, []);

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
                    <th>Time</th>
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
                        {new Date(order.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                      </td>
                      <td style={{ color: 'var(--text-muted)', fontSize: 12, whiteSpace: 'nowrap' }}>
                        {new Date(order.createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })}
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

      {/* ─── NEW ORDER ALARM POPUP ─── */}
      {newOrderPopup && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(0, 0, 0, 0.75)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            backdropFilter: 'blur(4px)',
          }}
        >
          <div
            style={{
              background: 'linear-gradient(145deg, #1a1a2e, #16213e)',
              borderRadius: 20,
              padding: '36px 32px',
              maxWidth: 460,
              width: '92%',
              textAlign: 'center',
              border: '2px solid rgba(239, 68, 68, 0.5)',
              animation: 'fadeInUp 0.4s ease, pulseGlow 1.5s ease-in-out infinite',
            }}
          >
            {/* Animated Bell */}
            <div
              style={{
                fontSize: 64,
                marginBottom: 12,
                display: 'inline-block',
                animation: 'bellShake 0.8s ease-in-out infinite',
                transformOrigin: 'top center',
              }}
            >
              🔔
            </div>

            {/* Title */}
            <h2
              style={{
                color: '#ef4444',
                fontSize: 26,
                fontWeight: 800,
                margin: '0 0 6px 0',
                letterSpacing: '-0.5px',
              }}
            >
              New Order Received!
            </h2>

            <div
              style={{
                color: 'rgba(255, 255, 255, 0.7)',
                fontSize: 14,
                marginBottom: 20,
              }}
            >
              {newOrderPopup.orders.length} new order{newOrderPopup.orders.length > 1 ? 's' : ''} just came in
            </div>

            {/* Order Details */}
            <div
              style={{
                background: 'rgba(255, 255, 255, 0.06)',
                borderRadius: 12,
                padding: '14px 16px',
                marginBottom: 24,
                maxHeight: 200,
                overflowY: 'auto',
                textAlign: 'left',
              }}
            >
              {newOrderPopup.orders.map((order, idx) => (
                <div
                  key={order._id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '10px 0',
                    borderBottom: idx < newOrderPopup.orders.length - 1 ? '1px solid rgba(255,255,255,0.08)' : 'none',
                  }}
                >
                  <div>
                    <div style={{ color: '#fff', fontWeight: 600, fontSize: 14 }}>
                      👤 {order.customerName || 'Guest'}
                    </div>
                    <div style={{ color: 'rgba(255,255,255,0.5)', fontSize: 12, marginTop: 2 }}>
                      #{order._id.slice(-6).toUpperCase()} · 📱 {order.mobile}
                    </div>
                    {order.items.length > 0 && (
                      <div style={{ color: 'rgba(255,255,255,0.4)', fontSize: 11, marginTop: 2 }}>
                        {order.items.length} item{order.items.length > 1 ? 's' : ''}
                      </div>
                    )}
                  </div>
                  <div
                    style={{
                      color: '#10b981',
                      fontWeight: 700,
                      fontSize: 18,
                    }}
                  >
                    ₹{order.totalAmount}
                  </div>
                </div>
              ))}
            </div>

            {/* Stop & Close Button */}
            <button
              onClick={dismissPopup}
              style={{
                width: '100%',
                padding: '14px 24px',
                fontSize: 16,
                fontWeight: 700,
                borderRadius: 12,
                border: 'none',
                background: 'linear-gradient(135deg, #ef4444, #dc2626)',
                color: '#fff',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                transition: 'transform 0.15s, box-shadow 0.15s',
                boxShadow: '0 4px 15px rgba(239, 68, 68, 0.4)',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'scale(1.03)';
                e.currentTarget.style.boxShadow = '0 6px 20px rgba(239, 68, 68, 0.6)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'scale(1)';
                e.currentTarget.style.boxShadow = '0 4px 15px rgba(239, 68, 68, 0.4)';
              }}
            >
              🔇 Stop Ring & Close
            </button>
          </div>
        </div>
      )}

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
