'use client';
import { useEffect, useState } from 'react';
import { getUsers, createUser, updateUser, deleteUser, getStores } from '@/services/api';
import Toast from '@/components/Toast';

interface User {
  _id: string;
  name: string;
  username: string;
  role: 'superadmin' | 'store_admin';
  store?: {
    _id: string;
    name: string;
  };
}

interface Store {
  _id: string;
  name: string;
}

export default function UsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [stores, setStores] = useState<Store[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<any>(null);

  const [form, setForm] = useState({
    name: '',
    username: '',
    password: '',
    role: 'store_admin' as 'superadmin' | 'store_admin',
    store: '',
  });

  const load = () => {
    setLoading(true);
    Promise.all([getUsers(), getStores()])
      .then(([usersRes, storesRes]) => {
        setUsers(usersRes.data);
        setStores(storesRes.data);
      })
      .catch((err) => {
        console.error(err);
        setToast({ message: 'Failed to load users or stores', type: 'error' });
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
    setForm({ name: '', username: '', password: '', role: 'store_admin', store: '' });
    setEditingUserId(null);
  };

  const handleStartEdit = (user: User) => {
    setEditingUserId(user._id);
    setForm({
      name: user.name,
      username: user.username,
      password: '', // Leave blank to preserve
      role: user.role,
      store: user.store?._id || '',
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.username.trim()) {
      setToast({ message: 'Name and Username are required', type: 'error' });
      return;
    }
    if (!editingUserId && !form.password) {
      setToast({ message: 'Password is required for new users', type: 'error' });
      return;
    }

    setSaving(true);
    try {
      const payload: any = {
        name: form.name.trim(),
        username: form.username.trim().toLowerCase(),
        role: form.role,
        store: form.role === 'store_admin' && form.store ? form.store : undefined,
      };
      if (form.password) {
        payload.password = form.password;
      }

      if (editingUserId) {
        await updateUser(editingUserId, payload);
        setToast({ message: '✅ User updated successfully!', type: 'success' });
      } else {
        await createUser(payload);
        setToast({ message: '✅ User created successfully!', type: 'success' });
      }
      resetForm();
      load();
    } catch (err: any) {
      const errMsg = err?.response?.data?.message || 'Failed to save user account';
      setToast({ message: errMsg, type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (currentUser?._id === id) {
      setToast({ message: 'You cannot delete your own account!', type: 'error' });
      return;
    }
    if (!confirm(`Are you sure you want to delete user "${name}"?`)) return;
    try {
      await deleteUser(id);
      setToast({ message: `✅ Deleted user "${name}"`, type: 'success' });
      load();
    } catch {
      setToast({ message: 'Failed to delete user', type: 'error' });
    }
  };

  if (!currentUser || currentUser.role !== 'superadmin') {
    return <div className="loading-spinner"><div className="spinner" /></div>;
  }

  return (
    <>
      <div className="topbar">
        <div className="topbar-title">👥 User Accounts</div>
      </div>

      <div className="page-content" style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 24, padding: 24 }}>
        {/* Left Form card */}
        <div className="card" style={{ height: 'fit-content' }}>
          <div className="card-header">
            <div className="card-title">{editingUserId ? '✏️ Edit Account' : '➕ Create Account'}</div>
          </div>
          <div className="card-body">
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label className="form-label">Full Name *</label>
                <input
                  className="form-input"
                  placeholder="e.g. John Doe"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Username *</label>
                <input
                  className="form-input"
                  placeholder="e.g. johndoe"
                  value={form.username}
                  onChange={(e) => setForm({ ...form, username: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Password {editingUserId && '(leave blank to keep)'}</label>
                <input
                  className="form-input"
                  type="password"
                  placeholder={editingUserId ? "••••••••" : "Password"}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  required={!editingUserId}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Role *</label>
                <select
                  className="form-input"
                  value={form.role}
                  onChange={(e) => setForm({ ...form, role: e.target.value as any })}
                  required
                >
                  <option value="store_admin">Store Admin</option>
                  <option value="superadmin">Super Admin</option>
                </select>
              </div>

              {form.role === 'store_admin' && (
                <div className="form-group">
                  <label className="form-label">Assigned Store *</label>
                  <select
                    className="form-input"
                    value={form.store}
                    onChange={(e) => setForm({ ...form, store: e.target.value })}
                    required={form.role === 'store_admin'}
                  >
                    <option value="">-- Choose a Store --</option>
                    {stores.map((store) => (
                      <option key={store._id} value={store._id}>{store.name}</option>
                    ))}
                  </select>
                </div>
              )}

              <div style={{ display: 'flex', gap: 12, marginTop: 24 }}>
                <button className="btn btn-primary" type="submit" disabled={saving} style={{ flex: 1 }}>
                  {saving ? 'Saving...' : editingUserId ? 'Save Changes' : 'Create Account'}
                </button>
                {editingUserId && (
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
            <div className="card-title">All Admin Accounts</div>
          </div>
          <div className="card-body" style={{ padding: 0 }}>
            {loading ? (
              <div className="loading-spinner" style={{ minHeight: 200 }}><div className="spinner" /></div>
            ) : users.length === 0 ? (
              <div className="empty-state" style={{ padding: 40 }}>No accounts found.</div>
            ) : (
              <div className="table-wrapper">
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid var(--border)', background: 'rgba(255, 255, 255, 0.02)' }}>
                      <th style={{ padding: '16px 20px', color: 'var(--text-secondary)' }}>Name</th>
                      <th style={{ padding: '16px 20px', color: 'var(--text-secondary)' }}>Username</th>
                      <th style={{ padding: '16px 20px', color: 'var(--text-secondary)' }}>Role</th>
                      <th style={{ padding: '16px 20px', color: 'var(--text-secondary)' }}>Assigned Store</th>
                      <th style={{ padding: '16px 20px', color: 'var(--text-secondary)', textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((u) => (
                      <tr key={u._id} style={{ borderBottom: '1px solid var(--border)' }}>
                        <td style={{ padding: '16px 20px', fontWeight: 600 }}>{u.name}</td>
                        <td style={{ padding: '16px 20px', fontFamily: 'monospace' }}>{u.username}</td>
                        <td style={{ padding: '16px 20px' }}>
                          <span style={{
                            padding: '4px 8px',
                            borderRadius: 6,
                            fontSize: 11,
                            fontWeight: 600,
                            background: u.role === 'superadmin' ? 'rgba(168, 85, 247, 0.15)' : 'rgba(59, 130, 246, 0.15)',
                            color: u.role === 'superadmin' ? 'var(--accent)' : 'var(--info)'
                          }}>
                            {u.role === 'superadmin' ? 'SUPERADMIN' : 'STORE ADMIN'}
                          </span>
                        </td>
                        <td style={{ padding: '16px 20px', color: 'var(--text-secondary)' }}>
                          {u.role === 'superadmin' ? '— All Stores —' : (u.store?.name || '⚠️ Unassigned')}
                        </td>
                        <td style={{ padding: '16px 20px', textAlign: 'right' }}>
                          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                            <button
                              className="btn btn-secondary"
                              onClick={() => handleStartEdit(u)}
                              style={{ padding: '6px 12px', fontSize: 12 }}
                            >
                              ✏️ Edit
                            </button>
                            <button
                              className="btn btn-secondary"
                              onClick={() => handleDelete(u._id, u.name)}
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
    </>
  );
}
