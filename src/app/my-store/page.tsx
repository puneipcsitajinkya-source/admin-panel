'use client';
import { useEffect, useState } from 'react';
import { getStore, updateStore } from '@/services/api';
import Toast from '@/components/Toast';

interface Store {
  _id: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  deliveryRadius: number;
  isActive: boolean;
}

export default function MyStorePage() {
  const [store, setStore] = useState<Store | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [currentUser, setCurrentUser] = useState<any>(null);

  const [form, setForm] = useState({
    name: '',
    address: '',
    latitude: '',
    longitude: '',
    deliveryRadius: '',
    isActive: true,
  });

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('auth_user');
      if (stored) {
        const parsed = JSON.parse(stored);
        setCurrentUser(parsed);
        if (parsed.role !== 'store_admin') {
          window.location.href = '/';
          return;
        }

        const storeId = parsed.store?._id || parsed.store;
        if (!storeId) {
          setToast({ message: 'No store assigned to this account', type: 'error' });
          setLoading(false);
          return;
        }

        getStore(storeId)
          .then((res) => {
            const s = res.data;
            setStore(s);
            setForm({
              name: s.name,
              address: s.address,
              latitude: String(s.latitude),
              longitude: String(s.longitude),
              deliveryRadius: String(s.deliveryRadius),
              isActive: s.isActive,
            });
          })
          .catch((err) => {
            console.error(err);
            setToast({ message: 'Failed to load store details', type: 'error' });
          })
          .finally(() => setLoading(false));
      }
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!store) return;
    if (!form.name.trim() || !form.address.trim() || !form.latitude || !form.longitude) {
      setToast({ message: 'Name, Address, Latitude, and Longitude are required', type: 'error' });
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        address: form.address.trim(),
        latitude: Number(form.latitude),
        longitude: Number(form.longitude),
        deliveryRadius: Number(form.deliveryRadius),
        isActive: form.isActive,
      };

      const res = await updateStore(store._id, payload);
      setStore(res.data);
      setToast({ message: '✅ Store profile updated successfully!', type: 'success' });
    } catch (err: any) {
      console.error(err);
      setToast({ message: 'Failed to update store details', type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="loading-spinner"><div className="spinner" /></div>;
  }

  if (!store) {
    return (
      <div className="page-content" style={{ padding: 24 }}>
        <div className="card" style={{ maxWidth: 600, padding: 40, textAlign: 'center' }}>
          <span style={{ fontSize: 48 }}>⚠️</span>
          <h2 style={{ marginTop: 16 }}>No Store Assigned</h2>
          <p style={{ color: 'var(--text-secondary)', marginTop: 8 }}>
            Please contact the Superadmin to associate a physical store location with your account.
          </p>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="topbar">
        <div className="topbar-title">🏪 My Store Profile</div>
      </div>

      <div className="page-content" style={{ padding: 24, display: 'flex', justifyContent: 'center' }}>
        <div className="card" style={{ width: '100%', maxWidth: 600 }}>
          <div className="card-header">
            <div className="card-title">✏️ Manage Store Details</div>
            <p style={{ color: 'var(--text-secondary)', fontSize: 13, marginTop: 4 }}>
              Update your physical store location and settings. These changes affect local deliveries.
            </p>
          </div>
          <div className="card-body">
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label className="form-label">Store Name *</label>
                <input
                  className="form-input"
                  placeholder="e.g. West End Delivery Center"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Address *</label>
                <textarea
                  className="form-input form-textarea"
                  placeholder="Street name, landmark..."
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  required
                  style={{ minHeight: 90 }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="form-group">
                  <label className="form-label">Latitude *</label>
                  <input
                    className="form-input"
                    type="number"
                    step="0.000001"
                    placeholder="e.g. 18.5204"
                    value={form.latitude}
                    onChange={(e) => setForm({ ...form, latitude: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Longitude *</label>
                  <input
                    className="form-input"
                    type="number"
                    step="0.000001"
                    placeholder="e.g. 73.8567"
                    value={form.longitude}
                    onChange={(e) => setForm({ ...form, longitude: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Delivery Radius (km) *</label>
                <input
                  className="form-input"
                  type="number"
                  placeholder="e.g. 10"
                  value={form.deliveryRadius}
                  onChange={(e) => setForm({ ...form, deliveryRadius: e.target.value })}
                  required
                />
              </div>

              <div className="form-group" style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 12 }}>
                <input
                  type="checkbox"
                  id="isActive"
                  checked={form.isActive}
                  onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                  style={{ width: 18, height: 18, accentColor: 'var(--accent)' }}
                />
                <label htmlFor="isActive" style={{ userSelect: 'none', fontWeight: 500, fontSize: 14 }}>
                  Store Online (Accepting orders)
                </label>
              </div>

              <button className="btn btn-primary" type="submit" disabled={saving} style={{ width: '100%', marginTop: 24, padding: 14 }}>
                {saving ? 'Saving changes...' : '💾 Save Profile Details'}
              </button>
            </form>
          </div>
        </div>
      </div>

      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}
    </>
  );
}
