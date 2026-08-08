'use client';
import { useEffect, useState, useCallback } from 'react';
import { getCategories, createCategory, deleteCategory, updateCategory, getStores } from '@/services/api';
import Toast from '@/components/Toast';

interface Category {
  _id: string;
  name: string;
  icon: string;
  image: string;
  images: string[];
  sortOrder: number;
  showOnApp: boolean;
  store?: {
    _id: string;
    name: string;
  } | string;
}

interface Store {
  _id: string;
  name: string;
}

export default function CategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [stores, setStores] = useState<Store[]>([]);
  const [user, setUser] = useState<any>(null);
  const [selectedStoreId, setSelectedStoreId] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [form, setForm] = useState<{
    name: string;
    icon: string;
    image: string;
    images: string[];
    sortOrder: number;
    showOnApp: boolean;
    store: string;
  }>({ name: '', icon: '🏷️', image: '', images: [''], sortOrder: 0, showOnApp: true, store: '' });
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const load = useCallback((storeFilterId: string = '') => {
    setLoading(true);
    const params = storeFilterId ? { store: storeFilterId } : undefined;
    getCategories(params)
      .then((res) => setCategories(res.data))
      .catch((err) => {
        console.error(err);
        setToast({ message: 'Failed to load categories', type: 'error' });
      })
      .finally(() => setLoading(false));
  }, []);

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
            setForm((prev) => ({ ...prev, store: storeId || '' }));
          } else if (parsed.role === 'superadmin') {
            getStores().then((res) => setStores(res.data)).catch(console.error);
          }
        } catch (e) {
          console.error(e);
        }
      }
    }
  }, []);

  // 2. Fetch categories on change of selectedStoreId
  useEffect(() => {
    if (user === null) return;
    load(selectedStoreId);
  }, [user, selectedStoreId, load]);

  const handleToggleShowOnApp = async (id: string, currentStatus: boolean) => {
    try {
      await updateCategory(id, { showOnApp: !currentStatus });
      setToast({ message: '✅ Category visibility updated!', type: 'success' });
      load(selectedStoreId);
    } catch (err: any) {
      console.error(err);
      setToast({ message: 'Failed to update category visibility', type: 'error' });
    }
  };

  const resetForm = () => {
    const defaultStore = user?.role === 'store_admin' ? (user.store?._id || user.store) : '';
    setForm({ name: '', icon: '🏷️', image: '', images: [''], sortOrder: 0, showOnApp: true, store: defaultStore || '' });
    setEditingCategoryId(null);
  };

  const handleStartEdit = (category: Category) => {
    setEditingCategoryId(category._id);
    const imagesList = category.images && category.images.length > 0 ? category.images : (category.image ? [category.image] : ['']);
    const categoryStoreId = typeof category.store === 'object' ? category.store?._id : category.store;
    setForm({
      name: category.name,
      icon: category.icon || '🏷️',
      image: category.image || '',
      images: imagesList,
      sortOrder: category.sortOrder || 0,
      showOnApp: category.showOnApp,
      store: categoryStoreId || '',
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setToast({ message: 'Category name is required', type: 'error' });
      return;
    }
    const filteredImages = form.images.filter((img) => img.trim() !== '');
    setSaving(true);
    try {
      const payload: any = {
        name: form.name.trim(),
        icon: form.icon,
        image: filteredImages[0] || '',
        images: filteredImages,
        sortOrder: Number(form.sortOrder),
        showOnApp: form.showOnApp,
        store: form.store || undefined,
      };
      if (editingCategoryId) {
        await updateCategory(editingCategoryId, payload);
        setToast({ message: '✅ Category updated successfully!', type: 'success' });
      } else {
        await createCategory(payload);
        setToast({ message: '✅ Category added successfully!', type: 'success' });
      }
      resetForm();
      load(selectedStoreId);
    } catch (err: any) {
      const errMsg = err?.response?.data?.message || (editingCategoryId ? 'Failed to update category' : 'Failed to create category');
      setToast({ message: errMsg, type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to delete category "${name}"?`)) return;
    try {
      await deleteCategory(id);
      setToast({ message: `✅ Deleted category "${name}"`, type: 'success' });
      load(selectedStoreId);
    } catch {
      setToast({ message: 'Failed to delete category', type: 'error' });
    }
  };

  return (
    <>
      <div className="topbar">
        <div className="topbar-title">🏷️ Categories</div>
      </div>

      <div className="page-content" style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 24 }}>
        {/* Left Side: Create Category Form */}
        <div className="card">
          <div className="card-header">
            <div className="card-title">{editingCategoryId ? '✏️ Edit Category' : '➕ Add New Category'}</div>
          </div>
          <div className="card-body">
            <form onSubmit={handleSubmit}>
              {user?.role === 'superadmin' && (
                <div className="form-group">
                  <label className="form-label">Store Association</label>
                  <select
                    className="form-input"
                    value={form.store}
                    onChange={(e) => setForm({ ...form, store: e.target.value })}
                  >
                    <option value="">Global Category (All Stores)</option>
                    {stores.map((s) => (
                      <option key={s._id} value={s._id}>{s.name}</option>
                    ))}
                  </select>
                </div>
              )}

              <div className="form-group">
                <label className="form-label">Category Name</label>
                <input
                  className="form-input"
                  placeholder="e.g. Clothing"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Icon / Emoji</label>
                <input
                  className="form-input"
                  type="text"
                  placeholder="e.g. 🏷️"
                  value={form.icon}
                  onChange={(e) => setForm({ ...form, icon: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Sort Order</label>
                <input
                  className="form-input"
                  type="number"
                  placeholder="e.g. 1"
                  value={form.sortOrder}
                  onChange={(e) => setForm({ ...form, sortOrder: Number(e.target.value) })}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Category Images</label>
                {form.images.map((imgUrl, index) => (
                  <div key={index} style={{ display: 'flex', gap: 10, marginBottom: 10, alignItems: 'center' }}>
                    <input
                      className="form-input"
                      type="url"
                      placeholder={`Image URL ${index + 1}`}
                      value={imgUrl}
                      onChange={(e) => {
                        const newImages = [...form.images];
                        newImages[index] = e.target.value;
                        setForm({ ...form, images: newImages });
                      }}
                    />
                    {form.images.length > 1 && (
                      <button
                        type="button"
                        className="btn btn-danger"
                        style={{ padding: '10px 14px' }}
                        onClick={() => {
                          const newImages = form.images.filter((_, idx) => idx !== index);
                          setForm({ ...form, images: newImages });
                        }}
                      >
                        🗑️
                      </button>
                    )}
                  </div>
                ))}
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ alignSelf: 'flex-start', marginTop: 4, display: 'block' }}
                  onClick={() => setForm({ ...form, images: [...form.images, ''] })}
                >
                  ➕ Add Another Image URL
                </button>
                
                {/* Previews */}
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 15 }}>
                  {form.images.map((imgUrl, index) => {
                    if (!imgUrl) return null;
                    return (
                      <div key={index} style={{ position: 'relative', width: 90, height: 90, borderRadius: 8, overflow: 'hidden', border: '1px solid var(--border)' }}>
                        <img
                          src={imgUrl}
                          alt={`preview-${index}`}
                          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                          onError={(e) => (e.currentTarget.style.display = 'none')}
                        />
                        <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, background: 'rgba(0,0,0,0.6)', color: '#fff', fontSize: 10, textAlign: 'center', padding: '2px 0' }}>
                          {index === 0 ? 'Main' : `#${index + 1}`}
                        </div>
                      </div>
                    );
                  })}
                </div>
                
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 6 }}>
                  💡 Paste any public image URL (e.g. from Unsplash).
                </div>
              </div>

              <div className="form-group" style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '16px 0' }}>
                <input
                  type="checkbox"
                  id="showOnApp"
                  checked={form.showOnApp}
                  onChange={(e) => setForm({ ...form, showOnApp: e.target.checked })}
                  style={{ width: 18, height: 18, cursor: 'pointer' }}
                />
                <label htmlFor="showOnApp" className="form-label" style={{ margin: 0, cursor: 'pointer' }}>
                  Show on App
                </label>
              </div>

              <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
                <button type="submit" className="btn btn-primary" style={{ flex: 1 }} disabled={saving}>
                  {saving ? (editingCategoryId ? 'Updating...' : 'Adding...') : (editingCategoryId ? '✅ Update Category' : '✅ Save Category')}
                </button>
                {editingCategoryId ? (
                  <button type="button" className="btn btn-secondary" onClick={resetForm}>
                    Cancel
                  </button>
                ) : null}
              </div>
            </form>
          </div>
        </div>

        {/* Right Side: Categories List */}
        <div className="card">
          <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div className="card-title">Existing Categories</div>
            {user?.role === 'superadmin' && (
              <select
                className="form-input"
                style={{ width: 220, margin: 0 }}
                value={selectedStoreId}
                onChange={(e) => setSelectedStoreId(e.target.value)}
              >
                <option value="">All Stores (Global)</option>
                {stores.map((s) => (
                  <option key={s._id} value={s._id}>{s.name}</option>
                ))}
              </select>
            )}
          </div>
          <div className="card-body" style={{ padding: 0 }}>
            {loading ? (
              <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}>
                <div className="spinner" />
              </div>
            ) : categories.length === 0 ? (
              <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>
                No categories found.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                {categories.map((c) => (
                  <div
                    key={c._id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '16px 20px',
                      borderBottom: '1px solid var(--border)',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        {c.image ? (
                          <img src={c.image} alt={c.name} style={{ width: 40, height: 40, borderRadius: 8, objectFit: 'cover' }} />
                        ) : (
                          <span style={{ fontSize: 24, width: 40, textAlign: 'center' }}>{c.icon}</span>
                        )}
                        <div>
                          <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{c.name}</div>
                          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                            ID: {c._id} &nbsp;|&nbsp; Sort Order: {c.sortOrder || 0}
                            {c.store && ` | Store: ${typeof c.store === 'object' ? c.store.name : c.store}`}
                          </div>
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <button
                          className="btn btn-secondary btn-sm"
                          onClick={() => handleStartEdit(c)}
                          style={{ padding: '6px 12px' }}
                        >
                          ✏️ Edit
                        </button>
                        <span
                          onClick={() => handleToggleShowOnApp(c._id, c.showOnApp)}
                          style={{
                            fontSize: 12,
                            padding: '4px 8px',
                            borderRadius: 4,
                            backgroundColor: c.showOnApp ? '#f0fdf4' : '#fef2f2',
                            color: c.showOnApp ? '#166534' : '#991b1b',
                            border: `1px solid ${c.showOnApp ? '#bbf7d0' : '#fecaca'}`,
                            cursor: 'pointer',
                            fontWeight: 600,
                          }}
                        >
                          {c.showOnApp ? '🟢 Visible on App' : '🔴 Hidden on App'}
                        </span>
                        <button
                          className="btn btn-danger btn-sm"
                          onClick={() => handleDelete(c._id, c.name)}
                          style={{ padding: '6px 12px' }}
                        >
                          🗑️ Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
      </>
    );
}
