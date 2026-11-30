'use client';
import { useEffect, useState, useCallback, useRef } from 'react';
import Link from 'next/link';
import { getOrders, updateOrderStatus, getStores, getProducts } from '@/services/api';
import Toast from '@/components/Toast';

// ─── Inline Web Worker for Zero-Throttle Background Polling ───
function createBackgroundPollingWorker(onTick: () => void): { start: () => void; stop: () => void } {
  if (typeof window === 'undefined' || typeof Worker === 'undefined') {
    let timer: any = null;
    return {
      start: () => {
        timer = setInterval(onTick, 10000);
      },
      stop: () => {
        if (timer) clearInterval(timer);
      }
    };
  }

  try {
    const workerScript = `
      let intervalId = null;
      self.onmessage = function(e) {
        if (e.data === 'start') {
          if (intervalId) clearInterval(intervalId);
          intervalId = setInterval(function() {
            self.postMessage('tick');
          }, 10000); // 10s tick in background without OS throttling
        } else if (e.data === 'stop') {
          if (intervalId) clearInterval(intervalId);
          intervalId = null;
        }
      };
    `;
    const blob = new Blob([workerScript], { type: 'application/javascript' });
    const workerUrl = URL.createObjectURL(blob);
    const worker = new Worker(workerUrl);

    worker.onmessage = () => {
      onTick();
    };

    return {
      start: () => worker.postMessage('start'),
      stop: () => {
        worker.postMessage('stop');
        worker.terminate();
        URL.revokeObjectURL(workerUrl);
      }
    };
  } catch (_) {
    let timer: any = null;
    return {
      start: () => {
        timer = setInterval(onTick, 10000);
      },
      stop: () => {
        if (timer) clearInterval(timer);
      }
    };
  }
}

// Show browser system notification + vibration (works even when minimized)
function sendBrowserNotification(newOrders: Order[]) {
  if (typeof window === 'undefined') return;

  // Trigger vibration on mobile Android Chrome
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate([400, 200, 400, 200, 800]);
    } catch (_) {}
  }

  // Browser desktop/mobile notification
  if ('Notification' in window && Notification.permission === 'granted') {
    try {
      const firstOrder = newOrders[0];
      const count = newOrders.length;
      const title = count === 1
        ? `🚨 NEW ORDER RECEIVED: ₹${firstOrder.totalAmount}`
        : `🚨 ${count} NEW ORDERS RECEIVED!`;

      const body = count === 1
        ? `👤 ${firstOrder.customerName || 'Guest'} (${firstOrder.mobile})\nOrder #${firstOrder._id.slice(-6).toUpperCase()} · ₹${firstOrder.totalAmount}`
        : `${count} orders waiting! Total: ₹${newOrders.reduce((sum, o) => sum + o.totalAmount, 0)}`;

      const notif = new Notification(title, {
        body,
        icon: '/favicon.ico',
        tag: 'order-' + firstOrder._id,
        requireInteraction: true,
      });

      notif.onclick = () => {
        window.focus();
        notif.close();
      };
    } catch (_) {}
  }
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

// ─── Client-Side Product Catalog Resolution for Orders ───
let productsCache: any[] | null = null;
let productsFetchPromise: Promise<any[]> | null = null;

async function fetchProductsCatalog(): Promise<any[]> {
  if (productsCache && productsCache.length > 0) return productsCache;
  if (productsFetchPromise) return productsFetchPromise;
  productsFetchPromise = getProducts()
    .then((res) => {
      productsCache = Array.isArray(res.data) ? res.data : [];
      return productsCache;
    })
    .catch((err) => {
      console.warn('Failed to fetch products catalog for enrichment:', err);
      return [];
    })
    .finally(() => {
      productsFetchPromise = null;
    });
  return productsFetchPromise;
}

function cleanProductName(raw: string): string {
  if (!raw) return '';
  return String(raw).replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
}

