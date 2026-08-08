'use client';
import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { getCategories, API_BASE, getStores } from '@/services/api';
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

interface Subcategory {
  _id: string;
  name: string;
  parentCategoryId: string;
  icon?: string;
  image?: string;
  images?: string[];
  sortOrder?: number;
  showOnApp?: boolean;
  store?: any;
}

export default function EditSubcategoryPage() {
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;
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
  const [fetching, setFetching] = useState(true);
  const [error, setError] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // 1. Resolve Auth user & stores
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('auth_user');
      if (stored) {
        try {
          const parsed = JSON.parse(stored);
          setUser(parsed);
          if (parsed.role === 'superadmin') {
            getStores().then((res) => setStores(res.data)).catch(console.error);
          }
        } catch (e) {
          console.error(e);
        }
      }
    }
  }, []);

  // 2. Load Subcategory details on mount
  useEffect(() => {
    const loadSubcategory = async () => {
      try {
        const response = await fetch(`${API_BASE}/subcategories/${id}`);
        if (!response.ok) throw new Error('Subcategory not found');
        const subcategory: any = await response.json();

        const parentCategoryId = typeof subcategory.parentCategoryId === 'string'
          ? subcategory.parentCategoryId
          : subcategory?.parentCategoryId?._id || '';

        const imagesList = subcategory.images && subcategory.images.length > 0 ? subcategory.images : (subcategory.image ? [subcategory.image] : ['']);
        const subcategoryStoreId = subcategory.store?._id || subcategory.store || '';

        setForm((prev) => ({
          ...prev,
          parentCategoryId,
          name: subcategory.name,
          icon: subcategory.icon || '',
          image: subcategory.image || '',
          images: imagesList,
          sortOrder: subcategory.sortOrder ? String(subcategory.sortOrder) : '',
          showOnApp: subcategory.showOnApp ?? true,
          store: subcategoryStoreId,
        }));
      } catch (err) {
        console.error(err);
        setError(true);
      } finally {
        setFetching(false);
      }
    };
    loadSubcategory();
  }, [id]);

  // 3. Fetch categories when user store or form.store changes
  useEffect(() => {
    if (user === null) return;
    const fetchStoreId = user.role === 'store_admin' ? (user.store?._id || user.store) : form.store;
    const qparams = fetchStoreId ? { store: fetchStoreId } : undefined;

    getCategories(qparams)
      .then((res) => {
        setCategories(res.data || []);
      })
      .catch((err) => {
        console.error('Failed to load categories:', err);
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
      const response = await fetch(`${API_BASE}/subcategories/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          parentCategoryId: form.parentCategoryId,
          name: form.name.trim(),
          icon: form.icon.trim() || undefined,
          image: filteredImages[0] || undefined,
          images: filteredImages,
          sortOrder: form.sortOrder ? Number(form.sortOrder) : undefined,
          showOnApp: form.showOnApp,
          store: form.store || undefined,
        }),
      });

      if (!response.ok) throw new Error('Failed to update');
      setToast({ message: 'Subcategory updated!', type: 'success' });
      setTimeout(() => router.push('/subcategories'), 1000);
    } catch {
      setToast({ message: 'Failed to update subcategory', type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <div className="topbar">
        <div className="topbar-title">Edit Subcategory</div>
        <button className="btn btn-secondary" onClick={() => router.back()}>← Back</button>
      </div>
      <div className="page-content">
        {fetching ? (
          <div className="loading-spinner" style={{ minHeight: 200 }}><div className="spinner" /></div>
        ) : error ? (
          <div className="card" style={{ maxWidth: 600, padding: '40px 20px', textAlign: 'center' }}>
            <span style={{ fontSize: 48, display: 'block', marginBottom: 16 }}>😕</span>
            <div className="card-title" style={{ fontSize: 20, marginBottom: 8, color: 'var(--text-primary)' }}>
              Subcategory Not Found
            </div>
            <p style={{ color: 'var(--text-muted)', marginBottom: 20, fontSize: 14 }}>
              The subcategory you are trying to edit does not exist or has been deleted.
            </p>
            <button className="btn btn-primary" onClick={() => router.push('/subcategories')} style={{ margin: '0 auto' }}>
              Back to Subcategories
            </button>
          </div>
        ) : (
          <div className="card" style={{ maxWidth: 600 }}>
            <div className="card-header">
              <div className="card-title">✏️ Edit Subcategory</div>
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
                      <option value="">Global Subcategory (All Stores)</option>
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
                        {cat.icon || '🏷️'} {cat.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Subcategory Name *</label>
                  <input
                    className="form-input"
                    type="text"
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
                    {loading ? 'Saving...' : '✅ Update Subcategory'}
                  </button>
                  <button type="button" className="btn btn-secondary" onClick={() => router.back()}>
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </>
  );
}
