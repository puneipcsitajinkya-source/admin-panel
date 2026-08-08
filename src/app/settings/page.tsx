'use client';
import { useEffect, useState } from 'react';
import { getSettings, getStores, updateSettings, updateUser } from '@/services/api';
import Toast from '@/components/Toast';

interface Banner {
  title?: string;
  subtitle?: string;
  badge?: string;
  image: string;
  link?: string;
  backgroundColor?: string;
}

export default function SettingsPage() {
  const [settings, setSettings] = useState({
    storeName: 'Blinkit Clone',
    deliveryTime: '10 mins',
    minOrderAmount: 0,
    deliveryFeeEnabled: false,
    deliveryFee: 0,
    gstEnabled: false,
    gstPercentage: 0,
    handlingFeeEnabled: false,
    handlingFee: 0,
    freeDeliveryThresholdEnabled: false,
    freeDeliveryThreshold: 0,
    contactNumber: '9239321112',
    defaultLanguage: 'en',
    checkoutDisabled: false,
    sliderImage1: 'https://images.unsplash.com/photo-1506617498300-38435a0950e8?w=800&q=80',
    sliderImage2: 'https://images.unsplash.com/photo-1588964895597-cfccd6e2dbf9?w=800&q=80',
    sliderImage3: 'https://images.unsplash.com/photo-1607349913338-fca6f7fc42d0?w=800&q=80',
    sliderTitle1: 'Upto 50% Off Today',
    sliderSubtitle1: 'Get amazing discounts on all premium groceries & daily essentials',
    sliderBadge1: 'BEST OFFER',
    sliderTitle2: 'Low Price Guaranteed',
    sliderSubtitle2: 'Unbeatable prices on fresh vegetables, milk, bread & eggs',
    sliderBadge2: 'LOWEST PRICE',
    sliderTitle3: 'Mega Savings Week',
    sliderSubtitle3: 'Save big on your monthly grocery list with super saver packs',
    sliderBadge3: 'SUPER VALUE',
    banners: [] as Banner[],
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [user, setUser] = useState<any>(null);
  const [stores, setStores] = useState<Store[]>([]);
  const [selectedStoreId, setSelectedStoreId] = useState('');

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordSaving, setPasswordSaving] = useState(false);

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPassword) {
      setToast({ message: 'Password cannot be empty', type: 'error' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setToast({ message: 'Passwords do not match', type: 'error' });
      return;
    }
    if (!user?._id) {
      setToast({ message: 'User session not found', type: 'error' });
      return;
    }

    setPasswordSaving(true);
    try {
      await updateUser(user._id, { password: newPassword });
      setToast({ message: '✅ Password updated successfully!', type: 'success' });
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      console.error(err);
      const errMsg = err?.response?.data?.message || 'Failed to update password';
      setToast({ message: errMsg, type: 'error' });
    } finally {
      setPasswordSaving(false);
    }
  };

  interface Store {
    _id: string;
    name: string;
  }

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
            getStores().then((res: any) => setStores(res.data)).catch(console.error);
          }
        } catch (e) {
          console.error(e);
        }
      }
    }
  }, []);

  // 2. Fetch settings when user context or selectedStoreId changes
  useEffect(() => {
    if (user === null) return;
    setLoading(true);
    const params = selectedStoreId ? { store: selectedStoreId } : undefined;

    getSettings(params)
      .then((res) => {
        setSettings({
          storeName: res.data.storeName || 'FirstMart',
          deliveryTime: res.data.deliveryTime || '10 mins',
          minOrderAmount: res.data.minOrderAmount || 0,
          deliveryFeeEnabled: res.data.deliveryFeeEnabled || false,
          deliveryFee: res.data.deliveryFee || 0,
          gstEnabled: res.data.gstEnabled || false,
          gstPercentage: res.data.gstPercentage || 0,
          handlingFeeEnabled: res.data.handlingFeeEnabled || false,
          handlingFee: res.data.handlingFee || 0,
          freeDeliveryThresholdEnabled: res.data.freeDeliveryThresholdEnabled || false,
          freeDeliveryThreshold: res.data.freeDeliveryThreshold || 0,
          contactNumber: res.data.contactNumber || '9239321112',
          defaultLanguage: res.data.defaultLanguage || 'en',
          checkoutDisabled: res.data.checkoutDisabled || false,
          sliderImage1: res.data.sliderImage1 || '',
          sliderImage2: res.data.sliderImage2 || '',
          sliderImage3: res.data.sliderImage3 || '',
          sliderTitle1: res.data.sliderTitle1 || '',
          sliderSubtitle1: res.data.sliderSubtitle1 || '',
          sliderBadge1: res.data.sliderBadge1 || '',
          sliderTitle2: res.data.sliderTitle2 || '',
          sliderSubtitle2: res.data.sliderSubtitle2 || '',
          sliderBadge2: res.data.sliderBadge2 || '',
          sliderTitle3: res.data.sliderTitle3 || '',
          sliderSubtitle3: res.data.sliderSubtitle3 || '',
          sliderBadge3: res.data.sliderBadge3 || '',
          banners: res.data.banners || [],
        });
      })
      .catch((err) => {
        console.error(err);
        setToast({ message: 'Failed to load settings', type: 'error' });
      })
      .finally(() => setLoading(false));
  }, [user, selectedStoreId]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const params = selectedStoreId ? { store: selectedStoreId } : undefined;
      await updateSettings(settings, params);
      setToast({ message: '✅ Settings updated successfully!', type: 'success' });
    } catch (err) {
      console.error(err);
      setToast({ message: 'Failed to update settings', type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className="topbar" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div className="topbar-title">⚙️ App Settings</div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {user?.role === 'superadmin' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 13, color: 'var(--text-secondary)', fontWeight: 500 }}>Store Settings:</span>
              <select
                value={selectedStoreId}
                onChange={(e) => setSelectedStoreId(e.target.value)}
                style={{
                  padding: '8px 12px',
                  borderRadius: 8,
                  border: '1px solid var(--border)',
                  background: 'var(--bg-card)',
                  color: '#ffffff',
                  outline: 'none',
                  fontSize: 13
                }}
              >
                <option value="">Global / Default Settings</option>
                {stores.map((s) => (
                  <option key={s._id} value={s._id}>{s.name}</option>
                ))}
              </select>
            </div>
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
        </div>
      </div>

      <div className="page-content">
        {loading ? (
          <div className="loading-spinner"><div className="spinner" /></div>
        ) : (
          <>
            <form onSubmit={handleSave} style={{ maxWidth: 650 }}>
            <div className="card" style={{ marginBottom: 24 }}>
              <div className="card-header">
                <div className="card-title">🏪 Store Information</div>
              </div>
              <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Store Name</label>
                  <input
                    type="text"
                    className="form-input"
                    value={settings.storeName}
                    onChange={(e) => setSettings({ ...settings, storeName: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Delivery Time (Displayed on App)</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g. 10 mins"
                    value={settings.deliveryTime}
                    onChange={(e) => setSettings({ ...settings, deliveryTime: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Minimum Order Amount (₹)</label>
                  <input
                    type="number"
                    className="form-input"
                    min="0"
                    value={settings.minOrderAmount}
                    onChange={(e) => setSettings({ ...settings, minOrderAmount: Number(e.target.value) })}
                    required
                  />
                </div>
              </div>
            </div>

            <div className="card" style={{ marginBottom: 24 }}>
              <div className="card-header">
                <div className="card-title">🚚 Delivery Fee Settings</div>
              </div>
              <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div>
                    <div style={{ fontWeight: 600, color: 'var(--text-primary)', marginBottom: 4 }}>Enable Delivery Fee</div>
                    <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>If enabled, a delivery charge will be added to checkout total.</div>
                  </div>
                  <label className="switch-container" style={{ position: 'relative', display: 'inline-block', width: 48, height: 24 }}>
                    <input
                      type="checkbox"
                      checked={settings.deliveryFeeEnabled}
                      onChange={(e) => setSettings({ ...settings, deliveryFeeEnabled: e.target.checked })}
                      style={{ opacity: 0, width: 0, height: 0 }}
                    />
                    <span className={`switch-slider ${settings.deliveryFeeEnabled ? 'active' : ''}`} />
                  </label>
                </div>

                {settings.deliveryFeeEnabled && (
                  <>
                    <div className="form-group" style={{ margin: 0 }}>
                      <label className="form-label">Delivery Fee Amount (₹)</label>
                      <input
                        type="number"
                        className="form-input"
                        min="0"
                        value={settings.deliveryFee}
                        onChange={(e) => setSettings({ ...settings, deliveryFee: Number(e.target.value) })}
                        required
                      />
                    </div>

                    <div style={{ borderTop: '1px solid var(--border)', paddingTop: 16, marginTop: 8 }} />

                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <div>
                        <div style={{ fontWeight: 600, color: 'var(--text-primary)', marginBottom: 4 }}>Enable Free Delivery Threshold</div>
                        <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>If enabled, delivery will be free when order total meets/exceeds threshold.</div>
                      </div>
                      <label className="switch-container" style={{ position: 'relative', display: 'inline-block', width: 48, height: 24 }}>
                        <input
                          type="checkbox"
                          checked={settings.freeDeliveryThresholdEnabled}
                          onChange={(e) => setSettings({ ...settings, freeDeliveryThresholdEnabled: e.target.checked })}
                          style={{ opacity: 0, width: 0, height: 0 }}
                        />
                        <span className={`switch-slider ${settings.freeDeliveryThresholdEnabled ? 'active' : ''}`} />
                      </label>
                    </div>

                    {settings.freeDeliveryThresholdEnabled && (
                      <div className="form-group" style={{ margin: 0 }}>
                        <label className="form-label">Free Delivery Threshold Amount (₹)</label>
                        <input
                          type="number"
                          className="form-input"
                          min="0"
                          value={settings.freeDeliveryThreshold}
                          onChange={(e) => setSettings({ ...settings, freeDeliveryThreshold: Number(e.target.value) })}
                          required
                        />
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>

            <div className="card" style={{ marginBottom: 24 }}>
              <div className="card-header">
                <div className="card-title">📊 GST (Tax) Settings</div>
              </div>
              <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div>
                    <div style={{ fontWeight: 600, color: 'var(--text-primary)', marginBottom: 4 }}>Enable GST</div>
                    <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>If enabled, GST will be calculated as a percentage of the subtotal.</div>
                  </div>
                  <label className="switch-container" style={{ position: 'relative', display: 'inline-block', width: 48, height: 24 }}>
                    <input
                      type="checkbox"
                      checked={settings.gstEnabled}
                      onChange={(e) => setSettings({ ...settings, gstEnabled: e.target.checked })}
                      style={{ opacity: 0, width: 0, height: 0 }}
                    />
                    <span className={`switch-slider ${settings.gstEnabled ? 'active' : ''}`} />
                  </label>
                </div>

                {settings.gstEnabled && (
                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label">GST Percentage (%)</label>
                    <input
                      type="number"
                      className="form-input"
                      min="0"
                      max="100"
                      step="0.1"
                      value={settings.gstPercentage}
                      onChange={(e) => setSettings({ ...settings, gstPercentage: Number(e.target.value) })}
                      required
                    />
                  </div>
                )}
              </div>
            </div>

            <div className="card" style={{ marginBottom: 24 }}>
              <div className="card-header">
                <div className="card-title">💼 Handling Charges Settings</div>
              </div>
              <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div>
                    <div style={{ fontWeight: 600, color: 'var(--text-primary)', marginBottom: 4 }}>Enable Handling Charges</div>
                    <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>If enabled, a fixed handling fee will be added to the order.</div>
                  </div>
                  <label className="switch-container" style={{ position: 'relative', display: 'inline-block', width: 48, height: 24 }}>
                    <input
                      type="checkbox"
                      checked={settings.handlingFeeEnabled}
                      onChange={(e) => setSettings({ ...settings, handlingFeeEnabled: e.target.checked })}
                      style={{ opacity: 0, width: 0, height: 0 }}
                    />
                    <span className={`switch-slider ${settings.handlingFeeEnabled ? 'active' : ''}`} />
                  </label>
                </div>

                {settings.handlingFeeEnabled && (
                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label">Handling Fee Amount (₹)</label>
                    <input
                      type="number"
                      className="form-input"
                      min="0"
                      value={settings.handlingFee}
                      onChange={(e) => setSettings({ ...settings, handlingFee: Number(e.target.value) })}
                      required
                    />
                  </div>
                )}
              </div>
            </div>

            <div className="card" style={{ marginBottom: 24 }}>
              <div className="card-header">
                <div className="card-title">🛑 Order / Checkout Control</div>
              </div>
              <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div>
                    <div style={{ fontWeight: 600, color: 'var(--text-primary)', marginBottom: 4 }}>Disable Checkout / Orders</div>
                    <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>Turn this on to stop users from placing new orders from the app.</div>
                  </div>
                  <label className="switch-container" style={{ position: 'relative', display: 'inline-block', width: 48, height: 24 }}>
                    <input
                      type="checkbox"
                      checked={settings.checkoutDisabled}
                      onChange={(e) => setSettings({ ...settings, checkoutDisabled: e.target.checked })}
                      style={{ opacity: 0, width: 0, height: 0 }}
                    />
                    <span className={`switch-slider ${settings.checkoutDisabled ? 'active' : ''}`} />
                  </label>
                </div>
              </div>
            </div>

            <div className="card" style={{ marginBottom: 24 }}>
              <div className="card-header">
                <div className="card-title">🌐 Language Settings</div>
              </div>
              <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Default App Language</label>
                  <select
                    className="form-input"
                    value={settings.defaultLanguage}
                    onChange={(e) => setSettings({ ...settings, defaultLanguage: e.target.value })}
                    required
                    style={{
                      width: '100%',
                      padding: '8px 12px',
                      borderRadius: '6px',
                      border: '1px solid var(--border)',
                      backgroundColor: 'var(--bg-card)',
                      color: 'var(--text-main)',
                      fontSize: '14px',
                    }}
                  >
                    <option value="en">English</option>
                    <option value="hi">हिंदी (Hindi)</option>
                    <option value="mr">मराठी (Marathi)</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="card" style={{ marginBottom: 24 }}>
              <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div className="card-title">🎨 Manage Hero Banners</div>
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ padding: '6px 12px', fontSize: 13, backgroundColor: 'var(--accent)', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer' }}
                  onClick={() => {
                    const newBanner: Banner = {
                      title: 'New Offer Title',
                      subtitle: 'Description of the new offer',
                      badge: 'OFFER',
                      image: 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=600&q=80',
                      link: '',
                      backgroundColor: '#a21caf',
                    };
                    setSettings(prev => ({ ...prev, banners: [...(prev.banners || []), newBanner] }));
                  }}
                >
                  ➕ Add Banner
                </button>
              </div>
              <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                {(!settings.banners || settings.banners.length === 0) ? (
                  <div style={{ color: 'var(--text-muted)', fontSize: 14, textAlign: 'center', padding: '20px 0' }}>
                    No banners configured. Click "Add Banner" to start.
                  </div>
                ) : (
                  settings.banners.map((banner, index) => (
                    <div
                      key={index}
                      style={{
                        padding: 16,
                        border: '1px solid var(--border)',
                        borderRadius: 8,
                        backgroundColor: 'var(--bg-hover)',
                        position: 'relative',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
                        <span style={{ fontWeight: 600, fontSize: 14, color: 'var(--accent)' }}>Banner #{index + 1}</span>
                        <button
                          type="button"
                          style={{
                            backgroundColor: 'transparent',
                            border: 'none',
                            color: '#ef4444',
                            cursor: 'pointer',
                            fontSize: 13,
                            fontWeight: 600,
                          }}
                          onClick={() => {
                            const updated = [...(settings.banners || [])];
                            updated.splice(index, 1);
                            setSettings(prev => ({ ...prev, banners: updated }));
                          }}
                        >
                          🗑️ Remove
                        </button>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
                        <div className="form-group" style={{ margin: 0 }}>
                          <label className="form-label" style={{ fontSize: 12 }}>Badge Text</label>
                          <input
                            type="text"
                            className="form-input"
                            value={banner.badge || ''}
                            onChange={(e) => {
                              const updated = [...(settings.banners || [])];
                              updated[index] = { ...updated[index], badge: e.target.value };
                              setSettings(prev => ({ ...prev, banners: updated }));
                            }}
                          />
                        </div>
                        <div className="form-group" style={{ margin: 0 }}>
                          <label className="form-label" style={{ fontSize: 12 }}>Background Color (Hex)</label>
                          <input
                            type="text"
                            className="form-input"
                            placeholder="e.g. #a21caf"
                            value={banner.backgroundColor || ''}
                            onChange={(e) => {
                              const updated = [...(settings.banners || [])];
                              updated[index] = { ...updated[index], backgroundColor: e.target.value };
                              setSettings(prev => ({ ...prev, banners: updated }));
                            }}
                          />
                        </div>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
                        <div className="form-group" style={{ margin: 0 }}>
                          <label className="form-label" style={{ fontSize: 12 }}>Title</label>
                          <input
                            type="text"
                            className="form-input"
                            value={banner.title || ''}
                            onChange={(e) => {
                              const updated = [...(settings.banners || [])];
                              updated[index] = { ...updated[index], title: e.target.value };
                              setSettings(prev => ({ ...prev, banners: updated }));
                            }}
                          />
                        </div>
                        <div className="form-group" style={{ margin: 0 }}>
                          <label className="form-label" style={{ fontSize: 12 }}>Subtitle</label>
                          <input
                            type="text"
                            className="form-input"
                            value={banner.subtitle || ''}
                            onChange={(e) => {
                              const updated = [...(settings.banners || [])];
                              updated[index] = { ...updated[index], subtitle: e.target.value };
                              setSettings(prev => ({ ...prev, banners: updated }));
                            }}
                          />
                        </div>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 12 }}>
                        <div className="form-group" style={{ margin: 0 }}>
                          <label className="form-label" style={{ fontSize: 12 }}>Image URL</label>
                          <input
                            type="text"
                            className="form-input"
                            value={banner.image || ''}
                            onChange={(e) => {
                              const updated = [...(settings.banners || [])];
                              updated[index] = { ...updated[index], image: e.target.value };
                              setSettings(prev => ({ ...prev, banners: updated }));
                            }}
                            required
                          />
                        </div>
                        <div className="form-group" style={{ margin: 0 }}>
                          <label className="form-label" style={{ fontSize: 12 }}>Navigation Link / Action</label>
                          <input
                            type="text"
                            className="form-input"
                            placeholder="e.g. Category Name, Product ID, or HTTP URL"
                            value={banner.link || ''}
                            onChange={(e) => {
                              const updated = [...(settings.banners || [])];
                              updated[index] = { ...updated[index], link: e.target.value };
                              setSettings(prev => ({ ...prev, banners: updated }));
                            }}
                          />
                        </div>
                      </div>

                      {banner.image && (
                        <div style={{ marginTop: 12, display: 'flex', alignItems: 'center', gap: 12 }}>
                          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Image Preview:</span>
                          <img
                            src={banner.image}
                            alt="Banner Preview"
                            style={{
                              width: 140,
                              height: 60,
                              objectFit: 'cover',
                              borderRadius: 4,
                              border: '1px solid var(--border)',
                              backgroundColor: banner.backgroundColor || '#fff',
                            }}
                            onError={(e) => {
                              (e.target as HTMLImageElement).src = 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=600&q=80';
                            }}
                          />
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="card" style={{ marginBottom: 24 }}>
              <div className="card-header">
                <div className="card-title">📞 Customer Care Settings</div>
              </div>
              <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Return / Support Contact Number</label>
                  <input
                    type="text"
                    className="form-input"
                    value={settings.contactNumber}
                    onChange={(e) => setSettings({ ...settings, contactNumber: e.target.value })}
                    required
                  />
                </div>
              </div>
            </div>

            <button type="submit" className="btn btn-primary" style={{ padding: '12px 24px', fontSize: 15 }} disabled={saving}>
              {saving ? 'Saving...' : '💾 Save Settings'}
            </button>
          </form>

          {/* 🔐 Change Account Password Card */}
          <div className="card" style={{ marginTop: 32, maxWidth: 650 }}>
            <div className="card-header">
              <div className="card-title">🔐 Change Account Password</div>
            </div>
            <div className="card-body">
              <form onSubmit={handlePasswordChange} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">New Password</label>
                  <input
                    type="password"
                    className="form-input"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Enter new password"
                    required
                  />
                </div>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Confirm New Password</label>
                  <input
                    type="password"
                    className="form-input"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Confirm new password"
                    required
                  />
                </div>
                <button
                  type="submit"
                  className="btn btn-secondary"
                  style={{
                    padding: '10px 20px',
                    fontSize: 14,
                    width: 'fit-content',
                    borderColor: 'var(--accent)',
                    color: 'var(--accent)',
                    background: 'rgba(168, 85, 247, 0.05)',
                    marginTop: 8
                  }}
                  disabled={passwordSaving}
                >
                  {passwordSaving ? 'Updating...' : 'Update Password'}
                </button>
              </form>
            </div>
          </div>
          </>
        )}
      </div>

      <style jsx global>{`
        .switch-slider {
          position: absolute;
          cursor: pointer;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background-color: var(--bg-hover);
          border: 1px solid var(--border);
          transition: .3s;
          border-radius: 24px;
        }
        .switch-slider:before {
          position: absolute;
          content: "";
          height: 16px;
          width: 16px;
          left: 3px;
          bottom: 3px;
          background-color: var(--text-secondary);
          transition: .3s;
          border-radius: 50%;
        }
        .switch-slider.active {
          background-color: var(--accent);
          border-color: var(--accent);
        }
        .switch-slider.active:before {
          transform: translateX(24px);
          background-color: #fff;
        }
      `}</style>

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </>
  );
}