async function enrichOrdersClientSide(ordersList: Order[]): Promise<Order[]> {
  if (!ordersList || ordersList.length === 0) return ordersList;

  try {
    const catalog = await fetchProductsCatalog();
    if (!catalog || catalog.length === 0) return ordersList;

    const prodById = new Map<string, any>();
    const prodByName = new Map<string, any>();

    catalog.forEach((p) => {
      prodById.set(String(p._id), p);
      if (p.name?.en) {
        prodByName.set(String(p.name.en).toLowerCase().trim(), p);
        prodByName.set(cleanProductName(p.name.en), p);
      }
      if (p.name?.mr) {
        prodByName.set(String(p.name.mr).toLowerCase().trim(), p);
        prodByName.set(cleanProductName(p.name.mr), p);
      }
      if (typeof p.name === 'string') {
        prodByName.set(String(p.name).toLowerCase().trim(), p);
        prodByName.set(cleanProductName(p.name), p);
      }
    });

    ordersList.forEach((order) => {
      (order.items || []).forEach((item) => {
        let prod = item.productId ? prodById.get(String(item.productId)) : null;
        if (!prod && item.name) {
          const raw = String(item.name).toLowerCase().trim();
          prod = prodByName.get(raw) || prodByName.get(cleanProductName(raw));
        }

        if (prod) {
          if (!item.category || item.category === 'General') {
            item.category = prod.category || 'General';
          }
          if (!item.image && (prod.image || prod.images?.[0])) {
            item.image = prod.image || prod.images?.[0];
          }
          if (!item.unit && prod.unit) {
            item.unit = prod.unit;
          }
          if (!item.brand && prod.brand) {
            item.brand = prod.brand;
          }
        }
      });
    });
  } catch (err) {
    console.warn('Client-side order enrichment error:', err);
  }

  return ordersList;
}

interface OrderItem {
  productId?: string;
  name: string;
  quantity: number;
  price: number;
  category?: string;
  image?: string;
  unit?: string;
  brand?: string;
}

interface Order {
  _id: string;
  mobile: string;
  totalAmount: number;
  subtotal?: number;
  deliveryFee?: number;
  gstAmount?: number;
  handlingFee?: number;
  paymentMethod?: string;
  status: string;
  createdAt: string;
  items: OrderItem[];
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
  const [selectedOrderDetails, setSelectedOrderDetails] = useState<Order | null>(null);
  const [shareOrder, setShareOrder] = useState<Order | null>(null);
  const [shareText, setShareText] = useState('');
  const [user, setUser] = useState<any>(null);
  const [selectedStoreId, setSelectedStoreId] = useState('');
  const [newOrderPopup, setNewOrderPopup] = useState<NewOrderPopupData | null>(null);
  const [notificationPermission, setNotificationPermission] = useState<string>('default');
  const [isPlayingTestSound, setIsPlayingTestSound] = useState(false);
  const [isAudioUnlocked, setIsAudioUnlocked] = useState(false);

  // Persistent DOM audio reference (reused & pre-blessed for background play)
  const alarmAudioRef = useRef<HTMLAudioElement | null>(null);

  // Inject CSS animations on mount & check notification permissions
  useEffect(() => {
    injectAlarmStyles();
    if (typeof window !== 'undefined' && 'Notification' in window) {
      setNotificationPermission(Notification.permission);
    }
  }, []);

