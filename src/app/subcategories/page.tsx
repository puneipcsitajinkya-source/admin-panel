'use client';
import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { getSubcategories, getCategories, deleteSubcategory, getStores } from '@/services/api';
import Toast from '@/components/Toast';

interface Subcategory {
  _id: string;
  name: string;
  parentCategoryId: string;
  icon?: string;
  image?: string;
  images?: string[];
  sortOrder?: number;
  showOnApp?: boolean;
}

interface Category {
  _id: string;
  name: string;
  icon?: string;
}

interface Store {
  _id: string;
  name: string;
}

export default function SubcategoriesPage() {
  const router = useRouter();
  const [subcategories, setSubcategories] = useState<Subcategory[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [stores, setStores] = useState<Store[]>([]);
  const [user, setUser] = useState<any>(null);
  const [selectedStoreId, setSelectedStoreId] = useState('');
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  const normalizeParentCategoryId = (value: unknown) => {
    if (!value) return '';
    if (typeof value === 'string') return value;
    if (typeof value === 'object' && value !== null && '_id' in value && typeof (value as { _id?: unknown })._id === 'string') {
      return (value as { _id: string })._id;
    }
    return '';
  };

  const normalizeSubcategories = (value: unknown) => {
    if (Array.isArray(value)) return value;
    if (value && typeof value === 'object') {
      const candidate = value as Record<string, unknown>;
      if (Array.isArray(candidate.data)) return candidate.data;
      if (Array.isArray(candidate.value)) return candidate.value;
    }
    return [];
  };

  const load = useCallback((storeFilterId: string = '') => {
    setLoading(true);
    const params = storeFilterId ? { store: storeFilterId } : undefined;
    Promise.all([getCategories(params), getSubcategories(undefined, storeFilterId)])
      .then(([catRes, subRes]) => {
        setCategories(catRes.data || []);
        const normalizedSubcategories = normalizeSubcategories(subRes.data);
        setSubcategories(normalizedSubcategories as Subcategory[]);
        if (catRes.data && catRes.data.length > 0) {
          const exists = catRes.data.some((c: any) => c._id === selectedCategory);
          if (!exists) {
            setSelectedCategory(catRes.data[0]._id);
          }
        } else {
          setSelectedCategory('');
        }
      })
      .catch((err) => {
        console.error('Failed to load data:', err);
        setToast({ message: 'Failed to load subcategories', type: 'error' });
      })
      .finally(() => setLoading(false));
  }, [selectedCategory]);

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

  // 2. Fetch categories/subcategories on change of selectedStoreId
  useEffect(() => {
    if (user === null) return;
    load(selectedStoreId);
  }, [user, selectedStoreId]);

  const filteredSubcategories = selectedCategory
    ? subcategories.filter((sub) => normalizeParentCategoryId(sub.parentCategoryId) === selectedCategory)
    : subcategories;

  const getCategoryName = (categoryId: string) => {
    if (!categoryId) return 'All Categories';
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
        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          {user?.role === 'superadmin' && (
            <select
              className="form-input"
              style={{ width: 220, margin: 0 }}
              value={selectedStoreId}
              onChange={(e) => {
                setSelectedStoreId(e.target.value);
                if (typeof window !== 'undefined') {
                  localStorage.setItem('admin_selected_store', e.target.value);
                }
              }}
            >
              {stores.map((s) => (
                <option key={s._id} value={s._id}>{s.name}</option>
              ))}
            </select>
          )}
          <button className="btn btn-primary" onClick={() => router.push('/subcategories/add')}>
            ➕ Add Subcategory
          </button>
        </div>
      </div>
      <div className="page-content">
        {loading ? (
          <div className="loading-spinner" style={{ minHeight: 200 }}>
            <div className="spinner" />
          </div>
        ) : (
          <>
            <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap' }}>
              <div style={{ minWidth: 220, flexShrink: 0 }}>
                <div style={{ marginBottom: 12, fontSize: 14, fontWeight: 700, color: '#0f172a' }}>
                  Categories
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedCategory('')}
                  style={{
                    width: '100%', textAlign: 'left', padding: '10px 14px', marginBottom: 10,
                    borderRadius: 14, border: '1px solid #e2e8f0', backgroundColor: !selectedCategory ? '#a855f7' : '#f8fafc',
                    color: !selectedCategory ? '#ffffff' : '#0f172a', cursor: 'pointer'
                  }}
                >
                  All Categories
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat._id}
                    type="button"
                    onClick={() => setSelectedCategory(cat._id)}
                    style={{
                      width: '100%', textAlign: 'left', padding: '10px 14px', marginBottom: 8,
                      borderRadius: 14, border: '1px solid #e2e8f0',
                      backgroundColor: selectedCategory === cat._id ? '#a855f7' : '#f8fafc',
                      color: selectedCategory === cat._id ? '#ffffff' : '#0f172a',
                      cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8,
                    }}
                  >
                    <span>{cat.icon || '🏷️'}</span>
                    <span>{cat.name}</span>
                  </button>
                ))}
              </div>

              <div style={{ flex: 1, minWidth: 0 }}>
                {filteredSubcategories.length > 0 ? (
                  <div className="card">
                    <div className="card-header">
                      <div className="card-title">
                        📑 {getCategoryName(selectedCategory)} ({filteredSubcategories.length})
                      </div>
                    </div>
                    <div style={{ padding: 16 }}>
                      <div
                        style={{
                          display: 'grid',
                          gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
                          gap: 16,
                        }}
                      >
                        {filteredSubcategories.map((sub) => (
                          <div
                            key={sub._id}
                            className="card"
                            style={{
                              padding: 16,
                              borderRadius: 18,
                              border: '1px solid #e2e8f0',
                              backgroundColor: '#ffffff',
                              display: 'flex',
                              flexDirection: 'column',
                              justifyContent: 'space-between',
                              minHeight: 190,
                            }}
                          >
                            <div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
                                {sub.image ? (
                                  <img
                                    src={sub.image}
                                    alt={sub.name}
                                    style={{ width: 44, height: 44, borderRadius: 14, objectFit: 'cover', backgroundColor: '#ecebff' }}
                                  />
                                ) : (
                                  <div
                                    style={{
                                      width: 44,
                                      height: 44,
                                      borderRadius: 14,
                                      backgroundColor: '#ede9fe',
                                      display: 'grid',
                                      placeItems: 'center',
                                      fontSize: 22,
                                    }}
                                  >
                                    {sub.icon || '🏷️'}
                                  </div>
                                )}
                                <div style={{ minWidth: 0 }}>
                                  <div style={{ fontSize: 16, fontWeight: 700, color: '#0f172a', marginBottom: 4 }}>
                                    {sub.name}
                                  </div>
                                  <div style={{ fontSize: 13, color: '#64748b' }}>
                                    {getCategoryName(sub.parentCategoryId)}
                                  </div>
                                </div>
                              </div>
                              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
                                <span
                                  style={{
                                    fontSize: 12,
                                    color: '#475569',
                                    backgroundColor: '#f8fafc',
                                    padding: '6px 10px',
                                    borderRadius: 999,
                                  }}
                                >
                                  {sub.showOnApp ? 'Visible' : 'Hidden'}
                                </span>
                                <span
                                  style={{
                                    fontSize: 12,
                                    color: '#475569',
                                    backgroundColor: '#f8fafc',
                                    padding: '6px 10px',
                                    borderRadius: 999,
                                  }}
                                >
                                  Sort {sub.sortOrder ?? '-'}
                                </span>
                              </div>
                            </div>
                            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                              <button
                                className="btn btn-sm btn-primary"
                                onClick={() => router.push(`/subcategories/${sub._id}/edit`)}
                                style={{ flex: 1, minWidth: 100 }}
                              >
                                Edit
                              </button>
                              <button
                                className="btn btn-sm btn-secondary"
                                onClick={() => setDeleteConfirm(sub._id)}
                                style={{ flex: 1, minWidth: 100 }}
                              >
                                Delete
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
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
              </div>
            </div>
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
