'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { getSubcategories, getCategories, deleteSubcategory } from '@/services/api';
import Toast from '@/components/Toast';

interface Subcategory {
  _id: string;
  name: string;
  parentCategoryId: string;
  icon?: string;
  sortOrder?: number;
  showOnApp?: boolean;
}

interface Category {
  _id: string;
  name: string;
}

export default function SubcategoriesPage() {
  const router = useRouter();
  const [subcategories, setSubcategories] = useState<Subcategory[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([getCategories(), getSubcategories()])
      .then(([catRes, subRes]) => {
        setCategories(catRes.data);
        setSubcategories(subRes.data || []);
        if (catRes.data && catRes.data.length > 0) {
          setSelectedCategory(catRes.data[0]._id);
        }
      })
      .catch((err) => {
        console.error('Failed to load data:', err);
        setToast({ message: 'Failed to load subcategories', type: 'error' });
      })
      .finally(() => setLoading(false));
  }, []);

  const filteredSubcategories = selectedCategory
    ? subcategories.filter((sub) => sub.parentCategoryId === selectedCategory)
    : [];

  const getCategoryName = (categoryId: string) => {
    return categories.find((c) => c._id === categoryId)?.name || 'Unknown';
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteSubcategory(id);
      setSubcategories((prev) => prev.filter((s) => s._id !== id));
      setToast({ message: 'Subcategory deleted successfully!', type: 'success' });
      setDeleteConfirm(null);
    } catch {
      setToast({ message: 'Failed to delete subcategory', type: 'error' });
    }
  };

  return (
    <>
      <div className="topbar">
        <div className="topbar-title">Subcategories</div>
        <button className="btn btn-primary" onClick={() => router.push('/subcategories/add')}>
          ➕ Add Subcategory
        </button>
      </div>
      <div className="page-content">
        {loading ? (
          <div className="loading-spinner" style={{ minHeight: 200 }}><div className="spinner" /></div>
        ) : (
          <>
            <div style={{ marginBottom: 20 }}>
              <label className="form-label">Filter by Category</label>
              <select
                className="form-input"
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
              >
                <option value="">All Categories</option>
                {categories.map((cat) => (
                  <option key={cat._id} value={cat._id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            {filteredSubcategories.length > 0 ? (
              <div className="card">
                <div className="card-header">
                  <div className="card-title">
                    📑 {getCategoryName(selectedCategory)} ({filteredSubcategories.length})
                  </div>
                </div>
                <div style={{ overflowX: 'auto' }}>
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Name</th>
                        <th>Icon</th>
                        <th>Sort Order</th>
                        <th>Show on App</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredSubcategories.map((sub) => (
                        <tr key={sub._id}>
                          <td>{sub.name}</td>
                          <td>{sub.icon || '—'}</td>
                          <td>{sub.sortOrder || '—'}</td>
                          <td>
                            <span style={{ color: sub.showOnApp ? '#16a34a' : '#dc2626' }}>
                              {sub.showOnApp ? '✓ Yes' : '✗ No'}
                            </span>
                          </td>
                          <td>
                            <button
                              className="btn btn-sm btn-primary"
                              onClick={() => router.push(`/subcategories/${sub._id}/edit`)}
                            >
                              Edit
                            </button>
                            <button
                              className="btn btn-sm btn-secondary"
                              onClick={() => setDeleteConfirm(sub._id)}
                            >
                              Delete
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <div className="card" style={{ padding: '40px 20px', textAlign: 'center' }}>
                <span style={{ fontSize: 48, display: 'block', marginBottom: 16 }}>📑</span>
                <div className="card-title" style={{ fontSize: 18, marginBottom: 8 }}>
                  No Subcategories
                </div>
                <p style={{ color: 'var(--text-muted)', marginBottom: 20, fontSize: 14 }}>
                  {selectedCategory
                    ? 'No subcategories found for this category.'
                    : 'Select a category to view its subcategories.'}
                </p>
                <button
                  className="btn btn-primary"
                  onClick={() => router.push('/subcategories/add')}
                  style={{ margin: '0 auto' }}
                >
                  ➕ Create First Subcategory
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {deleteConfirm && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div className="card" style={{ maxWidth: 400, padding: 24 }}>
            <div style={{ fontSize: 24, marginBottom: 16 }}>⚠️</div>
            <div className="card-title" style={{ marginBottom: 8 }}>Delete Subcategory?</div>
            <p style={{ color: 'var(--text-muted)', marginBottom: 20, fontSize: 14 }}>
              This action cannot be undone. Products using this subcategory will not be affected.
            </p>
            <div style={{ display: 'flex', gap: 10 }}>
              <button
                className="btn btn-danger"
                onClick={() => handleDelete(deleteConfirm)}
                style={{ flex: 1 }}
              >
                Delete
              </button>
              <button
                className="btn btn-secondary"
                onClick={() => setDeleteConfirm(null)}
                style={{ flex: 1 }}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </>
  );
}
