'use client';
import { useEffect, useState } from 'react';
import { getFeedback, deleteFeedback } from '@/services/api';
import Toast from '@/components/Toast';

interface FeedbackItem {
  _id: string;
  name?: string;
  email?: string;
  type: 'feedback' | 'report';
  rating?: number;
  message: string;
  createdAt: string;
}

export default function FeedbackPage() {
  const [items, setItems] = useState<FeedbackItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'feedback' | 'report'>('all');
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = () => {
    setLoading(true);
    getFeedback()
      .then((res) => {
        setItems(res.data);
      })
      .catch((err) => {
        console.error('Failed to load feedback:', err);
        setToast({ message: 'Failed to load feedback', type: 'error' });
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const handleDelete = async () => {
    if (!confirmDeleteId) return;
    setDeleting(true);
    try {
      await deleteFeedback(confirmDeleteId);
      setItems((prev) => prev.filter((item) => item._id !== confirmDeleteId));
      setToast({ message: 'Submission deleted successfully', type: 'success' });
    } catch (err) {
      console.error('Failed to delete submission:', err);
      setToast({ message: 'Failed to delete submission', type: 'error' });
    } finally {
      setDeleting(false);
      setConfirmDeleteId(null);
    }
  };

  // Filtered submissions list
  const filteredItems = items.filter((item) => {
    if (filter === 'feedback') return item.type === 'feedback';
    if (filter === 'report') return item.type === 'report';
    return true;
  });

  // Calculate statistics
  const totalSubmissions = items.length;
  const feedbackCount = items.filter((item) => item.type === 'feedback').length;
  const reportCount = items.filter((item) => item.type === 'report').length;

  const averageRating = (() => {
    const ratings = items.filter((item) => item.type === 'feedback' && item.rating);
    if (ratings.length === 0) return 0;
    const sum = ratings.reduce((acc, curr) => acc + (curr.rating || 0), 0);
    return (sum / ratings.length).toFixed(1);
  })();

  const renderStars = (rating?: number) => {
    if (!rating) return null;
    return (
      <div style={{ color: '#fbbf24', display: 'flex', gap: '3px', fontSize: '15px', marginBottom: '8px' }}>
        {Array.from({ length: 5 }).map((_, i) => (
          <span key={i}>{i < rating ? '★' : '☆'}</span>
        ))}
      </div>
    );
  };

  const getInitials = (name?: string) => {
    if (!name) return 'U';
    return name.slice(0, 2).toUpperCase();
  };

  return (
    <>
      <div className="topbar">
        <div className="topbar-title">Feedback & Reports</div>
        <span className="topbar-badge">{totalSubmissions} Total</span>
      </div>

      <div className="page-content" style={{ paddingBottom: '40px' }}>
        {toast && (
          <Toast
            message={toast.message}
            type={toast.type}
            onClose={() => setToast(null)}
          />
        )}

        {/* Stats Section */}
        <div className="stats-grid" style={styles.statsGrid}>
          <div className="card stat-card" style={styles.statCard}>
            <div style={styles.statIconWrap}>💬</div>
            <div>
              <div style={styles.statLabel}>Feedback Submissions</div>
              <div style={styles.statValue}>{feedbackCount}</div>
            </div>
          </div>

          <div className="card stat-card" style={styles.statCard}>
            <div style={styles.statIconWrapGold}>⭐</div>
            <div>
              <div style={styles.statLabel}>Average Rating</div>
              <div style={styles.statValue}>
                {averageRating} <span style={{ fontSize: '14px', color: 'var(--text-secondary)' }}>/ 5.0</span>
              </div>
            </div>
          </div>

          <div className="card stat-card" style={styles.statCard}>
            <div style={styles.statIconWrapRed}>🪲</div>
            <div>
              <div style={styles.statLabel}>Bug Reports</div>
              <div style={styles.statValue}>{reportCount}</div>
            </div>
          </div>
        </div>

        {/* Filter bar */}
        <div style={styles.filterToolbar}>
          <div style={styles.tabContainer}>
            <button
              style={{
                ...styles.tabButton,
                ...(filter === 'all' ? styles.tabButtonActive : {}),
              }}
              onClick={() => setFilter('all')}
            >
              All Submissions
            </button>
            <button
              style={{
                ...styles.tabButton,
                ...(filter === 'feedback' ? styles.tabButtonActive : {}),
              }}
              onClick={() => setFilter('feedback')}
            >
              Feedbacks
            </button>
            <button
              style={{
                ...styles.tabButton,
                ...(filter === 'report' ? styles.tabButtonActive : {}),
              }}
              onClick={() => setFilter('report')}
            >
              Bug Reports
            </button>
          </div>
        </div>

        {/* Submissions Cards Grid */}
        {loading ? (
          <div className="loading-spinner" style={{ margin: '80px auto' }}>
            <div className="spinner" />
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="empty-state" style={{ margin: '40px 0' }}>
            <div className="empty-state-icon">💬</div>
            <div className="empty-state-text">No submissions found matching filters</div>
          </div>
        ) : (
          <div style={styles.cardsGrid}>
            {filteredItems.map((item) => (
              <div key={item._id} className="card" style={styles.itemCard}>
                <div style={styles.cardHeader}>
                  <div style={styles.userSection}>
                    <div
                      style={{
                        ...styles.avatar,
                        ...(item.type === 'report' ? styles.avatarRed : styles.avatarPurple),
                      }}
                    >
                      {getInitials(item.name)}
                    </div>
                    <div>
                      <div style={styles.userName}>{item.name || 'Anonymous User'}</div>
                      <div style={styles.userDate}>
                        {new Date(item.createdAt).toLocaleString(undefined, {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })}
                      </div>
                    </div>
                  </div>

                  <span
                    style={{
                      ...styles.badge,
                      ...(item.type === 'report' ? styles.badgeRed : styles.badgePurple),
                    }}
                  >
                    {item.type === 'report' ? 'Bug Report' : 'Feedback'}
                  </span>
                </div>

                <div style={styles.cardBody}>
                  {item.type === 'feedback' && renderStars(item.rating)}
                  <p style={styles.messageText}>{item.message}</p>
                </div>

                <div style={styles.cardFooter}>
                  {item.email ? (
                    <a href={`mailto:${item.email}`} style={styles.emailLink} title="Reply via Email">
                      ✉️ {item.email}
                    </a>
                  ) : (
                    <span style={styles.noEmail}>No email provided</span>
                  )}

                  <button
                    style={styles.deleteButton}
                    onClick={() => setConfirmDeleteId(item._id)}
                    title="Delete Entry"
                  >
                    🗑️ Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {confirmDeleteId && (
        <div style={styles.modalOverlay}>
          <div className="card" style={styles.modalContent}>
            <h3 style={styles.modalTitle}>Delete Submission?</h3>
            <p style={styles.modalDescription}>
              Are you sure you want to permanently delete this submission? This action cannot be undone.
            </p>
            <div style={styles.modalActions}>
              <button
                style={styles.modalCancelBtn}
                onClick={() => setConfirmDeleteId(null)}
                disabled={deleting}
              >
                Cancel
              </button>
              <button
                style={styles.modalConfirmBtn}
                onClick={handleDelete}
                disabled={deleting}
              >
                {deleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

const styles: Record<string, React.CSSProperties> = {
  statsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
    gap: '20px',
    marginBottom: '28px',
  },
  statCard: {
    display: 'flex',
    alignItems: 'center',
    padding: '24px',
    gap: '20px',
    backgroundColor: 'var(--bg-card)',
    borderRadius: 'var(--radius)',
    border: '1px solid var(--border)',
  },
  statIconWrap: {
    fontSize: '28px',
    width: '54px',
    height: '54px',
    borderRadius: '12px',
    backgroundColor: 'rgba(168, 85, 247, 0.1)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statIconWrapGold: {
    fontSize: '28px',
    width: '54px',
    height: '54px',
    borderRadius: '12px',
    backgroundColor: 'rgba(251, 191, 36, 0.1)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statIconWrapRed: {
    fontSize: '28px',
    width: '54px',
    height: '54px',
    borderRadius: '12px',
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statLabel: {
    fontSize: '13px',
    fontWeight: 500,
    color: 'var(--text-secondary)',
    marginBottom: '4px',
  },
  statValue: {
    fontSize: '24px',
    fontWeight: 700,
    color: 'var(--text-primary)',
  },
  filterToolbar: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '20px',
  },
  tabContainer: {
    display: 'flex',
    backgroundColor: 'var(--bg-secondary)',
    borderRadius: '10px',
    padding: '4px',
    gap: '4px',
    border: '1px solid var(--border)',
  },
  tabButton: {
    padding: '8px 16px',
    borderRadius: '8px',
    fontSize: '13px',
    fontWeight: 600,
    color: 'var(--text-secondary)',
    backgroundColor: 'transparent',
    border: 'none',
    transition: 'all 0.2s',
  },
  tabButtonActive: {
    backgroundColor: 'var(--accent)',
    color: '#ffffff',
  },
  cardsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))',
    gap: '20px',
  },
  itemCard: {
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    backgroundColor: 'var(--bg-card)',
    borderRadius: 'var(--radius)',
    border: '1px solid var(--border)',
    padding: '20px',
    minHeight: '220px',
  },
  cardHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: '16px',
  },
  userSection: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
  },
  avatar: {
    width: '42px',
    height: '42px',
    borderRadius: '21px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '14px',
    fontWeight: 700,
    color: '#ffffff',
  },
  avatarPurple: {
    backgroundColor: 'var(--purple)',
  },
  avatarRed: {
    backgroundColor: 'var(--danger)',
  },
  userName: {
    fontSize: '15px',
    fontWeight: 600,
    color: 'var(--text-primary)',
  },
  userDate: {
    fontSize: '12px',
    color: 'var(--text-muted)',
    marginTop: '2px',
  },
  badge: {
    fontSize: '11px',
    fontWeight: 700,
    padding: '4px 8px',
    borderRadius: '10px',
  },
  badgePurple: {
    backgroundColor: 'rgba(168, 85, 247, 0.12)',
    color: 'var(--purple)',
    border: '1px solid rgba(168, 85, 247, 0.2)',
  },
  badgeRed: {
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    color: 'var(--danger)',
    border: '1px solid rgba(239, 68, 68, 0.2)',
  },
  cardBody: {
    flex: 1,
    marginBottom: '16px',
  },
  messageText: {
    fontSize: '14px',
    color: 'var(--text-primary)',
    lineHeight: '1.6',
    whiteSpace: 'pre-wrap',
  },
  cardFooter: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTop: '1px solid var(--border)',
    paddingTop: '14px',
  },
  emailLink: {
    fontSize: '13px',
    color: 'var(--accent)',
    fontWeight: 500,
  },
  noEmail: {
    fontSize: '13px',
    color: 'var(--text-muted)',
    fontStyle: 'italic',
  },
  deleteButton: {
    fontSize: '13px',
    color: 'var(--danger)',
    backgroundColor: 'transparent',
    border: 'none',
    fontWeight: 600,
    padding: '4px 8px',
    borderRadius: '6px',
    transition: 'background-color 0.2s',
  },
  modalOverlay: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1000,
  },
  modalContent: {
    width: '90%',
    maxWidth: '400px',
    backgroundColor: 'var(--bg-card)',
    border: '1px solid var(--border)',
    borderRadius: 'var(--radius)',
    padding: '24px',
    boxShadow: 'var(--shadow)',
  },
  modalTitle: {
    fontSize: '18px',
    fontWeight: 700,
    color: 'var(--text-primary)',
    marginBottom: '12px',
  },
  modalDescription: {
    fontSize: '14px',
    color: 'var(--text-secondary)',
    lineHeight: '1.5',
    marginBottom: '20px',
  },
  modalActions: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: '12px',
  },
  modalCancelBtn: {
    padding: '8px 16px',
    borderRadius: '8px',
    fontSize: '13px',
    fontWeight: 600,
    color: 'var(--text-primary)',
    backgroundColor: 'var(--bg-secondary)',
    border: '1px solid var(--border)',
  },
  modalConfirmBtn: {
    padding: '8px 16px',
    borderRadius: '8px',
    fontSize: '13px',
    fontWeight: 600,
    color: '#ffffff',
    backgroundColor: 'var(--danger)',
    border: 'none',
  },
};
