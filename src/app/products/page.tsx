'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { getProducts, deleteProduct, getCategories } from '@/services/api';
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
}

interface Category {
  _id: string;
  name: string;
  icon: string;
}

export default function ProductsPage() {
  const router = useRouter();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [search, setSearch] = useState('');

  const load = (searchTerm: string = '') => {
    setLoading(true);
    Promise.all([getProducts(searchTerm ? { search: searchTerm } : undefined), getCategories()])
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
  };

  useEffect(() => { load(); }, []);

  const handleSearch = () => {
    load(search);
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Delete "${name}"? This cannot be undone.`)) return;
    try {
      await deleteProduct(id);
      setToast({ message: `"${name}" deleted`, type: 'success' });
      load(search);
    } catch {
      setToast({ message: 'Failed to delete product', type: 'error' });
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
              style={{ flex: 1, padding: '10px 12px', borderRadius: 10, border: '1px solid var(--border)', minWidth: 0 }}
            />
            <button className="btn btn-secondary" type="button" onClick={handleSearch}>
              Search
            </button>
            {search ? (
              <button
                className="btn btn-secondary"
                type="button"
                onClick={() => { setSearch(''); load(); }}
              >
                Clear
              </button>
            ) : null}
          </div>
        </div>
        <button className="btn btn-primary" onClick={() => router.push('/products/add')}>➕ Add Product</button>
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
              <div key={product._id} className="product-card">
                {product.image ? (
                  <img src={product.image} alt={product.name?.en} className="product-card-img" />
                ) : (
                  <div className="product-card-img-placeholder">📦</div>
                )}
                <div className="product-card-body">
                  <div className="product-card-category">{product.category || 'General'}</div>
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
