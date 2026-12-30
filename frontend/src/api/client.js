const API_URL = import.meta.env.VITE_API_URL || '/api';

function getToken() {
  return localStorage.getItem('token');
}

async function request(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_URL}${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(data.error || 'Something went wrong');
  }
  return data;
}

export const api = {
  login: (username, password) =>
    request('/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) }),

  getDashboard: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/dashboard${qs ? `?${qs}` : ''}`);
  },

  getCustomers: () => request('/customers'),
  getCustomer: (id, params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/customers/${id}${qs ? `?${qs}` : ''}`);
  },
  createCustomer: (payload) =>
    request('/customers', { method: 'POST', body: JSON.stringify(payload) }),
  updateCustomer: (id, payload) =>
    request(`/customers/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteCustomer: (id) => request(`/customers/${id}`, { method: 'DELETE' }),

  getTransactions: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/transactions${qs ? `?${qs}` : ''}`);
  },
  createTransaction: (payload) =>
    request('/transactions', { method: 'POST', body: JSON.stringify(payload) }),
  updateTransaction: (id, payload) =>
    request(`/transactions/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteTransaction: (id) => request(`/transactions/${id}`, { method: 'DELETE' }),

  getRetailProducts: () => request('/retail/products'),
  createRetailProduct: (payload) =>
    request('/retail/products', { method: 'POST', body: JSON.stringify(payload) }),
  updateRetailProduct: (id, payload) =>
    request(`/retail/products/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteRetailProduct: (id) => request(`/retail/products/${id}`, { method: 'DELETE' }),

  getRetailBills: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/retail/bills${qs ? `?${qs}` : ''}`);
  },
  createRetailBill: (payload) =>
    request('/retail/bills', { method: 'POST', body: JSON.stringify(payload) }),
  deleteRetailBill: (id) => request(`/retail/bills/${id}`, { method: 'DELETE' }),

  getRetailOverview: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/retail/overview${qs ? `?${qs}` : ''}`);
  },

  getPurchases: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/purchases${qs ? `?${qs}` : ''}`);
  },
  createPurchase: (payload) =>
    request('/purchases', { method: 'POST', body: JSON.stringify(payload) }),
  deletePurchase: (id) => request(`/purchases/${id}`, { method: 'DELETE' }),

  getFarmers: () => request('/farmers'),
  getFarmer: (id, params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/farmers/${id}${qs ? `?${qs}` : ''}`);
  },
  createFarmer: (payload) =>
    request('/farmers', { method: 'POST', body: JSON.stringify(payload) }),
  updateFarmer: (id, payload) =>
    request(`/farmers/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteFarmer: (id) => request(`/farmers/${id}`, { method: 'DELETE' }),

  getFarmerPayments: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/farmer-payments${qs ? `?${qs}` : ''}`);
  },
  createFarmerPayment: (payload) =>
    request('/farmer-payments', { method: 'POST', body: JSON.stringify(payload) }),
  updateFarmerPayment: (id, payload) =>
    request(`/farmer-payments/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteFarmerPayment: (id) => request(`/farmer-payments/${id}`, { method: 'DELETE' }),

  getClosing: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/closing${qs ? `?${qs}` : ''}`);
  },
  saveClosingEntry: (payload) =>
    request('/closing', { method: 'POST', body: JSON.stringify(payload) }),

  getExpenditureTypes: () => request('/expenditure/types'),
  createExpenditureType: (payload) =>
    request('/expenditure/types', { method: 'POST', body: JSON.stringify(payload) }),
  deleteExpenditureType: (id) => request(`/expenditure/types/${id}`, { method: 'DELETE' }),

  createExpenditureSubcategory: (typeId, name) =>
    request(`/expenditure/types/${typeId}/subcategories`, { method: 'POST', body: JSON.stringify({ name }) }),
  deleteExpenditureSubcategory: (typeId, subId) =>
    request(`/expenditure/types/${typeId}/subcategories/${subId}`, { method: 'DELETE' }),

  getExpenditures: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/expenditure${qs ? `?${qs}` : ''}`);
  },
  getExpenditureSummary: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/expenditure/summary${qs ? `?${qs}` : ''}`);
  },
  createExpenditure: (payload) =>
    request('/expenditure', { method: 'POST', body: JSON.stringify(payload) }),
  deleteExpenditure: (id) => request(`/expenditure/${id}`, { method: 'DELETE' }),

  getUsers: () => request('/users'),
  createUser: (payload) =>
    request('/users', { method: 'POST', body: JSON.stringify(payload) }),
  deleteUser: (id) => request(`/users/${id}`, { method: 'DELETE' })
};
