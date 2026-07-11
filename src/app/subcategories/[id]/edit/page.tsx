'use client';
import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { getCategories, API_BASE } from '@/services/api';
import Toast from '@/components/Toast';

interface Category {
  _id: string;
  name: string;
  icon?: string;
}

interface Subcategory {
  _id: string;
  name: string;
  parentCategoryId: string;
  icon?: string;
  image?: string;
  sortOrder?: number;
  showOnApp?: boolean;
}

export default function EditSubcategoryPage() {
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;
  const [categories, setCategories] = useState<Category[]>([]);
  const [form, setForm] = useState({
    parentCategoryId: '',
    name: '',
    icon: '',
    image: '',
    sortOrder: '',
    showOnApp: true,
  });
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(true);
  const [error, setError] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  useEffect(() => {
    const loadData = async () => {
      try {
        const catRes = await getCategories();
        setCategories(catRes.data);

        // Fetch subcategory details by ID from the same-origin API proxy
        const response = await fetch(`${API_BASE}/subcategories/${id}`);
        if (!response.ok) throw new Error('Subcategory not found');
        const subcategory: any = await response.json();

        const parentCategoryId = typeof subcategory.parentCategoryId === 'string'
          ? subcategory.parentCategoryId
          : subcategory?.parentCategoryId?._id || '';

        setForm({
          parentCategoryId,
          name: subcategory.name,
          icon: subcategory.icon || '',
          image: subcategory.image || '',
          sortOrder: subcategory.sortOrder ? String(subcategory.sortOrder) : '',
          showOnApp: subcategory.showOnApp ?? true,
        });
      } catch (err) {
        console.error(err);
        setError(true);
      } finally {
        setFetching(false);
      }
    };
    loadData();
  }, [id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.parentCategoryId || !form.name.trim()) {
      setToast({ message: 'Category and Name are required', type: 'error' });
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${API_BASE}/subcategories/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          parentCategoryId: form.parentCategoryId,
          name: form.name.trim(),
          icon: form.icon.trim() || undefined,
          image: form.image.trim() || undefined,
          sortOrder: form.sortOrder ? Number(form.sortOrder) : undefined,
          showOnApp: form.showOnApp,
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
                  <label className="form-label">Image URL</label>
                  <input
                    className="form-input"
                    type="url"
                    placeholder="https://example.com/image.png"
                    value={form.image}
                    onChange={(e) => setForm({ ...form, image: e.target.value })}
                  />
                  <small style={{ color: 'var(--text-muted)', marginTop: 4, display: 'block' }}>
                    Optional image shown in mobile subcategory cards.
                  </small>
                  {form.image ? (
                    <div style={{ marginTop: 10 }}>
                      <img src={form.image} alt="preview" style={{ width: 100, height: 80, objectFit: 'cover', borderRadius: 12, border: '1px solid #e2e8f0' }} />
                    </div>
                  ) : null}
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
