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

const BATCH_SIZE = 24;

export default function ProductsPage() {
  const router = useRouter();
  const [products, setProducts] = useState<Product[]>([]);
  const [visibleCount, setVisibleCount] = useState(BATCH_SIZE);
  const [categories, setCategories] = useState<Category[]>([]);
  const [stores, setStores] = useState<Store[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [search, setSearch] = useState('');
  const [user, setUser] = useState<any>(null);
  const [selectedStoreId, setSelectedStoreId] = useState('');
  const observerRef = useRef<HTMLDivElement | null>(null);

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
    setVisibleCount(BATCH_SIZE);
    const queryParams: any = {};
    if (searchTerm) queryParams.search = searchTerm;
    if (storeFilterId) queryParams.store = storeFilterId;

    Promise.all([getProducts(queryParams), getCategories()])
      .then(([prodRes, catRes]) => {
        const rawProds: Product[] = prodRes.data || [];
        const seenIds = new Set<string>();
        const uniqueProds = rawProds.filter((p) => {
          if (!p || !p._id || seenIds.has(p._id)) return false;
          seenIds.add(p._id);
          return true;
        });
        setProducts(uniqueProds);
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
      const idx = products.findIndex((p) => p._id === targetId);
      if (idx >= 0 && idx >= visibleCount) {
        setVisibleCount(idx + 1);
      }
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
  }, [loading, products, visibleCount]);

  // Infinite scroll observer: automatically reveals more products when scrolling near bottom
  useEffect(() => {
    if (!observerRef.current || visibleCount >= products.length) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          setVisibleCount((prev) => Math.min(prev + BATCH_SIZE, products.length));
        }
      },
      { rootMargin: '300px' }
    );
    observer.observe(observerRef.current);
    return () => observer.disconnect();
  }, [visibleCount, products.length]);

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

  const displayedProducts = products.slice(0, visibleCount);

  return (
    <>
      <div className="topbar" style={{ display: 'flex', flexDirection: 'column', gap: 10, alignItems: 'stretch' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', gap: 10, flexWrap: 'wrap' }}>
          <div className="topbar-title">
            Products
            {products.length > 0 && (
              <span style={{ fontSize: 13, color: 'var(--text-muted)', fontWeight: 500, marginLeft: 6 }}>
                ({products.length})
              </span>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            {user?.role === 'superadmin' && (
              <select
                value={selectedStoreId}
                onChange={handleStoreChange}
                style={{
                  padding: '7px 10px',
                  borderRadius: 8,
                  border: '1px solid var(--border)',
                  background: 'var(--bg-card)',
                  color: '#ffffff',
                  outline: 'none',
                  fontSize: 12,
                  maxWidth: 160
                }}
              >
                {stores.map((s) => (
                  <option key={s._id} value={s._id}>{s.name}</option>
                ))}
              </select>
            )}

            {user?.role === 'store_admin' && (
              <span style={{
                padding: '6px 10px',
                borderRadius: 8,
                background: 'rgba(59, 130, 246, 0.15)',
                color: 'var(--info)',
                fontSize: 11,
                fontWeight: 600
              }}>
                🏪 {user.store?.name || 'My Store'}
              </span>
            )}

            <button className="btn btn-primary btn-sm" onClick={() => router.push('/products/add')}>
              ➕ Add Product
            </button>
          </div>
        </div>

        {/* Full-width Search Bar Row */}
        <div style={{ display: 'flex', gap: 8, width: '100%' }}>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
            placeholder="Search products by name or brand..."
            style={{
              flex: 1,
              padding: '8px 12px',
              borderRadius: 8,
              border: '1px solid var(--border)',
              minWidth: 0,
              background: 'var(--bg-card)',
              color: '#ffffff',
              fontSize: 14
            }}
          />
          <button className="btn btn-secondary btn-sm" type="button" onClick={handleSearch} style={{ padding: '0 14px' }}>
            🔍
          </button>
          {search ? (
            <button
              className="btn btn-secondary btn-sm"
              type="button"
              onClick={() => { setSearch(''); load('', selectedStoreId); }}
              style={{ padding: '0 12px' }}
            >
              ✕
            </button>
          ) : null}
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
          <>
            <div className="product-grid">
              {displayedProducts.map((product) => (
                <div key={product._id} id={`product-${product._id}`} className="product-card">
                  {product.image ? (
                    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
                      <img
                        src={product.image}
                        alt={product.name?.en || 'Product'}
                        className="product-card-img"
                        loading="lazy"
                        decoding="async"
                        onError={(e) => {
                          const img = e.currentTarget;
                          img.style.display = 'none';
                          const fallback = img.nextElementSibling as HTMLElement;
                          if (fallback) fallback.style.display = 'flex';
                        }}
                      />
                      <div className="product-card-img-placeholder" style={{ display: 'none' }}>📦</div>
                    </div>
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

            {/* Infinite Scroll trigger / Load More */}
            {visibleCount < products.length && (
              <div
                ref={observerRef}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '28px 0 16px',
                  gap: 10,
                }}
              >
                <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>
                  Showing {Math.min(visibleCount, products.length)} of {products.length} products
                </div>
                <button
                  className="btn btn-secondary btn-sm"
                  type="button"
                  onClick={() => setVisibleCount((prev) => Math.min(prev + BATCH_SIZE, products.length))}
                  style={{ padding: '8px 18px', borderRadius: 8, cursor: 'pointer' }}
                >
                  Load More ({products.length - visibleCount} remaining)
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </>
  );
}
