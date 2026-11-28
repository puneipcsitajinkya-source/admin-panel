'use client';
import { useEffect, useState, useMemo, useCallback } from 'react';
import Link from 'next/link';
import { getCategorySalesReport, getStores } from '@/services/api';
import Toast from '@/components/Toast';

interface ProductSale {
  productId: string;
  name: string;
  quantity: number;
  revenue: number;
  image?: string;
}

interface CategorySale {
  category: string;
  icon: string;
  revenue: number;
  quantitySold: number;
  ordersCount: number;
  percentageOfTotal: number;
  averagePrice: number;
  productsCount: number;
  products: ProductSale[];
}

interface DailyCategory {
  category: string;
  icon: string;
  revenue: number;
  quantity: number;
  ordersCount: number;
}

interface DailyBreakdown {
  date: string;
  revenue: number;
  quantity: number;
  ordersCount: number;
  topCategory: string;
  topCategoryRevenue: number;
  categories: DailyCategory[];
}

interface StoreSummary {
  storeId: string;
  storeName: string;
  revenue: number;
  quantity: number;
  ordersCount: number;
  topCategory: string;
}

interface ReportData {
  summary: {
    totalRevenue: number;
    totalQuantity: number;
    totalOrders: number;
    totalCategories: number;
    averageOrderValue: number;
    topCategory: CategorySale | null;
    topProduct: (ProductSale & { category: string }) | null;
  };
  filter: {
    store: string | null;
    storeName: string;
    startDate: string | null;
    endDate: string | null;
    status: string;
  };
  categories: CategorySale[];
  dailyBreakdown: DailyBreakdown[];
  storesSummary: StoreSummary[];
}

interface Store {
  _id: string;
  name: string;
}