  // Unlock and pre-warm audio element + request notification permissions
  const unlockAudioAndAlerts = useCallback(() => {
    // 1. Request notification permission
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission !== 'granted') {
      Notification.requestPermission().then((permission) => {
        setNotificationPermission(permission);
        if (permission === 'granted') {
          setToast({ message: '🔔 Notifications & Background Sound Activated!', type: 'success' });
        }
      });
    }

    // 2. Mark audio as unlocked
    setIsAudioUnlocked(true);
  }, []);

  const alarmAutoStopTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const testTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Start continuous alarm sound (plays for 40 seconds)
  const playAlarmSound = useCallback(() => {
    try {
      if (alarmAutoStopTimerRef.current) {
        clearTimeout(alarmAutoStopTimerRef.current);
      }

      if (alarmAudioRef.current) {
        const audio = alarmAudioRef.current;
        audio.currentTime = 0;
        audio.volume = 1.0;
        audio.loop = true;
        const p = audio.play();
        if (p !== undefined) {
          p.catch((err) => {
            console.log('DOM audio play error, trying fallback:', err);
            const fallback = new Audio('/order_ring.mp3');
            fallback.loop = true;
            fallback.volume = 1.0;
            fallback.play().catch(() => {});
          });
        }
      }

      // Automatically stop ringing after 40 seconds
      alarmAutoStopTimerRef.current = setTimeout(() => {
        if (alarmAudioRef.current) {
          try {
            alarmAudioRef.current.pause();
            alarmAudioRef.current.currentTime = 0;
          } catch (_) {}
        }
      }, 40000);
    } catch (_) {}
  }, []);

  // Stop continuous alarm sound
  const stopAlarmSound = useCallback(() => {
    if (alarmAutoStopTimerRef.current) {
      clearTimeout(alarmAutoStopTimerRef.current);
      alarmAutoStopTimerRef.current = null;
    }
    if (testTimerRef.current) {
      clearTimeout(testTimerRef.current);
      testTimerRef.current = null;
    }
    if (alarmAudioRef.current) {
      try {
        alarmAudioRef.current.pause();
        alarmAudioRef.current.currentTime = 0;
      } catch (_) {}
    }
    setIsPlayingTestSound(false);
  }, []);

  // Play a 40-second test of the ringtone (or click again to stop)
  const testPremiumSound = () => {
    if (isPlayingTestSound) {
      stopAlarmSound();
      return;
    }

    setIsPlayingTestSound(true);
    unlockAudioAndAlerts();

    try {
      if (alarmAudioRef.current) {
        const audio = alarmAudioRef.current;
        audio.currentTime = 0;
        audio.volume = 1.0;
        audio.loop = true;
        
        const p = audio.play();
        if (p !== undefined) {
          p.catch((err) => {
            console.log('Testing fallback audio path:', err);
            const fallback = new Audio('/sounds/order_ring.mp3');
            fallback.volume = 1.0;
            fallback.loop = true;
            fallback.play().catch(console.error);
          });
        }

        // Play for full 40 seconds
        testTimerRef.current = setTimeout(() => {
          stopAlarmSound();
        }, 40000);
      }
    } catch (e) {
      console.error('Audio test failed:', e);
      setIsPlayingTestSound(false);
    }
  };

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

  const load = useCallback((storeFilterId: string = '') => {
    setLoading(true);
    const params = storeFilterId ? { store: storeFilterId } : undefined;
    getOrders(params)
      .then(async (res) => {
        const data = Array.isArray(res.data) ? res.data : [];
        const sorted = [...data].sort((a, b) => 
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        await enrichOrdersClientSide(sorted);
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

  // 3. Auto-refresh + alarm popup on new orders (active in background/minimized)
  const knownOrderIdsRef = useRef<Set<string>>(new Set());
  const initialLoadDoneRef = useRef(false);
  const selectedStoreIdRef = useRef(selectedStoreId);
  selectedStoreIdRef.current = selectedStoreId;

  // Seed known IDs after initial load
  useEffect(() => {
    if (!loading && !initialLoadDoneRef.current) {
      initialLoadDoneRef.current = true;
      knownOrderIdsRef.current = new Set(orders.map((o) => o._id));
    }
  }, [loading, orders]);

  // Dismiss popup & stop alarm
  const dismissPopup = useCallback(() => {
    stopAlarmSound();
    setNewOrderPopup(null);
  }, [stopAlarmSound]);

  // Auto-dismiss popup and stop ringing after 40 seconds
  const popupTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (newOrderPopup) {
      popupTimerRef.current = setTimeout(() => {
        dismissPopup();
      }, 40000); // 40 seconds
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
      .then(async (res) => {
        const freshOrders: Order[] = Array.isArray(res.data) ? res.data : [];
        const sorted = [...freshOrders].sort((a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        await enrichOrdersClientSide(sorted);

        // Detect new orders
        const newOrders = sorted.filter((o) => !knownOrderIdsRef.current.has(o._id));
        if (newOrders.length > 0) {
          // Play continuous alarm on persistent blessed audio element
          playAlarmSound();

          // Show popup
          setNewOrderPopup({ orders: newOrders });

          // Send system notification & vibration for background/minimized tabs
          sendBrowserNotification(newOrders);
        }

        // Update known IDs & orders list
        knownOrderIdsRef.current = new Set(sorted.map((o) => o._id));
        setOrders(sorted);
      })
      .catch(() => {});
  }, [playAlarmSound]);

  // Unthrottled Web Worker Background Polling (runs constantly even when minimized)
  useEffect(() => {
    if (user === null) return;

    const worker = createBackgroundPollingWorker(() => {
      pollForNewOrders();
    });
    worker.start();

    // Also poll immediately upon refocusing the tab
    const handleVisibility = () => {
      if (!document.hidden) {
        pollForNewOrders();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      worker.stop();
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [user, pollForNewOrders]);

  // Unlock audio on first user touch/click anywhere on page
  useEffect(() => {
    const handleFirstInteraction = () => {
      unlockAudioAndAlerts();
      window.removeEventListener('click', handleFirstInteraction);
      window.removeEventListener('touchstart', handleFirstInteraction);
    };
    window.addEventListener('click', handleFirstInteraction);
    window.addEventListener('touchstart', handleFirstInteraction);

    return () => {
      window.removeEventListener('click', handleFirstInteraction);
      window.removeEventListener('touchstart', handleFirstInteraction);
    };
  }, [unlockAudioAndAlerts]);

  // Cleanup alarm on unmount
  useEffect(() => {
    return () => {
      stopAlarmSound();
    };
  }, [stopAlarmSound]);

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
    const itemsList = (order.items || []).map((i, idx) => {
      const cat = i.category ? `[Category: ${i.category}] ` : '';
      const unit = i.unit ? ` (${i.unit})` : '';
      return `${idx + 1}. ${cat}${i.name}${unit} × ${i.quantity} = ₹${i.price * i.quantity}`;
    }).join('\n');

    const text = `📦 ORDER #${order._id.slice(-6).toUpperCase()}
👤 Customer: ${order.customerName || 'Guest'}
📱 Mobile: ${order.mobile}
🏠 Address: ${order.address || 'No Address Provided'}
📍 Location: https://www.google.com/maps?q=${order.latitude},${order.longitude}${order.instructions ? `\n📝 Instructions: ${order.instructions}` : ''}
💳 Payment: ${order.paymentMethod || 'Cash on Delivery'}

🛒 PRODUCTS & CATEGORIES:
${itemsList || 'No items details available'}

💰 Total Amount: ₹${order.totalAmount}
⏱️ Placed: ${new Date(order.createdAt).toLocaleString('en-IN')}`;

    setShareOrder(order);
    setShareText(text);
  };

  const handleStoreChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    setSelectedStoreId(val);
    if (typeof window !== 'undefined') {
      localStorage.setItem('admin_selected_store', val);
    }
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
      {/* Persistent HTML Audio Element for Background Ringtone */}
      <audio
        ref={alarmAudioRef}
        src="/order_ring.mp3"
        preload="auto"
        style={{ display: 'none' }}
      >
        <source src="/order_ring.mp3" type="audio/mpeg" />
        <source src="/sounds/order_ring.mp3" type="audio/mpeg" />
      </audio>

      {/* Background Sound & Notification Notice (shown if not yet activated on mobile/desktop) */}
      {!isAudioUnlocked && notificationPermission !== 'granted' && (
        <div
          onClick={unlockAudioAndAlerts}
          style={{
            background: 'linear-gradient(90deg, rgba(239, 68, 68, 0.2), rgba(245, 158, 11, 0.2))',
            borderBottom: '1px solid rgba(245, 158, 11, 0.4)',
            padding: '10px 16px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: 13,
            color: '#fbbf24',
            cursor: 'pointer',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span>🔔</span>
            <span>
              <strong>Enable Background Ringtone:</strong> Tap here once to allow the browser to ring and notify you when minimized.
            </span>
          </div>
          <button
            onClick={(e) => {
              e.stopPropagation();
              unlockAudioAndAlerts();
            }}
            style={{
              padding: '4px 12px',
              borderRadius: 6,
              background: '#f59e0b',
              color: '#000',
              border: 'none',
              fontWeight: 700,
              fontSize: 12,
              cursor: 'pointer',
            }}
          >
            Activate Alerts
          </button>
        </div>
      )}

      <div className="topbar" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div className="topbar-title">Orders</div>
          <span className="topbar-badge">{orders.length} Total</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {/* Sound & Notifications Alert Status Button */}
          <button
            onClick={testPremiumSound}
            title={isPlayingTestSound ? 'Click to stop ringtone' : 'Click to test 40-second order ringtone and enable background alerts'}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              padding: '8px 14px',
              borderRadius: 10,
              fontSize: 12,
              fontWeight: 600,
              cursor: 'pointer',
              border: isPlayingTestSound ? '1px solid rgba(239, 68, 68, 0.6)' : notificationPermission === 'granted' ? '1px solid rgba(16, 185, 129, 0.4)' : '1px solid rgba(245, 158, 11, 0.4)',
              background: isPlayingTestSound ? 'rgba(239, 68, 68, 0.2)' : notificationPermission === 'granted' ? 'rgba(16, 185, 129, 0.12)' : 'rgba(245, 158, 11, 0.12)',
              color: isPlayingTestSound ? '#ef4444' : notificationPermission === 'granted' ? '#10b981' : '#f59e0b',
              transition: 'all 0.2s ease',
            }}
          >
            <span>{isPlayingTestSound ? '🔊' : '🔔'}</span>
            <span>{isPlayingTestSound ? 'Playing Ringtone (40s)... Click to Stop' : notificationPermission === 'granted' ? 'Alerts: Active' : 'Enable Alerts'}</span>
            <span style={{ fontSize: 10, opacity: 0.8, marginLeft: 2, background: 'rgba(0,0,0,0.2)', padding: '2px 5px', borderRadius: 4 }}>
              {isPlayingTestSound ? 'Stop' : 'Test 40s'}
            </span>
          </button>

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
          <>
            {/* Desktop / Tablet Table View */}
            <div className="card orders-desktop-table">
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
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                            {order.items.slice(0, 3).map((i, idx) => (
                              <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
                                {i.category && (
                                  <span style={{
                                    fontSize: 10,
                                    padding: '2px 6px',
                                    borderRadius: 4,
                                    background: 'rgba(168, 85, 247, 0.2)',
                                    color: 'var(--accent)',
                                    fontWeight: 700,
                                    whiteSpace: 'nowrap'
                                  }}>
                                    🏷️ Category: {i.category}
                                  </span>
                                )}
                                <span style={{ color: 'var(--text-primary)', fontWeight: 500 }}>
                                  {i.name}
                                </span>
                                {i.unit && <span style={{ color: 'var(--text-muted)', fontSize: 11 }}>({i.unit})</span>}
                                <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>× {i.quantity}</span>
                              </div>
                            ))}
                            {order.items.length > 3 && (
                              <div style={{ fontSize: 11, color: 'var(--text-muted)', fontStyle: 'italic' }}>
                                + {order.items.length - 3} more items...
                              </div>
                            )}
                            <button
                              type="button"
                              onClick={() => setSelectedOrderDetails(order)}
                              style={{
                                marginTop: 4,
                                alignSelf: 'flex-start',
                                padding: '3px 8px',
                                fontSize: 11,
                                borderRadius: 4,
                                background: 'rgba(59, 130, 246, 0.15)',
                                color: 'var(--info)',
                                border: '1px solid rgba(59, 130, 246, 0.3)',
                                cursor: 'pointer',
                                fontWeight: 600,
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 4,
                              }}
                            >
                              👁️ All Product Details ({order.items.length})
                            </button>
                          </div>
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

            {/* Mobile Native App Cards View */}
            <div className="orders-mobile-cards">
              {orders.map((order) => (
                <div key={order._id} className="mobile-order-card">
                  <div className="mobile-order-header">
                    <div>
                      <Link href={`/orders/${order._id}`} className="mobile-order-id">
                        #{order._id.slice(-6).toUpperCase()}
                      </Link>
                      <div className="mobile-order-time">
                        🕒 {new Date(order.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}, {new Date(order.createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })}
                      </div>
                    </div>
                    <span className="mobile-order-amount">₹{order.totalAmount}</span>
                  </div>

                  <div className="mobile-order-customer">
                    <div>
                      <div className="customer-name">{order.customerName || 'Guest Customer'}</div>
                      <a href={`tel:${order.mobile}`} className="customer-phone" onClick={(e) => e.stopPropagation()}>
                        📞 {order.mobile} (Tap to Call)
                      </a>
                    </div>
                    {order.store?.name && (
                      <span className="mobile-store-badge">
                        🏪 {order.store.name}
                      </span>
                    )}
                  </div>

                  {order.address && (
                    <div className="mobile-order-address">
                      🏠 {order.address}
                    </div>
                  )}

                  <div className="mobile-order-items">
                    {order.items.map((i, idx) => (
                      <span key={idx} className="item-pill" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                        {i.category && (
                          <span style={{
                            fontSize: 10,
                            padding: '2px 6px',
                            borderRadius: 4,
                            background: 'rgba(168, 85, 247, 0.25)',
                            color: 'var(--accent)',
                            fontWeight: 700,
                          }}>
                            🏷️ Category: {i.category}
                          </span>
                        )}
                        <span>{i.name}{i.unit ? ` (${i.unit})` : ''} × <strong>{i.quantity}</strong></span>
                      </span>
                    ))}
                  </div>

                  <div className="mobile-order-footer">
                    <div className="mobile-order-actions">
                      <button
                        type="button"
                        onClick={() => setSelectedOrderDetails(order)}
                        className="btn btn-primary btn-sm"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
                      >
                        👁️ Details
                      </button>
                      <a
                        href={`https://www.google.com/maps?q=${order.latitude},${order.longitude}`}
                        target="_blank"
                        rel="noreferrer"
                        className="btn btn-secondary btn-sm"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
                      >
                        📍 Maps
                      </a>
                      <button
                        type="button"
                        onClick={() => handleShare(order)}
                        className="btn btn-secondary btn-sm"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
                      >
                        📤 Share
                      </button>
                    </div>

                    <select
                      className="form-input mobile-status-select"
                      value={order.status}
                      disabled={updating === order._id}
                      onChange={(e) => handleStatusChange(order._id, e.target.value)}
                    >
                      {STATUS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              ))}
            </div>
          </>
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

      {/* ═══ FULL ORDER & PRODUCT DETAILS MODAL ═══ */}
      {selectedOrderDetails && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(0, 0, 0, 0.75)',
            backdropFilter: 'blur(4px)',
            zIndex: 1000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
          }}
          onClick={() => setSelectedOrderDetails(null)}
        >
          <div
            className="card"
            style={{
              maxWidth: 680,
              width: '100%',
              maxHeight: '90vh',
              overflowY: 'auto',
              padding: 24,
              borderRadius: 16,
              background: 'var(--bg-card)',
              border: '1px solid var(--border)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '1px solid var(--border)', paddingBottom: 16, marginBottom: 16 }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <h3 style={{ margin: 0, fontSize: 18, color: '#fff' }}>
                    📦 Order #{selectedOrderDetails._id.slice(-6).toUpperCase()}
                  </h3>
                  <span style={{
                    fontSize: 11,
                    padding: '3px 8px',
                    borderRadius: 6,
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    background: selectedOrderDetails.status === 'delivered' ? 'rgba(34, 197, 94, 0.2)' : selectedOrderDetails.status === 'cancelled' ? 'rgba(239, 68, 68, 0.2)' : 'rgba(168, 85, 247, 0.2)',
                    color: selectedOrderDetails.status === 'delivered' ? '#22c55e' : selectedOrderDetails.status === 'cancelled' ? '#ef4444' : 'var(--accent)',
                  }}>
                    {statusLabel[selectedOrderDetails.status] || selectedOrderDetails.status}
                  </span>
                  {selectedOrderDetails.store?.name && (
                    <span style={{
                      fontSize: 11,
                      padding: '3px 8px',
                      borderRadius: 6,
                      background: 'rgba(59, 130, 246, 0.15)',
                      color: 'var(--info)',
                      fontWeight: 600,
                    }}>
                      🏪 {selectedOrderDetails.store.name}
                    </span>
                  )}
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                  🕒 Placed on {new Date(selectedOrderDetails.createdAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true })}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrderDetails(null)}
                style={{
                  background: 'rgba(255, 255, 255, 0.08)',
                  border: 'none',
                  color: 'var(--text-muted)',
                  fontSize: 16,
                  width: 32,
                  height: 32,
                  borderRadius: 16,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                ✕
              </button>
            </div>

            {/* Customer & Delivery Information Grid */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
              gap: 12,
              background: 'var(--bg-secondary)',
              border: '1px solid var(--border)',
              borderRadius: 12,
              padding: 14,
              marginBottom: 20,
            }}>
              <div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase' }}>👤 Customer Details</div>
                <div style={{ fontWeight: 700, fontSize: 14, color: 'var(--text-primary)', marginTop: 2 }}>
                  {selectedOrderDetails.customerName || 'Guest Customer'}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
                  <a href={`tel:${selectedOrderDetails.mobile}`} style={{ fontSize: 13, color: 'var(--accent)', fontWeight: 600, textDecoration: 'none' }}>
                    📞 {selectedOrderDetails.mobile}
                  </a>
                  <a
                    href={`https://wa.me/91${selectedOrderDetails.mobile.replace(/\D/g, '').slice(-10)}`}
                    target="_blank"
                    rel="noreferrer"
                    style={{ fontSize: 11, background: '#25D366', color: '#fff', padding: '2px 6px', borderRadius: 4, textDecoration: 'none', fontWeight: 600 }}
                  >
                    💬 WhatsApp
                  </a>
                </div>
              </div>

              <div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase' }}>🏠 Delivery Address</div>
                <div style={{ fontSize: 13, color: 'var(--text-primary)', marginTop: 2, lineHeight: 1.4 }}>
                  {selectedOrderDetails.address || 'No address specified'}
                </div>
                <a
                  href={`https://www.google.com/maps?q=${selectedOrderDetails.latitude},${selectedOrderDetails.longitude}`}
                  target="_blank"
                  rel="noreferrer"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, color: 'var(--info)', marginTop: 4, textDecoration: 'underline' }}
                >
                  📍 Open Live Location in Google Maps
                </a>
              </div>

              {selectedOrderDetails.instructions && (
                <div style={{ gridColumn: '1 / -1', background: 'rgba(234, 179, 8, 0.1)', border: '1px solid rgba(234, 179, 8, 0.3)', borderRadius: 8, padding: '8px 12px' }}>
                  <span style={{ fontSize: 11, fontWeight: 700, color: '#eab308' }}>📝 Instructions: </span>
                  <span style={{ fontSize: 12, color: 'var(--text-primary)' }}>{selectedOrderDetails.instructions}</span>
                </div>
              )}
            </div>

            {/* Product Details Section */}
            <div style={{ marginBottom: 20 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <h4 style={{ margin: 0, fontSize: 15, color: '#fff', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span>🛒 Products & Categories</span>
                  <span style={{ fontSize: 11, padding: '2px 7px', borderRadius: 10, background: 'var(--accent)', color: '#fff' }}>
                    {selectedOrderDetails.items?.length || 0} items
                  </span>
                </h4>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 320, overflowY: 'auto', paddingRight: 4 }}>
                {(selectedOrderDetails.items || []).map((item, idx) => (
                  <div
                    key={idx}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 12,
                      padding: 12,
                      borderRadius: 10,
                      background: 'var(--bg-secondary)',
                      border: '1px solid var(--border)',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      {/* Product Thumbnail */}
                      <div style={{
                        width: 48,
                        height: 48,
                        borderRadius: 8,
                        overflow: 'hidden',
                        background: 'rgba(255,255,255,0.05)',
                        border: '1px solid var(--border)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}>
                        {item.image ? (
                          <img
                            src={item.image}
                            alt={item.name}
                            style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                            onError={(e) => { e.currentTarget.style.display = 'none'; }}
                          />
                        ) : (
                          <span style={{ fontSize: 20 }}>📦</span>
                        )}
                      </div>

                      {/* Name, Category, Unit, Brand */}
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <span style={{ fontWeight: 600, fontSize: 14, color: 'var(--text-primary)' }}>
                            {item.name}
                          </span>
                          {item.category && (
                            <span style={{
                              fontSize: 11,
                              padding: '2px 8px',
                              borderRadius: 4,
                              background: 'rgba(168, 85, 247, 0.25)',
                              color: 'var(--accent)',
                              fontWeight: 800,
                              border: '1px solid rgba(168, 85, 247, 0.4)'
                            }}>
                              🏷️ Category: {item.category}
                            </span>
                          )}
                          {item.unit && (
                            <span style={{ fontSize: 11, color: 'var(--text-muted)', background: 'rgba(255,255,255,0.08)', padding: '1px 5px', borderRadius: 4 }}>
                              ⚖️ {item.unit}
                            </span>
                          )}
                          {item.brand && (
                            <span style={{ fontSize: 11, color: 'var(--info)' }}>
                              🏷️ {item.brand}
                            </span>
                          )}
                        </div>

                        <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                          Price: ₹{item.price} each × <strong>{item.quantity} qty</strong>
                        </div>
                      </div>
                    </div>

                    {/* Item Total */}
                    <div style={{ textAlign: 'right', flexShrink: 0 }}>
                      <div style={{ fontSize: 15, fontWeight: 700, color: '#22c55e' }}>
                        ₹{item.price * item.quantity}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Bill Summary / Invoice Breakdown */}
            <div style={{
              background: 'var(--bg-secondary)',
              border: '1px solid var(--border)',
              borderRadius: 12,
              padding: 14,
              marginBottom: 20,
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: 'var(--text-secondary)', marginBottom: 6 }}>
                <span>Subtotal (Items Total):</span>
                <span>₹{selectedOrderDetails.subtotal || selectedOrderDetails.items.reduce((s, i) => s + i.price * i.quantity, 0)}</span>
              </div>
              {selectedOrderDetails.deliveryFee !== undefined && selectedOrderDetails.deliveryFee > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: 'var(--text-secondary)', marginBottom: 6 }}>
                  <span>Delivery Fee:</span>
                  <span>₹{selectedOrderDetails.deliveryFee}</span>
                </div>
              )}
              {selectedOrderDetails.gstAmount !== undefined && selectedOrderDetails.gstAmount > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: 'var(--text-secondary)', marginBottom: 6 }}>
                  <span>GST / Taxes:</span>
                  <span>₹{selectedOrderDetails.gstAmount}</span>
                </div>
              )}
              {selectedOrderDetails.handlingFee !== undefined && selectedOrderDetails.handlingFee > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: 'var(--text-secondary)', marginBottom: 6 }}>
                  <span>Handling Fee:</span>
                  <span>₹{selectedOrderDetails.handlingFee}</span>
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 16, fontWeight: 800, color: '#fff', borderTop: '1px solid var(--border)', paddingTop: 10, marginTop: 4 }}>
                <span>Grand Total:</span>
                <span style={{ color: 'var(--accent)' }}>₹{selectedOrderDetails.totalAmount}</span>
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 6 }}>
                Payment Method: <strong>{selectedOrderDetails.paymentMethod || 'Cash on Delivery (COD)'}</strong>
              </div>
            </div>

            {/* Modal Footer Controls */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Status:</span>
                <select
                  className="form-input"
                  value={selectedOrderDetails.status}
                  disabled={updating === selectedOrderDetails._id}
                  onChange={(e) => {
                    handleStatusChange(selectedOrderDetails._id, e.target.value);
                    setSelectedOrderDetails(prev => prev ? { ...prev, status: e.target.value } : null);
                  }}
                  style={{ padding: '6px 12px', fontSize: 12 }}
                >
                  {STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => handleShare(selectedOrderDetails)}
                  style={{ display: 'flex', alignItems: 'center', gap: 6 }}
                >
                  📤 Share Order
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => setSelectedOrderDetails(null)}
                >
                  Done
                </button>
              </div>
            </div>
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
