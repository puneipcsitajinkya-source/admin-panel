'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createSubcategory, getCategories, getStores } from '@/services/api';
import Toast from '@/components/Toast';

interface Category {
  _id: string;
  name: string;
  icon?: string;
}

interface Store {
  _id: string;
  name: string;
}

export default function AddSubcategoryPage() {
  const router = useRouter();
  const [categories, setCategories] = useState<Category[]>([]);
  const [stores, setStores] = useState<Store[]>([]);
  const [user, setUser] = useState<any>(null);
  const [form, setForm] = useState<{
    parentCategoryId: string;
    name: string;
    icon: string;
    image: string;
    images: string[];
    sortOrder: string;
    showOnApp: boolean;
    store: string;
  }>({
    parentCategoryId: '',
    name: '',
    icon: '',
    image: '',
    images: [''],
    sortOrder: '',
    showOnApp: true,
    store: '',
  });
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // 1. Resolve Auth user & stores list
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('auth_user');
      if (stored) {
        try {
          const parsed = JSON.parse(stored);
          setUser(parsed);
          if (parsed.role === 'store_admin') {
            const storeId = parsed.store?._id || parsed.store;
            setForm((prev) => ({ ...prev, store: storeId || '' }));
          } else if (parsed.role === 'superadmin') {
            getStores().then((res) => {
              const storeList = res.data || [];
              setStores(storeList);
              const savedStore = localStorage.getItem('admin_selected_store');
              const defaultStore = (savedStore && storeList.some((s: any) => s._id === savedStore))
                ? savedStore
                : (storeList[0]?._id || '');
              setForm((prev) => ({ ...prev, store: prev.store || defaultStore }));
            }).catch(console.error);
          }
        } catch (e) {
          console.error(e);
        }
      }
    }
  }, []);

  // 2. Fetch categories when user store or form.store selection changes
  useEffect(() => {
    if (user === null) return;
    const fetchStoreId = user.role === 'store_admin' ? (user.store?._id || user.store) : form.store;
    const params = fetchStoreId ? { store: fetchStoreId } : undefined;
    
    getCategories(params)
      .then((res) => {
        setCategories(res.data || []);
        if (res.data && res.data.length > 0) {
          setForm((prev) => ({ ...prev, parentCategoryId: res.data[0]._id }));
        } else {
          setForm((prev) => ({ ...prev, parentCategoryId: '' }));
        }
      })
      .catch((err) => {
        console.error('Failed to load categories:', err);
        setToast({ message: 'Failed to load categories', type: 'error' });
      });
  }, [user, form.store]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.parentCategoryId || !form.name.trim()) {
      setToast({ message: 'Category and Name are required', type: 'error' });
      return;
    }
    const filteredImages = form.images.filter((img) => img.trim() !== '');
    setLoading(true);
    try {
      await createSubcategory({
        parentCategoryId: form.parentCategoryId,
        name: form.name.trim(),
        icon: form.icon.trim() || undefined,
        image: filteredImages[0] || undefined,
        images: filteredImages,
        sortOrder: form.sortOrder ? Number(form.sortOrder) : undefined,
        showOnApp: form.showOnApp,
        store: form.store || undefined,
      });
      setToast({ message: 'Subcategory created successfully!', type: 'success' });
      setTimeout(() => router.push('/subcategories'), 1000);
    } catch {
      setToast({ message: 'Failed to create subcategory', type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <div className="topbar">
        <div className="topbar-title">Add Subcategory</div>
        <button className="btn btn-secondary" onClick={() => router.back()}>← Back</button>
      </div>
      <div className="page-content">
        <div className="card" style={{ maxWidth: 600 }}>
          <div className="card-header">
            <div className="card-title">📑 New Subcategory</div>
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
                    required
                  >
                    {stores.map((s) => (
                      <option key={s._id} value={s._id}>{s.name}</option>
                    ))}
                  </select>
                </div>
              )}

              <div className="form-group">
                <label className="form-label">Parent Category *</label>
                <select
                  className="form-input"
                  value={form.parentCategoryId}
                  onChange={(e) => setForm({ ...form, parentCategoryId: e.target.value })}
                  required
                >
                  <option value="">Select a category</option>
                  {categories.map((cat) => (
                    <option key={cat._id} value={cat._id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Subcategory Name *</label>
                <input
                  className="form-input"
                  type="text"
                  placeholder="e.g. Fresh Vegetables, Dairy Products"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Icon (Emoji or text)</label>
                <input
                  className="form-input"
                  type="text"
                  placeholder="e.g. 🥬 or VEG"
                  value={form.icon}
                  onChange={(e) => setForm({ ...form, icon: e.target.value })}
                  maxLength={5}
                />
                <small style={{ color: 'var(--text-muted)', marginTop: 4, display: 'block' }}>
                  Leave empty to use text. Tip: Use emoji picker for better appearance.
                </small>
              </div>

              <div className="form-group">
                <label className="form-label">Subcategory Images</label>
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

              <div className="form-group">
                <label className="form-label">Sort Order</label>
                <input
                  className="form-input"
                  type="number"
                  placeholder="e.g. 1, 2, 3..."
                  value={form.sortOrder}
                  onChange={(e) => setForm({ ...form, sortOrder: e.target.value })}
                />
                <small style={{ color: 'var(--text-muted)', marginTop: 4, display: 'block' }}>
                  Lower number appears first. Leave empty for default order.
                </small>
              </div>

              <div className="form-group">
                <label style={{ display: 'flex', alignItems: 'center', cursor: 'pointer', gap: 8 }}>
                  <input
                    type="checkbox"
                    checked={form.showOnApp}
                    onChange={(e) => setForm({ ...form, showOnApp: e.target.checked })}
                    style={{ width: 18, height: 18, cursor: 'pointer' }}
                  />
                  <span className="form-label" style={{ margin: 0 }}>Show on Mobile App</span>
                </label>
              </div>

              <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
                <button type="submit" className="btn btn-primary" disabled={loading} style={{ flex: 1 }}>
                  {loading ? 'Creating...' : '✅ Create Subcategory'}
                </button>
                <button type="button" className="btn btn-secondary" onClick={() => router.back()}>
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </>
  );
}
