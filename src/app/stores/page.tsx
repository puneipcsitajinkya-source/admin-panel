'use client';
import { useEffect, useState } from 'react';
import { getStores, createStore, updateStore, deleteStore } from '@/services/api';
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

export default function StoresPage() {
  const [stores, setStores] = useState<Store[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [editingStoreId, setEditingStoreId] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [deleteConfirmStore, setDeleteConfirmStore] = useState<{ id: string; name: string } | null>(null);

  const [form, setForm] = useState({
    name: '',
    address: '',
    latitude: '',
    longitude: '',
    deliveryRadius: '10',
    isActive: true,
  });

  const load = () => {
    setLoading(true);
    getStores()
      .then((res) => {
        setStores(res.data);
      })
      .catch((err) => {
        console.error(err);
        setToast({ message: 'Failed to load stores', type: 'error' });
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('auth_user');
      if (stored) {
        const parsed = JSON.parse(stored);
        setCurrentUser(parsed);
        if (parsed.role !== 'superadmin') {
          window.location.href = '/';
          return;
        }
      }
    }
    load();
  }, []);

  const resetForm = () => {
    setForm({ name: '', address: '', latitude: '', longitude: '', deliveryRadius: '10', isActive: true });
    setEditingStoreId(null);
  };

  const handleStartEdit = (store: Store) => {
    setEditingStoreId(store._id);
    setForm({
      name: store.name,
      address: store.address,
      latitude: String(store.latitude),
      longitude: String(store.longitude),
      deliveryRadius: String(store.deliveryRadius),
      isActive: store.isActive,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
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

      if (editingStoreId) {
        await updateStore(editingStoreId, payload);
        setToast({ message: '✅ Store updated successfully!', type: 'success' });
      } else {
        await createStore(payload);
        setToast({ message: '✅ Store created successfully!', type: 'success' });
      }
      resetForm();
      load();
    } catch (err: any) {
      const errMsg = err?.response?.data?.message || 'Failed to save store';
      setToast({ message: errMsg, type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteConfirmStore) return;
    const { id, name } = deleteConfirmStore;
    setDeleteConfirmStore(null);
    try {
      await deleteStore(id);
      setToast({ message: `✅ Deleted store "${name}"`, type: 'success' });
      load();
    } catch {
      setToast({ message: 'Failed to delete store', type: 'error' });
    }
  };

  if (!currentUser || currentUser.role !== 'superadmin') {
    return <div className="loading-spinner"><div className="spinner" /></div>;
  }

  return (
    <>
      <div className="topbar">
        <div className="topbar-title">🏪 Serviceable Stores</div>
      </div>

      <div className="page-content" style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 24, padding: 24 }}>
        {/* Left Form card */}
        <div className="card" style={{ height: 'fit-content' }}>
          <div className="card-header">
            <div className="card-title">{editingStoreId ? '✏️ Edit Store' : '➕ Create Store'}</div>
          </div>
          <div className="card-body">
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label className="form-label">Store Name *</label>
                <input
                  className="form-input"
                  placeholder="e.g. Main Market Hub"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Address *</label>
                <textarea
                  className="form-input form-textarea"
                  placeholder="Street name, City Center..."
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  required
                  style={{ minHeight: 80 }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="form-group">
                  <label className="form-label">Latitude *</label>
                  <input
                    className="form-input"
                    type="number"
                    step="0.000001"
                    placeholder="e.g. 21.1458"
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
                    placeholder="e.g. 79.0882"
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
                  Active (Serving Customer Orders)
                </label>
              </div>

              <div style={{ display: 'flex', gap: 12, marginTop: 24 }}>
                <button className="btn btn-primary" type="submit" disabled={saving} style={{ flex: 1 }}>
                  {saving ? 'Saving...' : editingStoreId ? 'Save Changes' : 'Create Store'}
                </button>
                {editingStoreId && (
                  <button className="btn btn-secondary" type="button" onClick={resetForm}>
                    Cancel
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>

        {/* Right list card */}
        <div className="card">
          <div className="card-header">
            <div className="card-title">All Serviceable Locations & Stores</div>
          </div>
          <div className="card-body" style={{ padding: 0 }}>
            {loading ? (
              <div className="loading-spinner" style={{ minHeight: 200 }}><div className="spinner" /></div>
            ) : stores.length === 0 ? (
              <div className="empty-state" style={{ padding: 40 }}>No stores configured yet.</div>
            ) : (
              <div className="table-wrapper">
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid var(--border)', background: 'rgba(255, 255, 255, 0.02)' }}>
                      <th style={{ padding: '16px 20px', color: 'var(--text-secondary)' }}>Store Name</th>
                      <th style={{ padding: '16px 20px', color: 'var(--text-secondary)' }}>Address</th>
                      <th style={{ padding: '16px 20px', color: 'var(--text-secondary)' }}>Coordinates</th>
                      <th style={{ padding: '16px 20px', color: 'var(--text-secondary)' }}>Radius</th>
                      <th style={{ padding: '16px 20px', color: 'var(--text-secondary)' }}>Status</th>
                      <th style={{ padding: '16px 20px', color: 'var(--text-secondary)', textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stores.map((s) => (
                      <tr key={s._id} style={{ borderBottom: '1px solid var(--border)' }}>
                        <td style={{ padding: '16px 20px', fontWeight: 600 }}>{s.name}</td>
                        <td style={{ padding: '16px 20px', color: 'var(--text-secondary)', fontSize: 13, maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {s.address}
                        </td>
                        <td style={{ padding: '16px 20px', fontSize: 12, fontFamily: 'monospace', color: 'var(--text-muted)' }}>
                          {s.latitude}, {s.longitude}
                        </td>
                        <td style={{ padding: '16px 20px', fontWeight: 500 }}>{s.deliveryRadius} km</td>
                        <td style={{ padding: '16px 20px' }}>
                          <span style={{
                            padding: '4px 8px',
                            borderRadius: 6,
                            fontSize: 11,
                            fontWeight: 600,
                            background: s.isActive ? 'rgba(34, 197, 94, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                            color: s.isActive ? '#4ade80' : '#fca5a5'
                          }}>
                            {s.isActive ? 'ACTIVE' : 'INACTIVE'}
                          </span>
                        </td>
                        <td style={{ padding: '16px 20px', textAlign: 'right' }}>
                          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                            <button
                              className="btn btn-secondary"
                              onClick={() => handleStartEdit(s)}
                              style={{ padding: '6px 12px', fontSize: 12 }}
                            >
                              ✏️ Edit
                            </button>
                            <button
                              className="btn btn-secondary"
                              onClick={() => setDeleteConfirmStore({ id: s._id, name: s.name })}
                              style={{ padding: '6px 12px', fontSize: 12, color: 'var(--danger)', borderColor: 'rgba(239, 68, 68, 0.2)' }}
                            >
                              🗑️ Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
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

      {/* Delete Confirmation Modal */}
      {deleteConfirmStore && (
        <div className="modal-overlay">
          <div className="modal" style={{ maxWidth: '400px' }}>
            <div className="modal-header">
              <div className="modal-title">🗑️ Delete Store?</div>
              <button className="modal-close" onClick={() => setDeleteConfirmStore(null)}>✕</button>
            </div>
            <div className="modal-body">
              <p style={{ color: 'var(--text-muted)', marginBottom: 20, fontSize: 14, lineHeight: 1.5 }}>
                Are you sure you want to delete store <strong>{deleteConfirmStore.name}</strong>? This action cannot be undone and will affect associated users/products.
              </p>
              <div style={{ display: 'flex', gap: 12 }}>
                <button
                  className="btn btn-secondary"
                  onClick={() => setDeleteConfirmStore(null)}
                  style={{ flex: 1 }}
                >
                  Cancel
                </button>
                <button
                  className="btn btn-danger"
                  onClick={handleDeleteConfirm}
                  style={{ flex: 1 }}
                >
                  Delete Store
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
