import axios from 'axios';

const configuredApiBase = process.env.NEXT_PUBLIC_API_URL?.trim();
export const API_BASE = configuredApiBase || '/api-proxy';

export const api = axios.create({
  baseURL: API_BASE,
});

// Request interceptor to attach JWT token
api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('auth_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
}, (error) => {
  return Promise.reject(error);
});

// Response interceptor to handle 401 (expired/invalid token)
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (
      error.response?.status === 401 &&
      typeof window !== 'undefined' &&
      !window.location.pathname.includes('/login')
    ) {
      localStorage.removeItem('auth_token');
      localStorage.removeItem('auth_user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// Auth
export const login = (data: object) => api.post('/auth/login', data);

// Users
export const getUsers = () => api.get('/users');
export const getUser = (id: string) => api.get(`/users/${id}`);
export const createUser = (data: object) => api.post('/users', data);
export const updateUser = (id: string, data: object) => api.patch(`/users/${id}`, data);
export const deleteUser = (id: string) => api.delete(`/users/${id}`);

// Stores
export const getStores = (params?: any) => api.get('/stores', { params });
export const getStore = (id: string) => api.get(`/stores/${id}`);
export const createStore = (data: object) => api.post('/stores', data);
export const updateStore = (id: string, data: object) => api.patch(`/stores/${id}`, data);
export const deleteStore = (id: string) => api.delete(`/stores/${id}`);

// Products
export const getProducts = (params?: any) => api.get('/products', { params });
export const getProduct = (id: string) => api.get(`/products/${id}`);
export const createProduct = (data: object) => api.post('/products', data);
export const updateProduct = (id: string, data: object) => api.patch(`/products/${id}`, data);
export const deleteProduct = (id: string) => api.delete(`/products/${id}`);
export const getProductStats = (params?: any) => api.get('/products/stats', { params });

// Orders
export const getOrders = (params?: any) => api.get('/orders', { params });
export const getOrder = (id: string) => api.get(`/orders/${id}`);
export const updateOrderStatus = (id: string, status: string) =>
  api.patch(`/orders/${id}/status`, { status });
export const getOrderStats = (params?: any) => api.get('/orders/stats', { params });
export const getCategorySalesReport = (params?: any) => api.get('/orders/reports/category-sales', { params });

// Categories
export const getCategories = (params?: any) => api.get('/categories', { params });
export const getMainCategories = (params?: any) => api.get('/categories/main-categories', { params });
export const updateMainCategoryIcon = (data: { mainCategory: string; icon: string; store?: string }) =>
  api.patch('/categories/main-category-icon', data);
export const updateMainCategoryOrder = (data: { mainCategory: string; sortOrder: number; store?: string }) =>
  api.patch('/categories/main-category-order', data);
export const reorderMainCategories = (data: { orders: { name: string; sortOrder: number }[]; store?: string }) =>
  api.patch('/categories/main-categories-reorder', data);
export const createCategory = (data: { name: string; icon?: string; showOnApp?: boolean; image?: string; images?: string[]; sortOrder?: number; store?: string; mainCategory?: string; mainCategoryIcon?: string }) => api.post('/categories', data);
export const updateCategory = (id: string, data: { name?: string; icon?: string; showOnApp?: boolean; image?: string; images?: string[]; sortOrder?: number; store?: string; mainCategory?: string; mainCategoryIcon?: string }) =>
  api.patch(`/categories/${id}`, data);
export const deleteCategory = (id: string) => api.delete(`/categories/${id}`);

// Subcategories
export const getSubcategories = (categoryId?: string, storeId?: string) => api.get('/subcategories', { params: { categoryId, store: storeId } });
export const getSubcategory = (id: string) => api.get(`/subcategories/${id}`);
export const createSubcategory = (data: { parentCategoryId: string; name: string; icon?: string; image?: string; images?: string[]; sortOrder?: number; showOnApp?: boolean; store?: string }) => api.post('/subcategories', data);
export const updateSubcategory = (id: string, data: { parentCategoryId?: string; name?: string; icon?: string; image?: string; images?: string[]; sortOrder?: number; showOnApp?: boolean; store?: string }) => api.patch(`/subcategories/${id}`, data);
export const deleteSubcategory = (id: string) => api.delete(`/subcategories/${id}`);

// Settings
export const getSettings = (params?: any) => api.get('/settings', { params });
export const updateSettings = (data: object, params?: any) => api.put('/settings', data, { params });

// Feedback
export const getFeedback = () => api.get('/feedback');
export const deleteFeedback = (id: string) => api.delete(`/feedback/${id}`);

// Database Backup & Restore
export const exportDatabaseBackup = () => api.get('/backup/export');
export const restoreDatabaseBackup = (data: any) => api.post('/backup/restore', data);
