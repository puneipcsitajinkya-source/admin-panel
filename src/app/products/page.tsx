'use client';
import { useEffect, useState, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { getProducts, deleteProduct, getCategories, getStores } from '@/services/api';
import Toast from '@/components/Toast';

interface Product {
  _id: string;
  name: {
    en: string;
    mr: string;
  };
  description: string;
  price: number;
  mrp: number;
  discount: number;
  unit: string;
  inStock: boolean;
  brand: string;
  image: string;
  category: string;
  store?: {
    _id: string;
    name: string;
  };
}

interface Category {
  _id: string;
  name: string;
  icon: string;
}

interface Store {
  _id: string;
  name: string;
}

export default function ProductsPage() {
  const router = useRouter();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [stores, setStores] = useState<Store[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [search, setSearch] = useState('');
  const [user, setUser] = useState<any>(null);
  const [selectedStoreId, setSelectedStoreId] = useState('');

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

  const load = useCallback((searchTerm: string = '', storeFilterId: string = '') => {
    setLoading(true);
    const queryParams: any = {};
    if (searchTerm) queryParams.search = searchTerm;
    if (storeFilterId) queryParams.store = storeFilterId;

    Promise.all([getProducts(queryParams), getCategories()])
      .then(([prodRes, catRes]) => {
        setProducts(prodRes.data);
        const seen = new Set<string>();
        const uniqueCats = (catRes.data || []).filter((cat: Category) => {
          const name = (cat.name || '').trim().toLowerCase();
          if (!name || seen.has(name)) return false;
          seen.add(name);
          return true;
        });
        setCategories(uniqueCats);
      })
      .catch((err) => {
        console.error(err);
        setToast({ message: 'Failed to load products or categories', type: 'error' });
      })
      .finally(() => setLoading(false));
  }, []);

  // Scroll to a specific product after returning from add/edit
  const scrollDoneRef = useRef(false);
  useEffect(() => {
    if (loading || products.length === 0) return;
    const targetId = sessionStorage.getItem('scrollToProductId');
    if (targetId && !scrollDoneRef.current) {
      scrollDoneRef.current = true;
      sessionStorage.removeItem('scrollToProductId');
      // Small delay to ensure DOM is rendered
      setTimeout(() => {
        const el = document.getElementById(`product-${targetId}`);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          // Add a brief highlight effect
          el.style.outline = '2px solid var(--primary)';
          el.style.outlineOffset = '4px';
          el.style.transition = 'outline-color 2s ease';
          setTimeout(() => {
            el.style.outlineColor = 'transparent';
          }, 2000);
        }
      }, 300);
    }
  }, [loading, products]);

  // 2. Fetch products when user context or selectedStoreId changes
  useEffect(() => {
    if (user === null) return;
    load(search, selectedStoreId);
  }, [user, selectedStoreId, load]);

  const handleSearch = () => {
    load(search, selectedStoreId);
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Delete "${name}"? This cannot be undone.`)) return;
    try {
      await deleteProduct(id);
      setToast({ message: `"${name}" deleted`, type: 'success' });
      load(search, selectedStoreId);
      router.refresh();
    } catch {
      setToast({ message: 'Failed to delete product', type: 'error' });
    }
  };

  const handleStoreChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    setSelectedStoreId(val);
    if (typeof window !== 'undefined') {
      localStorage.setItem('admin_selected_store', val);
    }
  };

  return (
    <>
      <div className="topbar" style={{ gap: 12, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flex: 1, minWidth: 220 }}>
          <div className="topbar-title">Products</div>
          <div style={{ display: 'flex', gap: 8, flex: 1, minWidth: 220 }}>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
              placeholder="Search products..."
              style={{ flex: 1, padding: '10px 12px', borderRadius: 10, border: '1px solid var(--border)', minWidth: 0, background: 'var(--bg-card)', color: '#ffffff' }}
            />
            <button className="btn btn-secondary" type="button" onClick={handleSearch}>
              Search
            </button>
            {search ? (
              <button
                className="btn btn-secondary"
                type="button"
                onClick={() => { setSearch(''); load('', selectedStoreId); }}
              >
                Clear
              </button>
            ) : null}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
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

          <button className="btn btn-primary" onClick={() => router.push('/products/add')}>➕ Add Product</button>
        </div>
      </div>

      <div className="page-content">
        {loading ? (
          <div className="loading-spinner"><div className="spinner" /></div>
        ) : products.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">📦</div>
            <div className="empty-state-text">No products yet. Add your first product!</div>
            <button className="btn btn-primary" style={{ marginTop: 16 }} onClick={() => router.push('/products/add')}>
              ➕ Add Product
            </button>
          </div>
        ) : (
          <div className="product-grid">
            {products.map((product) => (
              <div key={product._id} id={`product-${product._id}`} className="product-card">
                {product.image ? (
                  <img src={product.image} alt={product.name?.en} className="product-card-img" />
                ) : (
                  <div className="product-card-img-placeholder">📦</div>
                )}
                <div className="product-card-body">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div className="product-card-category">{product.category || 'General'}</div>
                    <span style={{
                      fontSize: 10,
                      fontWeight: 600,
                      padding: '2px 6px',
                      borderRadius: 4,
                      background: product.store ? 'rgba(59, 130, 246, 0.15)' : 'rgba(168, 85, 247, 0.15)',
                      color: product.store ? 'var(--info)' : 'var(--accent)'
                    }}>
                      {product.store?.name || 'GLOBAL'}
                    </span>
                  </div>
                  <div className="product-card-name">
                    {product.name ? `${product.name.en} (${product.name.mr})` : 'N/A'}
                  </div>
                  <div className="product-card-price">
                    ₹{product.price}
                    {product.mrp > product.price && (
                      <span style={{ fontSize: 12, textDecoration: 'line-through', color: 'var(--text-muted)', marginLeft: 8 }}>₹{product.mrp}</span>
                    )}
                  </div>
                  {!product.inStock && (
                    <div style={{ color: 'var(--danger)', fontSize: 12, fontWeight: 600, marginBottom: 8 }}>Out of Stock</div>
                  )}
                  {product.description && (
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 12, lineHeight: 1.4 }}>
                      {product.description.slice(0, 60)}{product.description.length > 60 ? '...' : ''}
                    </div>
                  )}
                  {product.image && (
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 10, wordBreak: 'break-all', lineHeight: 1.4 }}>
                      🔗 {product.image.slice(0, 50)}...
                    </div>
                  )}
                  <div className="product-card-actions">
                    <button
                      className="btn btn-secondary btn-sm"
                      style={{ flex: 1, justifyContent: 'center' }}
                      onClick={() => router.push(`/products/${product._id}/edit`)}
                    >
                      ✏️ Edit
                    </button>
                    <button
                      className="btn btn-danger btn-sm"
                      style={{ flex: 1, justifyContent: 'center' }}
                      onClick={() => handleDelete(product._id, product.name?.en || 'product')}
                    >
                      🗑️ Delete
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </>
  );
}