export default function CategorySalesReportPage() {
  const [user, setUser] = useState<any>(null);
  const [stores, setStores] = useState<Store[]>([]);
  const [selectedStoreId, setSelectedStoreId] = useState('');
  
  // Date Presets & Custom Range
  const [datePreset, setDatePreset] = useState<'today' | 'yesterday' | '7days' | '30days' | 'this_month' | 'all' | 'custom'>('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [statusFilter, setStatusFilter] = useState<'non_cancelled' | 'delivered' | 'all'>('non_cancelled');

  // Report state
  const [reportData, setReportData] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // Tab & Drill-down states
  const [activeTab, setActiveTab] = useState<'categories' | 'daily' | 'stores'>('categories');
  const [expandedCategory, setExpandedCategory] = useState<string | null>(null);
  const [expandedDay, setExpandedDay] = useState<string | null>(null);
  const [categorySearch, setCategorySearch] = useState('');
  const [sortBy, setSortBy] = useState<'revenue' | 'quantity' | 'orders' | 'name'>('revenue');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');

  // Helper to get formatted local YYYY-MM-DD
  const formatYMD = (d: Date) => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  // 1. Initialize user and stores
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('auth_user');
      if (stored) {
        try {
          const parsed = JSON.parse(stored);
          setUser(parsed);
          if (parsed.role === 'store_admin') {
            const sid = parsed.store?._id || parsed.store;
            setSelectedStoreId(sid || '');
          } else if (parsed.role === 'superadmin') {
            getStores()
              .then((res) => {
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
              })
              .catch(console.error);
          }
        } catch (e) {
          console.error(e);
        }
      }
    }
  }, []);

  // Set date values when preset changes
  const applyPreset = (preset: typeof datePreset) => {
    setDatePreset(preset);
    const today = new Date();

    if (preset === 'today') {
      const ymd = formatYMD(today);
      setStartDate(ymd);
      setEndDate(ymd);
    } else if (preset === 'yesterday') {
      const yest = new Date(today);
      yest.setDate(yest.getDate() - 1);
      const ymd = formatYMD(yest);
      setStartDate(ymd);
      setEndDate(ymd);
    } else if (preset === '7days') {
      const past = new Date(today);
      past.setDate(past.getDate() - 6);
      setStartDate(formatYMD(past));
      setEndDate(formatYMD(today));
    } else if (preset === '30days') {
      const past = new Date(today);
      past.setDate(past.getDate() - 29);
      setStartDate(formatYMD(past));
      setEndDate(formatYMD(today));
    } else if (preset === 'this_month') {
      const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
      setStartDate(formatYMD(firstDay));
      setEndDate(formatYMD(today));
    } else if (preset === 'all') {
      setStartDate('');
      setEndDate('');
    }
  };

  // 2. Fetch report data
  const fetchReport = useCallback(async () => {
    if (user === null) return;
    setLoading(true);
    try {
      const params: any = {};
      if (selectedStoreId) params.store = selectedStoreId;
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;
      if (statusFilter) params.status = statusFilter;

      const res = await getCategorySalesReport(params);
      setReportData(res.data);
    } catch (err: any) {
      console.error('Failed to load category sales report:', err);
      setToast({
        message: err?.response?.data?.message || 'Failed to load category sales report.',
        type: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, [user, selectedStoreId, startDate, endDate, statusFilter]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  // Filtered & Sorted Categories
  const filteredCategories = useMemo(() => {
    if (!reportData?.categories) return [];
    let list = reportData.categories.filter((c) =>
      c.category.toLowerCase().includes(categorySearch.trim().toLowerCase())
    );

    list.sort((a, b) => {
      if (sortBy === 'name') {
        const valA = a.category.toLowerCase();
        const valB = b.category.toLowerCase();
        return sortOrder === 'asc' ? valA.localeCompare(valB) : valB.localeCompare(valA);
      }

      const key = sortBy === 'quantity' ? 'quantitySold' : sortBy === 'orders' ? 'ordersCount' : 'revenue';
      const valA = a[key];
      const valB = b[key];
      return sortOrder === 'asc' ? valA - valB : valB - valA;
    });

    return list;
  }, [reportData, categorySearch, sortBy, sortOrder]);

  // CSV Export
  const handleExportCSV = () => {
    if (!reportData || !reportData.categories.length) {
      setToast({ message: 'No data to export.', type: 'error' });
      return;
    }

    const storeLabel = reportData.filter.storeName || 'All Stores';
    const dateRangeLabel =
      reportData.filter.startDate && reportData.filter.endDate
        ? `${reportData.filter.startDate} to ${reportData.filter.endDate}`
        : 'All Time';

    let csvContent = `data:text/csv;charset=utf-8,`;
    csvContent += `FirstMart - Daily Category-wise Sales Report\r\n`;
    csvContent += `Store:,"${storeLabel}"\r\n`;
    csvContent += `Period:,"${dateRangeLabel}"\r\n`;
    csvContent += `Status:,"${reportData.filter.status}"\r\n`;
    csvContent += `Total Revenue:,"INR ${reportData.summary.totalRevenue}"\r\n`;
    csvContent += `Total Units Sold:,"${reportData.summary.totalQuantity}"\r\n`;
    csvContent += `Total Orders:,"${reportData.summary.totalOrders}"\r\n\r\n`;

    // Category summary table
    csvContent += `CATEGORY-WISE SALES SUMMARY\r\n`;
    csvContent += `Category,Units Sold,Orders Count,Revenue (INR),Share of Total (%),Avg Price (INR),Products Sold Count\r\n`;
    reportData.categories.forEach((c) => {
      csvContent += `"${c.category}",${c.quantitySold},${c.ordersCount},${c.revenue},${c.percentageOfTotal}%,${c.averagePrice},${c.productsCount}\r\n`;
    });

    // Daily breakdown table
    csvContent += `\r\nDAILY CATEGORY SALES BREAKDOWN\r\n`;
    csvContent += `Date,Category,Units Sold,Revenue (INR)\r\n`;
    reportData.dailyBreakdown.forEach((day) => {
      day.categories.forEach((dc) => {
        csvContent += `"${day.date}","${dc.category}",${dc.quantity},${dc.revenue}\r\n`;
      });
    });

    // Detailed Product breakdown
    csvContent += `\r\nITEMIZED PRODUCT SALES PER CATEGORY\r\n`;
    csvContent += `Category,Product Name,Quantity Sold,Revenue (INR)\r\n`;
    reportData.categories.forEach((c) => {
      c.products.forEach((p) => {
        csvContent += `"${c.category}","${p.name.replace(/"/g, '""')}",${p.quantity},${p.revenue}\r\n`;
      });
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    const filename = `Category_Sales_Report_${storeLabel.replace(/[^a-zA-Z0-9]/g, '_')}_${startDate || 'all'}_to_${endDate || 'all'}.csv`;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    setToast({ message: 'Report exported to CSV successfully!', type: 'success' });
  };

  const isSuperadmin = user?.role === 'superadmin';

  return (
    <div className="main-content">
      {/* Topbar */}
      <header className="topbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ fontSize: 24 }}>📈</span>
          <div>
            <h1 className="topbar-title" style={{ margin: 0, fontSize: 18 }}>
              Category-wise Sales Report
            </h1>
            <p style={{ margin: 0, fontSize: 12, color: 'var(--text-muted)' }}>
              Daily sales, volume & category revenue breakdown maintained store-wise
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button
            onClick={handleExportCSV}
            className="btn"
            style={{
              background: 'rgba(34, 197, 94, 0.15)',
              color: '#22c55e',
              border: '1px solid rgba(34, 197, 94, 0.3)',
              padding: '7px 14px',
              fontSize: 13,
            }}
          >
            📥 Export CSV
          </button>
          <button
            onClick={() => window.print()}
            className="btn"
            style={{
              background: 'rgba(168, 85, 247, 0.15)',
              color: 'var(--accent)',
              border: '1px solid rgba(168, 85, 247, 0.3)',
              padding: '7px 14px',
              fontSize: 13,
            }}
          >
            🖨️ Print Report
          </button>
          <button
            onClick={fetchReport}
            className="btn btn-primary"
            style={{ padding: '7px 14px', fontSize: 13 }}
            disabled={loading}
          >
            {loading ? 'Refreshing…' : '🔄 Refresh'}
          </button>
        </div>
      </header>

      {/* Page Content */}
      <div className="page-content">
        {/* Controls Card: Store, Date Presets, Status Filter */}
        <div
          style={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius)',
            padding: 20,
            marginBottom: 24,
            display: 'flex',
            flexDirection: 'column',
            gap: 16,
          }}
        >
          {/* Top Row: Store Selector + Status Filter */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 16,
            }}
          >
            {/* Store Maintenance Selector */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-muted)' }}>
                🏪 Store:
              </span>
              {isSuperadmin ? (
                <select
                  value={selectedStoreId}
                  onChange={(e) => {
                    setSelectedStoreId(e.target.value);
                    if (typeof window !== 'undefined') {
                      localStorage.setItem('admin_selected_store', e.target.value);
                    }
                  }}
                  style={{
                    background: 'var(--bg-secondary)',
                    border: '1px solid var(--accent)',
                    color: 'var(--text-primary)',
                    padding: '8px 14px',
                    borderRadius: 8,
                    fontSize: 13,
                    fontWeight: 600,
                    outline: 'none',
                    minWidth: 180,
                  }}
                >
                  {stores.map((s) => (
                    <option key={s._id} value={s._id}>
                      🏪 {s.name}
                    </option>
                  ))}
                </select>
              ) : (
                <div
                  style={{
                    background: 'var(--accent-glow)',
                    border: '1px solid rgba(168, 85, 247, 0.3)',
                    color: 'var(--accent)',
                    padding: '6px 14px',
                    borderRadius: 8,
                    fontSize: 13,
                    fontWeight: 700,
                  }}
                >
                  🏪 {user?.store?.name || 'Your Store'}
                </div>
              )}

              {/* Order Status Filter */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginLeft: 10 }}>
                <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-muted)' }}>
                  📦 Status:
                </span>
                <select
                  value={statusFilter}
                  onChange={(e: any) => setStatusFilter(e.target.value)}
                  style={{
                    background: 'var(--bg-secondary)',
                    border: '1px solid var(--border)',
                    color: 'var(--text-primary)',
                    padding: '8px 12px',
                    borderRadius: 8,
                    fontSize: 13,
                    outline: 'none',
                  }}
                >
                  <option value="non_cancelled">Non-Cancelled (Delivered, Confirmed, Pending)</option>
                  <option value="delivered">Delivered Only (Completed)</option>
                  <option value="all">All Orders (Including Cancelled)</option>
                </select>
              </div>
            </div>

            {/* Currently Displaying Badge */}
            <div
              style={{
                fontSize: 12,
                color: 'var(--text-muted)',
                background: 'var(--bg-secondary)',
                padding: '6px 12px',
                borderRadius: 20,
                border: '1px solid var(--border)',
              }}
            >
              Filtering for:{' '}
              <strong style={{ color: 'var(--text-primary)' }}>
                {reportData?.filter.storeName || 'All Stores'}
              </strong>{' '}
              ·{' '}
              <strong style={{ color: 'var(--accent)' }}>
                {reportData?.filter.startDate && reportData?.filter.endDate
                  ? `${reportData.filter.startDate} to ${reportData.filter.endDate}`
                  : 'All Time'}
              </strong>
            </div>
          </div>

          {/* Bottom Row: Date Presets & Custom Pickers */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 12,
              paddingTop: 12,
              borderTop: '1px solid var(--border)',
            }}
          >
            {/* Presets */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-muted)', marginRight: 4 }}>
                📅 Date Range:
              </span>
              {[
                { id: 'today', label: 'Today' },
                { id: 'yesterday', label: 'Yesterday' },
                { id: '7days', label: 'Last 7 Days' },
                { id: '30days', label: 'Last 30 Days' },
                { id: 'this_month', label: 'This Month' },
                { id: 'all', label: 'All Time' },
              ].map((p) => {
                const isActive = datePreset === p.id;
                return (
                  <button
                    key={p.id}
                    onClick={() => applyPreset(p.id as any)}
                    style={{
                      background: isActive ? 'var(--accent)' : 'var(--bg-secondary)',
                      color: isActive ? '#ffffff' : 'var(--text-secondary)',
                      border: `1px solid ${isActive ? 'var(--accent)' : 'var(--border)'}`,
                      padding: '5px 12px',
                      borderRadius: 20,
                      fontSize: 12,
                      fontWeight: isActive ? 700 : 500,
                      cursor: 'pointer',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>

            {/* Custom Date Pickers */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>From:</span>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => {
                    setDatePreset('custom');
                    setStartDate(e.target.value);
                  }}
                  style={{
                    background: 'var(--bg-secondary)',
                    border: '1px solid var(--border)',
                    color: 'var(--text-primary)',
                    padding: '6px 10px',
                    borderRadius: 6,
                    fontSize: 12,
                    outline: 'none',
                  }}
                />
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>To:</span>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => {
                    setDatePreset('custom');
                    setEndDate(e.target.value);
                  }}
                  style={{
                    background: 'var(--bg-secondary)',
                    border: '1px solid var(--border)',
                    color: 'var(--text-primary)',
                    padding: '6px 10px',
                    borderRadius: 6,
                    fontSize: 12,
                    outline: 'none',
                  }}
                />
              </div>

              {(startDate || endDate) && datePreset !== 'all' && (
                <button
                  onClick={() => applyPreset('all')}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--danger)',
                    fontSize: 12,
                    cursor: 'pointer',
                    textDecoration: 'underline',
                  }}
                >
                  Clear
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Executive Summary Metric Cards */}
        {reportData && (
          <div className="stats-grid">
            <div className="stat-card">
              <div className="stat-icon green">💰</div>
              <div className="stat-info">
                <div className="stat-label">Total Category Sales</div>
                <div className="stat-value" style={{ color: '#22c55e' }}>
                  ₹{reportData.summary.totalRevenue.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
                  Across {reportData.summary.totalOrders} total orders
                </div>
              </div>
            </div>

            <div className="stat-card">
              <div className="stat-icon purple">📦</div>
              <div className="stat-info">
                <div className="stat-label">Total Units Sold</div>
                <div className="stat-value" style={{ color: 'var(--accent)' }}>
                  {reportData.summary.totalQuantity.toLocaleString()}
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
                  Avg ₹{reportData.summary.averageOrderValue.toFixed(0)} per order
                </div>
              </div>
            </div>

            <div className="stat-card">
              <div className="stat-icon blue">🏆</div>
              <div className="stat-info">
                <div className="stat-label">Top Selling Category</div>
                <div
                  className="stat-value"
                  style={{
                    fontSize: 18,
                    color: '#3b82f6',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {reportData.summary.topCategory ? (
                    <>
                      <span>{reportData.summary.topCategory.icon} </span>
                      {reportData.summary.topCategory.category}
                    </>
                  ) : (
                    'None'
                  )}
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
                  {reportData.summary.topCategory
                    ? `₹${reportData.summary.topCategory.revenue.toLocaleString()} (${reportData.summary.topCategory.percentageOfTotal}%)`
                    : 'No sales recorded'}
                </div>
              </div>
            </div>

            <div className="stat-card">
              <div className="stat-icon amber">🏷️</div>
              <div className="stat-info">
                <div className="stat-label">Active Categories</div>
                <div className="stat-value" style={{ color: '#f59e0b' }}>
                  {reportData.summary.totalCategories}
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
                  {reportData.summary.topProduct
                    ? `Top item: ${reportData.summary.topProduct.name}`
                    : 'With sales in period'}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* View Tabs */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 20,
            borderBottom: '1px solid var(--border)',
            paddingBottom: 10,
          }}
        >
          <div style={{ display: 'flex', gap: 10 }}>
            <button
              onClick={() => setActiveTab('categories')}
              style={{
                background: activeTab === 'categories' ? 'var(--accent)' : 'transparent',
                color: activeTab === 'categories' ? '#ffffff' : 'var(--text-secondary)',
                border: 'none',
                padding: '8px 16px',
                borderRadius: 8,
                fontWeight: 700,
                fontSize: 14,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              🏷️ Category Summary ({reportData?.categories.length || 0})
            </button>

            <button
              onClick={() => setActiveTab('daily')}
              style={{
                background: activeTab === 'daily' ? 'var(--accent)' : 'transparent',
                color: activeTab === 'daily' ? '#ffffff' : 'var(--text-secondary)',
                border: 'none',
                padding: '8px 16px',
                borderRadius: 8,
                fontWeight: 700,
                fontSize: 14,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              📅 Daily Breakdown ({reportData?.dailyBreakdown.length || 0} days)
            </button>

            {isSuperadmin && !selectedStoreId && (
              <button
                onClick={() => setActiveTab('stores')}
                style={{
                  background: activeTab === 'stores' ? 'var(--accent)' : 'transparent',
                  color: activeTab === 'stores' ? '#ffffff' : 'var(--text-secondary)',
                  border: 'none',
                  padding: '8px 16px',
                  borderRadius: 8,
                  fontWeight: 700,
                  fontSize: 14,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                🏪 Store Comparison ({reportData?.storesSummary.length || 0})
              </button>
            )}
          </div>

          {activeTab === 'categories' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <input
                type="text"
                placeholder="🔍 Search category..."
                value={categorySearch}
                onChange={(e) => setCategorySearch(e.target.value)}
                style={{
                  background: 'var(--bg-secondary)',
                  border: '1px solid var(--border)',
                  color: 'var(--text-primary)',
                  padding: '6px 12px',
                  borderRadius: 8,
                  fontSize: 13,
                  outline: 'none',
                  width: 180,
                }}
              />
            </div>
          )}
        </div>

        {/* Loading Indicator */}
        {loading && (
          <div style={{ textAlign: 'center', padding: '60px 20px', color: 'var(--text-muted)' }}>
            <div style={{ fontSize: 32, marginBottom: 12 }}>⏳</div>
            <div style={{ fontSize: 16, fontWeight: 600 }}>Calculating Category Sales Report…</div>
            <div style={{ fontSize: 13 }}>Aggregating store orders, volume and product breakdown</div>
          </div>
        )}

        {/* Tab 1: Categories View */}
        {!loading && activeTab === 'categories' && reportData && (
          <div>
            {filteredCategories.length === 0 ? (
              <div
                style={{
                  textAlign: 'center',
                  padding: '60px 20px',
                  background: 'var(--bg-card)',
                  borderRadius: 'var(--radius)',
                  border: '1px solid var(--border)',
                }}
              >
                <div style={{ fontSize: 40, marginBottom: 12 }}>📦</div>
                <h3 style={{ fontSize: 18, color: 'var(--text-primary)', marginBottom: 6 }}>
                  No Category Sales Found
                </h3>
                <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                  No orders match the selected store, date range, or status filter.
                </p>
              </div>
            ) : (
              <div
                style={{
                  background: 'var(--bg-card)',
                  borderRadius: 'var(--radius)',
                  border: '1px solid var(--border)',
                  overflow: 'hidden',
                }}
              >
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                  <thead>
                    <tr style={{ background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border)' }}>
                      <th
                        onClick={() => {
                          if (sortBy === 'name') setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
                          else { setSortBy('name'); setSortOrder('asc'); }
                        }}
                        style={{ padding: '14px 18px', fontSize: 12, color: 'var(--text-muted)', cursor: 'pointer' }}
                      >
                        Category {sortBy === 'name' ? (sortOrder === 'asc' ? '▲' : '▼') : ''}
                      </th>
                      <th
                        onClick={() => {
                          if (sortBy === 'revenue') setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
                          else { setSortBy('revenue'); setSortOrder('desc'); }
                        }}
                        style={{ padding: '14px 18px', fontSize: 12, color: 'var(--text-muted)', cursor: 'pointer' }}
                      >
                        Total Revenue (₹) {sortBy === 'revenue' ? (sortOrder === 'asc' ? '▲' : '▼') : ''}
                      </th>
                      <th
                        onClick={() => {
                          if (sortBy === 'quantity') setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
                          else { setSortBy('quantity'); setSortOrder('desc'); }
                        }}
                        style={{ padding: '14px 18px', fontSize: 12, color: 'var(--text-muted)', cursor: 'pointer' }}
                      >
                        Units Sold {sortBy === 'quantity' ? (sortOrder === 'asc' ? '▲' : '▼') : ''}
                      </th>
                      <th
                        onClick={() => {
                          if (sortBy === 'orders') setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
                          else { setSortBy('orders'); setSortOrder('desc'); }
                        }}
                        style={{ padding: '14px 18px', fontSize: 12, color: 'var(--text-muted)', cursor: 'pointer' }}
                      >
                        Orders Count {sortBy === 'orders' ? (sortOrder === 'asc' ? '▲' : '▼') : ''}
                      </th>
                      <th style={{ padding: '14px 18px', fontSize: 12, color: 'var(--text-muted)' }}>
                        Revenue Share (%)
                      </th>
                      <th style={{ padding: '14px 18px', fontSize: 12, color: 'var(--text-muted)' }}>
                        Avg Unit Price
                      </th>
                      <th style={{ padding: '14px 18px', fontSize: 12, color: 'var(--text-muted)', textAlign: 'right' }}>
                        Products Breakdown
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredCategories.map((cat, idx) => {
                      const isExpanded = expandedCategory === cat.category;
                      return (
                        <tr
                          key={cat.category}
                          style={{
                            borderBottom: '1px solid var(--border)',
                            background: idx % 2 === 0 ? 'transparent' : 'rgba(255,255,255,0.01)',
                          }}
                        >
                          <td style={{ padding: '14px 18px', verticalAlign: 'middle' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                              <span style={{ fontSize: 20 }}>{cat.icon || '🏷️'}</span>
                              <div>
                                <div style={{ fontWeight: 700, fontSize: 14, color: 'var(--text-primary)' }}>
                                  {cat.category}
                                </div>
                                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                                  {cat.productsCount} distinct products sold
                                </div>
                              </div>
                            </div>
                          </td>

                          <td style={{ padding: '14px 18px', verticalAlign: 'middle' }}>
                            <div style={{ fontWeight: 800, fontSize: 15, color: '#22c55e' }}>
                              ₹{cat.revenue.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                            </div>
                          </td>

                          <td style={{ padding: '14px 18px', verticalAlign: 'middle' }}>
                            <span
                              style={{
                                background: 'rgba(168, 85, 247, 0.1)',
                                color: 'var(--accent)',
                                padding: '4px 10px',
                                borderRadius: 12,
                                fontWeight: 700,
                                fontSize: 13,
                              }}
                            >
                              {cat.quantitySold} units
                            </span>
                          </td>

                          <td style={{ padding: '14px 18px', verticalAlign: 'middle' }}>
                            <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                              {cat.ordersCount} orders
                            </span>
                          </td>

                          <td style={{ padding: '14px 18px', verticalAlign: 'middle', width: 170 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                              <div
                                style={{
                                  flex: 1,
                                  height: 8,
                                  background: 'var(--bg-secondary)',
                                  borderRadius: 4,
                                  overflow: 'hidden',
                                }}
                              >
                                <div
                                  style={{
                                    height: '100%',
                                    width: `${Math.min(100, cat.percentageOfTotal)}%`,
                                    background:
                                      cat.percentageOfTotal > 30
                                        ? '#22c55e'
                                        : cat.percentageOfTotal > 15
                                        ? 'var(--accent)'
                                        : '#3b82f6',
                                    borderRadius: 4,
                                  }}
                                />
                              </div>
                              <span style={{ fontSize: 12, fontWeight: 700, minWidth: 42 }}>
                                {cat.percentageOfTotal}%
                              </span>
                            </div>
                          </td>

                          <td style={{ padding: '14px 18px', verticalAlign: 'middle', fontSize: 13, color: 'var(--text-secondary)' }}>
                            ₹{cat.averagePrice.toFixed(1)}
                          </td>

                          <td style={{ padding: '14px 18px', verticalAlign: 'middle', textAlign: 'right' }}>
                            <button
                              onClick={() => setExpandedCategory(isExpanded ? null : cat.category)}
                              style={{
                                background: isExpanded ? 'var(--accent)' : 'var(--bg-secondary)',
                                color: isExpanded ? '#fff' : 'var(--text-primary)',
                                border: `1px solid ${isExpanded ? 'var(--accent)' : 'var(--border)'}`,
                                padding: '6px 12px',
                                borderRadius: 6,
                                fontSize: 12,
                                fontWeight: 600,
                                cursor: 'pointer',
                              }}
                            >
                              {isExpanded ? 'Hide Items ▲' : `View Items (${cat.productsCount}) ▼`}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>

                {/* Expanded Category Products Drawer / Accordion */}
                {expandedCategory && (
                  <div
                    style={{
                      background: 'var(--bg-secondary)',
                      padding: 20,
                      borderTop: '2px solid var(--accent)',
                    }}
                  >
                    {(() => {
                      const selectedCatObj = filteredCategories.find((c) => c.category === expandedCategory);
                      if (!selectedCatObj) return null;
                      return (
                        <div>
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              marginBottom: 14,
                            }}
                          >
                            <h4 style={{ margin: 0, fontSize: 15, color: 'var(--text-primary)' }}>
                              {selectedCatObj.icon} Products in {selectedCatObj.category} ({selectedCatObj.products.length} items)
                            </h4>
                            <button
                              onClick={() => setExpandedCategory(null)}
                              style={{
                                background: 'transparent',
                                border: 'none',
                                color: 'var(--text-muted)',
                                cursor: 'pointer',
                                fontSize: 13,
                              }}
                            >
                              ✕ Close
                            </button>
                          </div>

                          <div
                            style={{
                              display: 'grid',
                              gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
                              gap: 12,
                            }}
                          >
                            {selectedCatObj.products.map((p, pIdx) => (
                              <div
                                key={pIdx}
                                style={{
                                  background: 'var(--bg-card)',
                                  border: '1px solid var(--border)',
                                  borderRadius: 8,
                                  padding: 12,
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                }}
                              >
                                <div style={{ flex: 1, marginRight: 10 }}>
                                  <div
                                    style={{
                                      fontSize: 13,
                                      fontWeight: 600,
                                      color: 'var(--text-primary)',
                                      marginBottom: 4,
                                      whiteSpace: 'nowrap',
                                      overflow: 'hidden',
                                      textOverflow: 'ellipsis',
                                    }}
                                  >
                                    {p.name}
                                  </div>
                                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                                    {p.quantity} units sold
                                  </div>
                                </div>
                                <div style={{ textAlign: 'right' }}>
                                  <div style={{ fontWeight: 800, fontSize: 14, color: '#22c55e' }}>
                                    ₹{p.revenue.toLocaleString()}
                                  </div>
                                  <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                                    ₹{(p.revenue / (p.quantity || 1)).toFixed(0)} / unit
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Daily Breakdown View */}
        {!loading && activeTab === 'daily' && reportData && (
          <div>
            {reportData.dailyBreakdown.length === 0 ? (
              <div
                style={{
                  textAlign: 'center',
                  padding: '60px 20px',
                  background: 'var(--bg-card)',
                  borderRadius: 'var(--radius)',
                  border: '1px solid var(--border)',
                }}
              >
                <div style={{ fontSize: 40, marginBottom: 12 }}>📅</div>
                <h3 style={{ fontSize: 18, color: 'var(--text-primary)', marginBottom: 6 }}>
                  No Daily Sales Recorded
                </h3>
                <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                  Try selecting a broader date range or changing your status filter.
                </p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {reportData.dailyBreakdown.map((day) => {
                  const isDayExpanded = expandedDay === day.date;
                  const dateObj = new Date(day.date + 'T00:00:00');
                  const dateFormatted = dateObj.toLocaleDateString('en-IN', {
                    weekday: 'short',
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  });

                  return (
                    <div
                      key={day.date}
                      style={{
                        background: 'var(--bg-card)',
                        border: '1px solid var(--border)',
                        borderRadius: 'var(--radius)',
                        overflow: 'hidden',
                      }}
                    >
                      {/* Day Header Bar */}
                      <div
                        onClick={() => setExpandedDay(isDayExpanded ? null : day.date)}
                        style={{
                          padding: '16px 20px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          cursor: 'pointer',
                          background: isDayExpanded ? 'var(--bg-secondary)' : 'transparent',
                          transition: 'background 0.15s ease',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                          <span style={{ fontSize: 22 }}>📅</span>
                          <div>
                            <div style={{ fontWeight: 800, fontSize: 16, color: 'var(--text-primary)' }}>
                              {dateFormatted}
                            </div>
                            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                              {day.ordersCount} orders · Top Category:{' '}
                              <strong style={{ color: 'var(--accent)' }}>{day.topCategory}</strong> (₹{day.topCategoryRevenue})
                            </div>
                          </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
                          <div style={{ textAlign: 'right' }}>
                            <div style={{ fontWeight: 800, fontSize: 17, color: '#22c55e' }}>
                              ₹{day.revenue.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                            </div>
                            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                              {day.quantity} items sold
                            </div>
                          </div>
                          <span style={{ fontSize: 14, color: 'var(--text-muted)' }}>
                            {isDayExpanded ? '▲' : '▼'}
                          </span>
                        </div>
                      </div>

                      {/* Day Categories List */}
                      {isDayExpanded && (
                        <div
                          style={{
                            padding: '14px 20px 20px',
                            borderTop: '1px solid var(--border)',
                            background: 'var(--bg-secondary)',
                          }}
                        >
                          <div
                            style={{
                              fontSize: 12,
                              fontWeight: 700,
                              color: 'var(--text-muted)',
                              textTransform: 'uppercase',
                              letterSpacing: 0.5,
                              marginBottom: 10,
                            }}
                          >
                            Category Breakdown for {dateFormatted}:
                          </div>

                          <div
                            style={{
                              display: 'grid',
                              gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))',
                              gap: 10,
                            }}
                          >
                            {day.categories.map((dc, dcIdx) => (
                              <div
                                key={dcIdx}
                                style={{
                                  background: 'var(--bg-card)',
                                  border: '1px solid var(--border)',
                                  borderRadius: 8,
                                  padding: 12,
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                }}
                              >
                                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                  <span style={{ fontSize: 18 }}>{dc.icon || '🏷️'}</span>
                                  <div>
                                    <div style={{ fontWeight: 600, fontSize: 13, color: 'var(--text-primary)' }}>
                                      {dc.category}
                                    </div>
                                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                                      {dc.quantity} units · {dc.ordersCount} orders
                                    </div>
                                  </div>
                                </div>
                                <div style={{ fontWeight: 800, fontSize: 14, color: '#22c55e' }}>
                                  ₹{dc.revenue.toLocaleString()}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Tab 3: Stores Comparison View */}
        {!loading && activeTab === 'stores' && reportData && isSuperadmin && (
          <div>
            <div
              style={{
                background: 'var(--bg-card)',
                borderRadius: 'var(--radius)',
                border: '1px solid var(--border)',
                overflow: 'hidden',
              }}
            >
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                <thead>
                  <tr style={{ background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border)' }}>
                    <th style={{ padding: '14px 18px', fontSize: 12, color: 'var(--text-muted)' }}>Store Name</th>
                    <th style={{ padding: '14px 18px', fontSize: 12, color: 'var(--text-muted)' }}>Total Revenue (₹)</th>
                    <th style={{ padding: '14px 18px', fontSize: 12, color: 'var(--text-muted)' }}>Units Sold</th>
                    <th style={{ padding: '14px 18px', fontSize: 12, color: 'var(--text-muted)' }}>Orders Count</th>
                    <th style={{ padding: '14px 18px', fontSize: 12, color: 'var(--text-muted)' }}>Top Selling Category</th>
                    <th style={{ padding: '14px 18px', fontSize: 12, color: 'var(--text-muted)', textAlign: 'right' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {reportData.storesSummary.map((st) => (
                    <tr key={st.storeId} style={{ borderBottom: '1px solid var(--border)' }}>
                      <td style={{ padding: '14px 18px', fontWeight: 700, fontSize: 14 }}>
                        🏪 {st.storeName}
                      </td>
                      <td style={{ padding: '14px 18px', fontWeight: 800, fontSize: 15, color: '#22c55e' }}>
                        ₹{st.revenue.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </td>
                      <td style={{ padding: '14px 18px', fontSize: 13 }}>
                        {st.quantity} units
                      </td>
                      <td style={{ padding: '14px 18px', fontSize: 13 }}>
                        {st.ordersCount} orders
                      </td>
                      <td style={{ padding: '14px 18px', fontSize: 13, color: 'var(--accent)', fontWeight: 600 }}>
                        {st.topCategory}
                      </td>
                      <td style={{ padding: '14px 18px', textAlign: 'right' }}>
                        <button
                          onClick={() => {
                            setSelectedStoreId(st.storeId);
                            setActiveTab('categories');
                          }}
                          style={{
                            background: 'var(--accent-glow)',
                            color: 'var(--accent)',
                            border: '1px solid rgba(168, 85, 247, 0.3)',
                            padding: '6px 12px',
                            borderRadius: 6,
                            fontSize: 12,
                            fontWeight: 600,
                            cursor: 'pointer',
                          }}
                        >
                          View Store Report →
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
}
