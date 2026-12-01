'use client';
import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { createProduct, getCategories, getSubcategories, getStores } from '@/services/api';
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

export default function AddProductPage() {
  const router = useRouter();
  const [categories, setCategories] = useState<Category[]>([]);
  const [stores, setStores] = useState<Store[]>([]);
  const [user, setUser] = useState<any>(null);
  
  const [form, setForm] = useState({
    nameEn: '',
    nameMr: '',
    description: '',
    price: '',
    mrp: '',
    discount: '',
    unit: '1 pc',
    brand: '',
    inStock: true,
    category: '',
    subcategory: '',
    images: [''],
    store: '',
  });

  const [loading, setLoading] = useState(false);
  const isSubmittingRef = useRef(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [subcategories, setSubcategories] = useState<{ _id: string; name: string }[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState('');

  useEffect(() => {
    // 1. Resolve Auth user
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

    // 2. Fetch categories
    getCategories()
      .then((res) => {
        setCategories(res.data);
        if (res.data && res.data.length > 0) {
          const firstCategory = res.data[0];
          setForm((prev) => ({ ...prev, category: firstCategory.name }));
          setSelectedCategoryId(firstCategory._id);
          getSubcategories(firstCategory._id).then((sres) => setSubcategories(sres.data || [])).catch(() => {});
        }
      })
      .catch((err) => {
        console.error('Failed to load categories:', err);
      });
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    // Guard against rapid duplicate submissions (e.g. double click/tap)
    if (isSubmittingRef.current || loading) return;

    const enTrimmed = form.nameEn.trim();
    const mrTrimmed = form.nameMr.trim() || enTrimmed;

    if (!enTrimmed || !form.price) {
      setToast({ message: 'Product Name (English) and Price are required', type: 'error' });
      return;
    }
    if (!form.store) {
      setToast({ message: 'Store is required', type: 'error' });
      return;
    }

    isSubmittingRef.current = true;
    setLoading(true);

    const filteredImages = form.images.filter((img) => img.trim() !== '');
    try {
      const res = await createProduct({
        name: {
          en: enTrimmed,
          mr: mrTrimmed,
        },
        description: form.description.trim(),
        price: Number(form.price),
        mrp: Number(form.mrp) || Number(form.price),
        discount: Number(form.discount) || 0,
        category: form.category.trim(),
        subcategory: form.subcategory && form.subcategory.trim() !== '' ? form.subcategory.trim() : undefined,
        image: filteredImages[0] || undefined,
        images: filteredImages,
        unit: form.unit.trim() || '1 pc',
        brand: form.brand.trim(),
        inStock: form.inStock,
        store: form.store && form.store.trim() !== '' ? form.store.trim() : undefined,
      });
      const newId = res.data?._id || res.data?.data?._id;
      setToast({ message: 'Product added successfully!', type: 'success' });
      // Keep isSubmittingRef.current true during transition so duplicate requests cannot fire
      setTimeout(() => {
        if (newId) sessionStorage.setItem('scrollToProductId', newId);
        router.back();
        router.refresh();
      }, 800);
    } catch (err: any) {
      const rawMsg = err?.response?.data?.message;
      const errMsg = Array.isArray(rawMsg) ? rawMsg.join(', ') : (rawMsg || err?.message || 'Failed to add product');
      setToast({ message: errMsg, type: 'error' });
      isSubmittingRef.current = false;
      setLoading(false);
    }
  };

  return (
    <>
      <div className="topbar">
        <div className="topbar-title">Add Product</div>
        <button className="btn btn-secondary" onClick={() => router.back()}>← Back</button>
      </div>
      <div className="page-content">
        <div className="card" style={{ maxWidth: 600 }}>
          <div className="card-header">
            <div className="card-title">📦 New Product</div>
          </div>
          <div className="card-body">
            <form onSubmit={handleSubmit}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="form-group">
                  <label className="form-label">Product Name (English) *</label>
                  <input
                    className="form-input"
                    placeholder="e.g. Fresh Tomatoes"
                    value={form.nameEn}
                    onChange={(e) => setForm({ ...form, nameEn: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Product Name (Marathi)</label>
                  <input
                    className="form-input"
                    placeholder="e.g. ताजे टोमॅटो (optional)"
                    value={form.nameMr}
                    onChange={(e) => setForm({ ...form, nameMr: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Description</label>
                <textarea
                  className="form-input form-textarea"
                  placeholder="Short description of the product..."
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Price (₹) *</label>
                  <input
                    className="form-input"
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="e.g. 40"
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">MRP (₹)</label>
                  <input
                    className="form-input"
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="e.g. 50"
                    value={form.mrp}
                    onChange={(e) => setForm({ ...form, mrp: e.target.value })}
                  />
                </div>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Discount (%)</label>
                  <input
                    className="form-input"
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    placeholder="e.g. 10"
                    value={form.discount}
                    onChange={(e) => setForm({ ...form, discount: e.target.value })}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginTop: 12 }}>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Unit</label>
                  <input
                    className="form-input"
                    placeholder="e.g. 1 kg"
                    value={form.unit}
                    onChange={(e) => setForm({ ...form, unit: e.target.value })}
                  />
                </div>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Brand</label>
                  <input
                    className="form-input"
                    placeholder="e.g. Amul"
                    value={form.brand}
                    onChange={(e) => setForm({ ...form, brand: e.target.value })}
                  />
                </div>
              </div>

              {user?.role === 'superadmin' && (
                <div className="form-group" style={{ marginTop: 12 }}>
                  <label className="form-label">Assign Store *</label>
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

              {user?.role === 'store_admin' && (
                <div className="form-group" style={{ marginTop: 12 }}>
                  <label className="form-label">Assign Store</label>
                  <input
                    className="form-input"
                    value={user.store?.name || 'My Store'}
                    disabled
                    style={{ background: 'rgba(255, 255, 255, 0.05)', cursor: 'not-allowed' }}
                  />
                </div>
              )}

              <div className="form-group" style={{ marginTop: 12 }}>
                <label className="form-label">In Stock?</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '6px 0' }}>
                  <input
                    type="checkbox"
                    checked={form.inStock}
                    onChange={(e) => setForm({ ...form, inStock: e.target.checked })}
                    style={{ width: '18px', height: '18px', cursor: 'pointer' }}
                  />
                  <span style={{ fontSize: '14px', color: 'var(--text-primary)' }}>Yes, item is in stock</span>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Category</label>
                <select
                  className="form-input"
                  value={form.category}
                  onChange={(e) => {
                    const newCat = e.target.value;
                    const catObj = categories.find((c) => c.name === newCat);
                    setForm({ ...form, category: newCat, subcategory: '' });
                    setSelectedCategoryId(catObj?._id || '');
                    if (catObj?._id) {
                      getSubcategories(catObj._id)
                        .then((sres) => setSubcategories(sres.data || []))
                        .catch(() => setSubcategories([]));
                    } else {
                      setSubcategories([]);
                    }
                  }}
                  required
                >
                  <option value="" disabled>Select a category</option>
                  {categories.map((cat) => (
                    <option key={cat._id} value={cat.name}>
                      {cat.icon || '🏷️'} {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Subcategory (optional)</label>
                <select
                  className="form-input"
                  value={form.subcategory}
                  onChange={(e) => setForm({ ...form, subcategory: e.target.value })}
                >
                  <option value="">All / None</option>
                  {subcategories.map((s) => (
                    <option key={s._id} value={s._id}>{s.name}</option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Product Images</label>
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
                  style={{ alignSelf: 'flex-start', marginTop: 4 }}
                  onClick={() => setForm({ ...form, images: [...form.images, ''] })}
                >
                  ➕ Add Another Image URL
                </button>
                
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
              </div>

              <div style={{ display: 'flex', gap: 10, marginTop: 24 }}>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={loading}
                  style={{
                    flex: 1,
                    opacity: loading ? 0.7 : 1,
                    cursor: loading ? 'not-allowed' : 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 8,
                  }}
                >
                  {loading ? '⏳ Saving Product...' : '✅ Save Product'}
                </button>
                <button type="button" className="btn btn-secondary" disabled={loading} onClick={() => router.back()}>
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
