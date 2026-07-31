import axios from 'axios';

const configuredApiBase = process.env.NEXT_PUBLIC_API_URL?.trim();
export const API_BASE = configuredApiBase || '/api-proxy';

export const api = axios.create({
  baseURL: API_BASE,
});

// Products
export const getProducts = (params?: any) => api.get('/products', { params });
export const getProduct = (id: string) => api.get(`/products/${id}`);
export const createProduct = (data: object) => api.post('/products', data);
export const updateProduct = (id: string, data: object) => api.patch(`/products/${id}`, data);
export const deleteProduct = (id: string) => api.delete(`/products/${id}`);
export const getProductStats = () => api.get('/products/stats');

// Orders
export const getOrders = () => api.get('/orders');
export const getOrder = (id: string) => api.get(`/orders/${id}`);
export const updateOrderStatus = (id: string, status: string) =>
  api.patch(`/orders/${id}/status`, { status });
export const getOrderStats = () => api.get('/orders/stats');

// Categories
export const getCategories = () => api.get('/categories');
export const createCategory = (data: { name: string; icon?: string; showOnApp?: boolean; image?: string; images?: string[]; sortOrder?: number }) => api.post('/categories', data);
export const updateCategory = (id: string, data: { name?: string; icon?: string; showOnApp?: boolean; image?: string; images?: string[]; sortOrder?: number }) =>
  api.patch(`/categories/${id}`, data);
export const deleteCategory = (id: string) => api.delete(`/categories/${id}`);
// Subcategories
export const getSubcategories = (categoryId?: string) => api.get('/subcategories' + (categoryId ? `?categoryId=${categoryId}` : ''));
export const createSubcategory = (data: { parentCategoryId: string; name: string; icon?: string; image?: string; images?: string[]; sortOrder?: number; showOnApp?: boolean }) => api.post('/subcategories', data);
export const updateSubcategory = (id: string, data: { name?: string; icon?: string; image?: string; images?: string[]; sortOrder?: number; showOnApp?: boolean }) => api.patch(`/subcategories/${id}`, data);
export const deleteSubcategory = (id: string) => api.delete(`/subcategories/${id}`);

// Settings
export const getSettings = () => api.get('/settings');
export const updateSettings = (data: object) => api.put('/settings', data);

// Feedback
export const getFeedback = () => api.get('/feedback');
export const deleteFeedback = (id: string) => api.delete(`/feedback/${id}`);


