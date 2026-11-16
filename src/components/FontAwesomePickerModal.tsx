'use client';
import { useState, useMemo } from 'react';
import { FONTAWESOME_500_ICONS, FONTAWESOME_CATEGORIES, FontAwesomeIconItem } from '@/constants/fontAwesomeIcons';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (iconName: string) => void;
  selectedIcon?: string;
  title?: string;
}

export default function FontAwesomePickerModal({
  isOpen,
  onClose,
  onSelect,
  selectedIcon,
  title = 'Select FontAwesome Icon',
}: Props) {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [displayLimit, setDisplayLimit] = useState(120);

  const filteredIcons = useMemo(() => {
    const q = search.trim().toLowerCase();
    return FONTAWESOME_500_ICONS.filter((item) => {
      const matchCat = selectedCategory === 'All' || item.category === selectedCategory;
      if (!matchCat) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.label.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [search, selectedCategory]);

  if (!isOpen) return null;

  const visibleIcons = filteredIcons.slice(0, displayLimit);

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.75)',
        backdropFilter: 'blur(6px)',
        zIndex: 9999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: 'var(--bg-card)',
          border: '1px solid var(--border)',
          borderRadius: 16,
          width: '100%',
          maxWidth: 820,
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 20px 60px rgba(0, 0, 0, 0.6), 0 0 40px rgba(168, 85, 247, 0.15)',
          overflow: 'hidden',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          style={{
            padding: '20px 24px',
            borderBottom: '1px solid var(--border)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            background: 'linear-gradient(180deg, rgba(168, 85, 247, 0.1) 0%, transparent 100%)',
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <i className="fa-solid fa-icons" style={{ color: 'var(--accent)', fontSize: 20 }} />
              <h2 style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                {title}
              </h2>
              <span
                style={{
                  fontSize: 11,
                  padding: '2px 8px',
                  borderRadius: 12,
                  background: 'var(--accent)',
                  color: '#fff',
                  fontWeight: 600,
                }}
              >
                {FONTAWESOME_500_ICONS.length}+ Icons
              </span>
            </div>
            <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4, margin: '4px 0 0 0' }}>
              Search or filter by category. Click any icon to apply.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            style={{
              background: 'rgba(255, 255, 255, 0.05)',
              border: '1px solid var(--border)',
              borderRadius: 8,
              width: 34,
              height: 34,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--text-secondary)',
              cursor: 'pointer',
              fontSize: 16,
            }}
          >
            <i className="fa-solid fa-xmark" />
          </button>
        </div>

        {/* Search & Category Filter */}
        <div style={{ padding: '16px 24px', borderBottom: '1px solid var(--border)', background: 'var(--bg-secondary)' }}>
          {/* Search Bar */}
          <div style={{ position: 'relative', marginBottom: 12 }}>
            <i
              className="fa-solid fa-magnifying-glass"
              style={{
                position: 'absolute',
                left: 14,
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--text-muted)',
                fontSize: 14,
              }}
            />
            <input
              type="text"
              className="form-input"
              placeholder="Search 1,000+ icons (e.g. basket, apple, coffee, heart, phone, gift, star)..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setDisplayLimit(120);
              }}
              style={{ paddingLeft: 40, height: 42, fontSize: 14 }}
              autoFocus
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                style={{
                  position: 'absolute',
                  right: 12,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'transparent',
                  border: 'none',
                  color: 'var(--text-muted)',
                  cursor: 'pointer',
                  fontSize: 14,
                }}
              >
                <i className="fa-solid fa-circle-xmark" />
              </button>
            )}
          </div>

          {/* Category Filter Pills */}
          <div
            style={{
              display: 'flex',
              gap: 6,
              overflowX: 'auto',
              paddingBottom: 4,
              scrollbarWidth: 'none',
            }}
          >
            {FONTAWESOME_CATEGORIES.map((cat) => {
              const isSelected = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(cat);
                    setDisplayLimit(120);
                  }}
                  style={{
                    padding: '5px 12px',
                    borderRadius: 20,
                    fontSize: 12,
                    fontWeight: 500,
                    border: `1px solid ${isSelected ? 'var(--accent)' : 'var(--border)'}`,
                    background: isSelected ? 'var(--accent)' : 'var(--bg-card)',
                    color: isSelected ? '#fff' : 'var(--text-secondary)',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    transition: 'all 0.15s ease',
                  }}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>

        {/* Icons Grid Content */}
        <div
          style={{
            padding: 20,
            overflowY: 'auto',
            flex: 1,
            maxHeight: 460,
          }}
        >
          {visibleIcons.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '50px 20px', color: 'var(--text-muted)' }}>
              <i className="fa-solid fa-magnifying-glass" style={{ fontSize: 32, marginBottom: 12, display: 'block', opacity: 0.5 }} />
              <div style={{ fontSize: 15, fontWeight: 600 }}>No icons match &ldquo;{search}&rdquo;</div>
              <div style={{ fontSize: 12, marginTop: 4 }}>Try searching for generic terms like &ldquo;food&rdquo;, &ldquo;bag&rdquo;, &ldquo;box&rdquo;, &ldquo;bell&rdquo;.</div>
            </div>
          ) : (
            <>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(96px, 1fr))',
                  gap: 10,
                }}
              >
                {visibleIcons.map((item) => {
                  const isCurSelected = selectedIcon === item.name;
                  return (
                    <button
                      key={item.name}
                      type="button"
                      onClick={() => {
                        onSelect(item.name);
                        onClose();
                      }}
                      style={{
                        background: isCurSelected ? 'var(--accent)' : 'var(--bg-secondary)',
                        border: `1px solid ${isCurSelected ? 'var(--accent)' : 'var(--border)'}`,
                        borderRadius: 10,
                        padding: '12px 6px',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 8,
                        cursor: 'pointer',
                        transition: 'transform 0.12s ease, border-color 0.12s ease',
                      }}
                      onMouseEnter={(e) => {
                        if (!isCurSelected) {
                          e.currentTarget.style.borderColor = 'var(--accent)';
                          e.currentTarget.style.transform = 'translateY(-2px)';
                        }
                      }}
                      onMouseLeave={(e) => {
                        if (!isCurSelected) {
                          e.currentTarget.style.borderColor = 'var(--border)';
                          e.currentTarget.style.transform = 'translateY(0)';
                        }
                      }}
                      title={`${item.label} (fa-solid fa-${item.name})`}
                    >
                      <i
                        className={`fa-solid fa-${item.name}`}
                        style={{
                          fontSize: 22,
                          color: isCurSelected ? '#fff' : 'var(--text-primary)',
                        }}
                      />
                      <span
                        style={{
                          fontSize: 10,
                          color: isCurSelected ? '#fff' : 'var(--text-secondary)',
                          textAlign: 'center',
                          width: '100%',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                          padding: '0 2px',
                        }}
                      >
                        {item.name}
                      </span>
                    </button>
                  );
                })}
              </div>

              {filteredIcons.length > displayLimit && (
                <div style={{ textAlign: 'center', marginTop: 20 }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setDisplayLimit((prev) => prev + 120)}
                    style={{ padding: '8px 24px', fontSize: 13 }}
                  >
                    Load More Icons ({filteredIcons.length - displayLimit} remaining)...
                  </button>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div
          style={{
            padding: '12px 24px',
            borderTop: '1px solid var(--border)',
            background: 'var(--bg-secondary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: 12,
            color: 'var(--text-muted)',
          }}
        >
          <span>Showing {visibleIcons.length} of {filteredIcons.length} icons</span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onClose} style={{ padding: '6px 16px' }}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
