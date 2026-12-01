'use client';
import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { getProduct, updateProduct, getCategories, getSubcategories, getStores } from '@/services/api';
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

export default function EditProductPage() {
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;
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
    category: '',
    subcategory: '',
    images: [''],
    unit: '1 pc',
    brand: '',
    inStock: true,
    store: '',
  });

  const [subcategories, setSubcategories] = useState<{ _id: string; name: string }[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState('');
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(true);
  const [error, setError] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  useEffect(() => {
    // 1. Resolve Auth user
    let userRole = '';
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('auth_user');
      if (stored) {
        try {
          const parsed = JSON.parse(stored);
          setUser(parsed);
          userRole = parsed.role;
          if (parsed.role === 'superadmin') {
            getStores().then((res) => setStores(res.data)).catch(console.error);
          }
        } catch (e) {
          console.error(e);
        }
      }
    }

    // 2. Fetch product details and categories
    Promise.all([getProduct(id), getCategories()])
      .then(([prodRes, catRes]) => {
        const p = prodRes.data;
        setCategories(catRes.data);
        const selectedCategory = catRes.data.find((c: any) => c.name === (p.category || catRes.data[0]?.name)) || catRes.data[0];
        const imagesList = p.images && p.images.length > 0 ? p.images : (p.image ? [p.image] : ['']);
        
        const savedStore = typeof window !== 'undefined' ? localStorage.getItem('admin_selected_store') : '';
        const productStore = p.store?._id || p.store || savedStore || '';

        setForm({
          nameEn: p.name?.en || '',
          nameMr: p.name?.mr || '',
          description: p.description || '',
          price: String(p.price),
          mrp: p.mrp != null ? String(p.mrp) : '',
          discount: p.discount != null ? String(p.discount) : '',
          category: selectedCategory?.name || '',
          subcategory: p.subcategory || '',
          images: imagesList,
          unit: p.unit || '1 pc',
          brand: p.brand || '',
          inStock: p.inStock !== undefined ? p.inStock : true,
          store: productStore,
        });

        if (selectedCategory?._id) {
          setSelectedCategoryId(selectedCategory._id);
          getSubcategories(selectedCategory._id).then((sres) => setSubcategories(sres.data || [])).catch(() => setSubcategories([]));
        }
      })
      .catch((err) => {
        console.error(err);
        setError(true);
      })
      .finally(() => setFetching(false));
  }, [id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (!form.store) {
      setToast({ message: 'Store is required', type: 'error' });
      return;
    }

    const enTrimmed = form.nameEn.trim();
    const mrTrimmed = form.nameMr.trim() || enTrimmed;

    const filteredImages = form.images.filter((img) => img.trim() !== '');
      await updateProduct(id, {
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
      setToast({ message: 'Product updated!', type: 'success' });
      setTimeout(() => { sessionStorage.setItem('scrollToProductId', id); router.back(); router.refresh(); }, 1000);
    } catch {
      setToast({ message: 'Failed to update product', type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <div className="topbar">
        <div className="topbar-title">Edit Product</div>
        <button className="btn btn-secondary" onClick={() => router.back()}>← Back</button>
      </div>
      <div className="page-content">
        {fetching ? (
          <div className="loading-spinner" style={{ minHeight: 200 }}><div className="spinner" /></div>
        ) : error ? (
          <div className="card" style={{ maxWidth: 600, padding: '40px 20px', textAlign: 'center' }}>
            <span style={{ fontSize: 48, display: 'block', marginBottom: 16 }}>😕</span>
            <div className="card-title" style={{ fontSize: 20, marginBottom: 8, color: 'var(--text-primary)' }}>
              Product Not Found
            </div>
            <p style={{ color: 'var(--text-muted)', marginBottom: 20, fontSize: 14 }}>
              The product you are trying to edit does not exist or has been deleted.
            </p>
            <button className="btn btn-primary" onClick={() => router.push('/products')} style={{ margin: '0 auto' }}>
              Back to Products
            </button>
          </div>
        ) : (
          <div className="card" style={{ maxWidth: 600 }}>
            <div className="card-header">
              <div className="card-title">✏️ Edit Product</div>
            </div>
            <div className="card-body">
              <form onSubmit={handleSubmit}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <div className="form-group">
                    <label className="form-label">Product Name (English) *</label>
                    <input
                      className="form-input"
                      value={form.nameEn}
                      onChange={(e) => setForm({ ...form, nameEn: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Product Name (Marathi)</label>
                    <input
                      className="form-input"
                      placeholder="optional"
                      value={form.nameMr}
                      onChange={(e) => setForm({ ...form, nameMr: e.target.value })}
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Description</label>
                  <textarea
                    className="form-input form-textarea"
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
                    {form.category && !categories.some(c => c.name.toLowerCase() === form.category.toLowerCase()) && (
                      <option value={form.category}>
                        {form.category} (Not in category list)
                      </option>
                    )}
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
                  <button type="submit" className="btn btn-primary" disabled={loading} style={{ flex: 1 }}>
                    {loading ? 'Saving...' : '✅ Update Product'}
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
