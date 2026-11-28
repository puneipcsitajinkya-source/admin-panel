'use client';
import { useEffect, useState, useRef } from 'react';
import { exportDatabaseBackup, restoreDatabaseBackup, getProducts, getCategories, getSubcategories, getStores, getOrders } from '@/services/api';
import Toast from '@/components/Toast';

export default function BackupPage() {
  const [user, setUser] = useState<any>(null);
  const [downloading, setDownloading] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [lastBackupDate, setLastBackupDate] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // Live DB stats preview
  const [stats, setStats] = useState<{
    products: number;
    categories: number;
    subcategories: number;
    stores: number;
    orders: number;
  }>({ products: 0, categories: 0, subcategories: 0, stores: 0, orders: 0 });
  const [loadingStats, setLoadingStats] = useState(true);

  // Selected file for restore
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [parsedBackup, setParsedBackup] = useState<any | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [restoreResults, setRestoreResults] = useState<Record<string, number> | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('auth_user');
      if (stored) {
        try {
          setUser(JSON.parse(stored));
        } catch (e) {
          console.error(e);
        }
      }
      const savedDate = localStorage.getItem('last_db_backup_date');
      if (savedDate) setLastBackupDate(savedDate);
    }

    // Load quick counts
    Promise.all([
      getProducts().catch(() => ({ data: [] })),
      getCategories().catch(() => ({ data: [] })),
      getSubcategories().catch(() => ({ data: [] })),
      getStores().catch(() => ({ data: [] })),
      getOrders().catch(() => ({ data: [] })),
    ])
      .then(([prodRes, catRes, subRes, storeRes, ordRes]) => {
        setStats({
          products: Array.isArray(prodRes?.data) ? prodRes.data.length : 0,
          categories: Array.isArray(catRes?.data) ? catRes.data.length : 0,
          subcategories: Array.isArray(subRes?.data) ? subRes.data.length : 0,
          stores: Array.isArray(storeRes?.data) ? storeRes.data.length : 0,
          orders: Array.isArray(ordRes?.data) ? ordRes.data.length : 0,
        });
      })
      .finally(() => setLoadingStats(false));
  }, []);

  const handleDownloadBackup = async () => {
    setDownloading(true);
    try {
      const res = await exportDatabaseBackup();
      const backupData = res.data;

      const jsonString = JSON.stringify(backupData, null, 2);
      const blob = new Blob([jsonString], { type: 'application/json' });
      const url = URL.createObjectURL(blob);

      const now = new Date();
      const dateStr = now.toISOString().slice(0, 10);
      const timeStr = `${String(now.getHours()).padStart(2, '0')}-${String(now.getMinutes()).padStart(2, '0')}`;
      const fileName = `FirstMart_DB_Backup_${dateStr}_${timeStr}.json`;

      const link = document.createElement('a');
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      const formattedDate = now.toLocaleString();
      setLastBackupDate(formattedDate);
      if (typeof window !== 'undefined') {
        localStorage.setItem('last_db_backup_date', formattedDate);
      }

      setToast({ message: `✅ Database backup saved: ${fileName}`, type: 'success' });
    } catch (err: any) {
      console.error(err);
      const msg = err?.response?.data?.message || err?.message || 'Failed to download backup';
      setToast({ message: `❌ ${msg}`, type: 'error' });
    } finally {
      setDownloading(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setSelectedFile(file);
    setParseError(null);
    setParsedBackup(null);
    setRestoreResults(null);

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target?.result as string;
        const parsed = JSON.parse(text);

        if (!parsed || !parsed.data || typeof parsed.data !== 'object') {
          throw new Error('Invalid backup file. Missing "data" section.');
        }

        setParsedBackup(parsed);
      } catch (err: any) {
        setParseError(err?.message || 'Invalid JSON file');
      }
    };
    reader.readAsText(file);
  };

  const handleConfirmRestore = async () => {
    if (!parsedBackup) return;
    setRestoring(true);
    setShowConfirmModal(false);

    try {
      const res = await restoreDatabaseBackup(parsedBackup);
      setRestoreResults(res.data?.restoredCounts || {});
      setToast({ message: '✅ Database restored successfully!', type: 'success' });

      // Reset file input
      if (fileInputRef.current) fileInputRef.current.value = '';
      setSelectedFile(null);
      setParsedBackup(null);
    } catch (err: any) {
      console.error(err);
      const msg = err?.response?.data?.message || err?.message || 'Failed to restore backup';
      setToast({ message: `❌ ${msg}`, type: 'error' });
    } finally {
      setRestoring(false);
    }
  };

  if (user && user.role !== 'superadmin') {
    return (
      <div className="page-content" style={{ padding: 32, textAlign: 'center' }}>
        <div style={{ fontSize: 48, marginBottom: 16 }}>🔒</div>
        <h2>Superadmin Access Required</h2>
        <p style={{ color: 'var(--text-secondary)' }}>
          Only Superadmins have permission to download or restore database backups.
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="topbar">
        <div className="topbar-title">💾 Database Backup & Restore</div>
      </div>

      <div className="page-content" style={{ display: 'flex', flexDirection: 'column', gap: 24, maxWidth: 1100 }}>
        {/* Intro Banner */}
        <div
          style={{
            background: 'linear-gradient(135deg, rgba(99, 102, 241, 0.15) 0%, rgba(168, 85, 247, 0.15) 100%)',
            border: '1px solid rgba(168, 85, 247, 0.3)',
            borderRadius: 14,
            padding: '18px 24px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 16,
          }}
        >
          <div>
            <div style={{ fontWeight: 700, fontSize: 16, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 8 }}>
              <span>🛡️ One-Click Database Protection</span>
              <span style={{ fontSize: 11, padding: '2px 8px', borderRadius: 12, background: 'var(--accent)', color: '#fff', fontWeight: 600 }}>
                Superadmin Tool
              </span>
            </div>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4 }}>
              Download a complete JSON snapshot of all your database tables to keep on your computer, or restore your data anytime.
            </div>
          </div>
          {lastBackupDate && (
            <div style={{ fontSize: 12, color: 'var(--text-muted)', background: 'var(--bg-card)', padding: '6px 12px', borderRadius: 8, border: '1px solid var(--border)' }}>
              🕒 Last Downloaded: <strong style={{ color: 'var(--text-primary)' }}>{lastBackupDate}</strong>
            </div>
          )}
        </div>

        {/* Live Counts Row */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
            gap: 14,
          }}
        >
          <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 12, padding: '14px 18px' }}>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>🛒 Live Products</div>
            <div style={{ fontSize: 22, fontWeight: 700, color: 'var(--text-primary)', marginTop: 4 }}>
              {loadingStats ? '...' : stats.products}
            </div>
          </div>
          <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 12, padding: '14px 18px' }}>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>🏷️ Categories</div>
            <div style={{ fontSize: 22, fontWeight: 700, color: 'var(--text-primary)', marginTop: 4 }}>
              {loadingStats ? '...' : stats.categories}
            </div>
          </div>
          <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 12, padding: '14px 18px' }}>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>📑 Subcategories</div>
            <div style={{ fontSize: 22, fontWeight: 700, color: 'var(--text-primary)', marginTop: 4 }}>
              {loadingStats ? '...' : stats.subcategories}
            </div>
          </div>
          <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 12, padding: '14px 18px' }}>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>🏪 Stores</div>
            <div style={{ fontSize: 22, fontWeight: 700, color: 'var(--text-primary)', marginTop: 4 }}>
              {loadingStats ? '...' : stats.stores}
            </div>
          </div>
          <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 12, padding: '14px 18px' }}>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>📦 Total Orders</div>
            <div style={{ fontSize: 22, fontWeight: 700, color: 'var(--text-primary)', marginTop: 4 }}>
              {loadingStats ? '...' : stats.orders}
            </div>
          </div>
        </div>

        {/* Two Columns: Export & Restore */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 24 }}>
          {/* Card 1: Download Backup */}
          <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
            <div>
              <div className="card-header" style={{ paddingBottom: 12 }}>
                <div className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 16 }}>
                  <span>📥 Export & Download Backup</span>
                </div>
              </div>
              <div className="card-body" style={{ paddingTop: 0 }}>
                <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                  Downloads a complete snapshot of your MongoDB database as a single structured <strong>.json</strong> file.
                </p>

                <div
                  style={{
                    background: 'var(--bg-secondary)',
                    border: '1px solid var(--border)',
                    borderRadius: 10,
                    padding: 14,
                    marginTop: 14,
                    fontSize: 12,
                    color: 'var(--text-muted)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6,
                  }}
                >
                  <div style={{ fontWeight: 600, color: 'var(--text-primary)', marginBottom: 2 }}>Included in this backup:</div>
                  <div>✅ All Products & Pricing</div>
                  <div>✅ Categories & Subcategories</div>
                  <div>✅ Stores & Configurations</div>
                  <div>✅ App Banners & Settings</div>
                  <div>✅ Orders History & Customer Feedback</div>
                </div>
              </div>
            </div>

            <div style={{ padding: '16px 20px', borderTop: '1px solid var(--border)' }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleDownloadBackup}
                disabled={downloading}
                style={{
                  width: '100%',
                  padding: '12px 18px',
                  fontSize: 14,
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                }}
              >
                {downloading ? (
                  <>
                    <i className="fa-solid fa-spinner fa-spin" />
                    <span>Preparing Backup File...</span>
                  </>
                ) : (
                  <>
                    <i className="fa-solid fa-download" />
                    <span>Download Database Backup (.json)</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Card 2: Restore from Backup */}
          <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
            <div>
              <div className="card-header" style={{ paddingBottom: 12 }}>
                <div className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 16 }}>
                  <span>📤 Restore from Backup File</span>
                </div>
              </div>
              <div className="card-body" style={{ paddingTop: 0 }}>
                <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                  Select a previously downloaded <strong>.json</strong> backup file to restore records back into your MongoDB database.
                </p>

                {/* File picker */}
                <div style={{ marginTop: 14 }}>
                  <input
                    type="file"
                    ref={fileInputRef}
                    accept=".json"
                    onChange={handleFileChange}
                    style={{ display: 'none' }}
                    id="backup-file-input"
                  />
                  <label
                    htmlFor="backup-file-input"
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 8,
                      border: '2px dashed var(--border)',
                      borderRadius: 10,
                      padding: '24px 16px',
                      cursor: 'pointer',
                      background: 'var(--bg-secondary)',
                      transition: 'border-color 0.2s',
                    }}
                  >
                    <i className="fa-solid fa-file-arrow-up" style={{ fontSize: 28, color: 'var(--accent)' }} />
                    <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>
                      {selectedFile ? selectedFile.name : 'Click to Select Backup JSON File'}
                    </span>
                    <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                      {selectedFile ? `${(selectedFile.size / 1024).toFixed(1)} KB` : 'Accepts .json backup files'}
                    </span>
                  </label>
                </div>

                {parseError && (
                  <div
                    style={{
                      marginTop: 12,
                      padding: '10px 14px',
                      borderRadius: 8,
                      background: 'rgba(239, 68, 68, 0.1)',
                      border: '1px solid rgba(239, 68, 68, 0.3)',
                      color: '#ef4444',
                      fontSize: 12,
                    }}
                  >
                    ⚠️ {parseError}
                  </div>
                )}

                {/* Parsed summary preview */}
                {parsedBackup && !parseError && (
                  <div
                    style={{
                      marginTop: 14,
                      padding: 12,
                      borderRadius: 8,
                      background: 'rgba(59, 130, 246, 0.1)',
                      border: '1px solid rgba(59, 130, 246, 0.25)',
                      fontSize: 12,
                    }}
                  >
                    <div style={{ fontWeight: 600, color: 'var(--info)', marginBottom: 4 }}>
                      Valid Backup File Found:
                    </div>
                    {parsedBackup.exportDate && (
                      <div style={{ color: 'var(--text-secondary)' }}>
                        Created on: {new Date(parsedBackup.exportDate).toLocaleString()}
                      </div>
                    )}
                    <div style={{ marginTop: 6, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {Object.entries(parsedBackup.counts || {}).map(([key, count]) => (
                        <span
                          key={key}
                          style={{
                            background: 'var(--bg-card)',
                            padding: '2px 8px',
                            borderRadius: 6,
                            fontSize: 11,
                            border: '1px solid var(--border)',
                          }}
                        >
                          {key}: <strong>{String(count)}</strong>
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Restored results */}
                {restoreResults && (
                  <div
                    style={{
                      marginTop: 14,
                      padding: 12,
                      borderRadius: 8,
                      background: 'rgba(34, 197, 94, 0.1)',
                      border: '1px solid rgba(34, 197, 94, 0.3)',
                      color: '#22c55e',
                      fontSize: 12,
                    }}
                  >
                    <div style={{ fontWeight: 600, marginBottom: 4 }}>✅ Restored Successfully:</div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
                      {Object.entries(restoreResults).map(([key, count]) => (
                        <span
                          key={key}
                          style={{
                            background: 'var(--bg-card)',
                            padding: '2px 8px',
                            borderRadius: 6,
                            fontSize: 11,
                            color: 'var(--text-primary)',
                            border: '1px solid var(--border)',
                          }}
                        >
                          {key}: {count}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div style={{ padding: '16px 20px', borderTop: '1px solid var(--border)' }}>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={!parsedBackup || restoring}
                onClick={() => setShowConfirmModal(true)}
                style={{
                  width: '100%',
                  padding: '12px 18px',
                  fontSize: 14,
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                  borderColor: parsedBackup ? 'var(--accent)' : undefined,
                  color: parsedBackup ? 'var(--accent)' : undefined,
                }}
              >
                {restoring ? (
                  <>
                    <i className="fa-solid fa-spinner fa-spin" />
                    <span>Restoring Records...</span>
                  </>
                ) : (
                  <>
                    <i className="fa-solid fa-upload" />
                    <span>Restore Database from File</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Safety Tips Card */}
        <div className="card">
          <div className="card-header">
            <div className="card-title" style={{ fontSize: 14 }}>💡 Recommended Backup Habits</div>
          </div>
          <div className="card-body" style={{ paddingTop: 0, fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.7 }}>
            <ul style={{ paddingLeft: 18, margin: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
              <li>
                <strong>Keep an off-site copy:</strong> Save a copy of your downloaded <code>.json</code> file on <strong>Google Drive</strong>, <strong>OneDrive</strong>, or an external USB stick.
              </li>
              <li>
                <strong>Download before major changes:</strong> Always click &quot;Download Database Backup&quot; right before adding large numbers of products or renaming categories.
              </li>
              <li>
                <strong>Restores use Upsert:</strong> When restoring from a backup, records with matching IDs are safely updated and missing records are re-created with their original links intact.
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* Confirmation Modal */}
      {showConfirmModal && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.75)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: 16,
          }}
        >
          <div
            style={{
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border)',
              borderRadius: 16,
              maxWidth: 460,
              width: '100%',
              padding: 24,
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.5)',
              display: 'flex',
              flexDirection: 'column',
              gap: 16,
            }}
          >
            <div style={{ fontWeight: 700, fontSize: 17, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 8 }}>
              <span>⚠️ Confirm Database Restore</span>
            </div>

            <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
              Are you sure you want to restore data from <strong style={{ color: 'var(--text-primary)' }}>{selectedFile?.name}</strong>?
              <br /><br />
              This will update matching records and restore any missing items in your live database.
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setShowConfirmModal(false)}
                disabled={restoring}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleConfirmRestore}
                disabled={restoring}
                style={{ display: 'flex', alignItems: 'center', gap: 6 }}
              >
                {restoring ? 'Restoring...' : 'Yes, Restore Database'}
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </>
  );
}
