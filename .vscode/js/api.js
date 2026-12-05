/**
 * Reusable REST API service layer for ECROP-zp.
 * Handles JWT token storage, JSON & FormData requests, and uniform error normalization.
 */
(function initApi() {
  const TOKEN_KEY = 'ecrop_jwt_token';
  const USER_KEY = 'ecrop_current_user';

  function getBaseUrl() {
    return (window.ECROP_ENV && window.ECROP_ENV.API_BASE_URL) || 'http://localhost:5000/api';
  }

  function getToken() {
    return localStorage.getItem(TOKEN_KEY) || '';
  }

  function setSession(token, user) {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
  }

  function clearSession() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  }

  function getStoredUser() {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  async function request(endpoint, options = {}) {
    const url = `${getBaseUrl()}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;
    const headers = Object.assign({}, options.headers || {});
    const token = getToken();

    if (token && !headers.Authorization) {
      headers.Authorization = `Bearer ${token}`;
    }

    const isFormData = options.body instanceof FormData;
    if (!isFormData && options.body && typeof options.body === 'object') {
      headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(options.body);
    }

    const response = await fetch(url, {
      ...options,
      headers,
      credentials: 'include'
    });

    let payload = {};
    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      payload = await response.json();
    } else {
      const text = await response.text();
      payload = { message: text || response.statusText };
    }

    if (!response.ok || payload.success === false) {
      if (response.status === 401 && !endpoint.includes('/auth/login')) {
        clearSession();
      }
      const error = new Error(payload.message || `Request failed (${response.status})`);
      error.status = response.status;
      error.payload = payload;
      throw error;
    }

    return payload;
  }

  window.EcropAPI = {
    getBaseUrl,
    getToken,
    getStoredUser,
    setSession,
    clearSession,

    auth: {
      register: (data) => request('/auth/register', { method: 'POST', body: data }),
      login: (data) => request('/auth/login', { method: 'POST', body: data }),
      logout: () => request('/auth/logout', { method: 'POST' }),
      me: () => request('/auth/me'),
      forgotPassword: (email) => request('/auth/forgot-password', { method: 'POST', body: { email } }),
      resetPassword: (token, password) =>
        request(`/auth/reset-password/${encodeURIComponent(token)}`, { method: 'POST', body: { password } })
    },

    users: {
      getProfile: () => request('/users/profile'),
      updateProfile: (data) => request('/users/profile', { method: 'PUT', body: data }),
      changePassword: (data) => request('/users/change-password', { method: 'PUT', body: data }),
      getBuyerRequests: () => request('/users/buyer-requests'),
      createBuyerRequest: (data) => request('/users/buyer-requests', { method: 'POST', body: data })
    },

    categories: {
      list: (includeInactive = false) =>
        request(`/categories${includeInactive ? '?includeInactive=true' : ''}`),
      create: (data) => request('/categories', { method: 'POST', body: data }),
      update: (id, data) => request(`/categories/${id}`, { method: 'PUT', body: data }),
      remove: (id) => request(`/categories/${id}`, { method: 'DELETE' })
    },

    products: {
      list: (params = {}) => {
        const qs = new URLSearchParams();
        Object.entries(params).forEach(([k, v]) => {
          if (v !== undefined && v !== null && v !== '') qs.set(k, v);
        });
        const queryStr = qs.toString();
        return request(`/products${queryStr ? `?${queryStr}` : ''}`);
      },
      featured: () => request('/products/featured'),
      getById: (id) => request(`/products/${id}`),
      create: (formData) => request('/products', { method: 'POST', body: formData }),
      update: (id, formData) => request(`/products/${id}`, { method: 'PUT', body: formData }),
      remove: (id) => request(`/products/${id}`, { method: 'DELETE' }),
      addReview: (id, data) => request(`/products/${id}/reviews`, { method: 'POST', body: data })
    },

    cart: {
      get: () => request('/cart'),
      addItem: (productId, quantity = 1) =>
        request('/cart/items', { method: 'POST', body: { productId, quantity } }),
      updateItem: (productId, quantity) =>
        request(`/cart/items/${productId}`, { method: 'PUT', body: { quantity } }),
      bulkSync: (items) => request('/cart/bulk', { method: 'PUT', body: { items } }),
      removeItem: (productId) => request(`/cart/items/${productId}`, { method: 'DELETE' }),
      clear: () => request('/cart', { method: 'DELETE' })
    },

    wishlist: {
      get: () => request('/wishlist'),
      add: (productId) => request(`/wishlist/${productId}`, { method: 'POST' }),
      remove: (productId) => request(`/wishlist/${productId}`, { method: 'DELETE' })
    },

    orders: {
      place: (data) => request('/orders', { method: 'POST', body: data }),
      myOrders: () => request('/orders/my-orders'),
      sellerOrders: () => request('/orders/seller-orders'),
      getById: (id) => request(`/orders/${id}`),
      track: (orderNumber) => request(`/orders/track/${encodeURIComponent(orderNumber)}`),
      cancel: (id, reason) => request(`/orders/${id}/cancel`, { method: 'PATCH', body: { reason } }),
      sellerDecision: (id, data) =>
        request(`/orders/${id}/seller-decision`, { method: 'PATCH', body: data }),
      updateStatus: (id, data) => request(`/orders/${id}/status`, { method: 'PATCH', body: data })
    },

    payments: {
      config: () => request('/payments/config'),
      confirmCod: (orderId) => request('/payments/cod/confirm', { method: 'POST', body: { orderId } }),
      initiateKhalti: (orderId, returnUrl) =>
        request('/payments/khalti/initiate', { method: 'POST', body: { orderId, returnUrl } }),
      verifyKhalti: (pidx, orderId) =>
        request('/payments/khalti/verify', { method: 'POST', body: { pidx, orderId } }),
      createStripeIntent: (orderId) =>
        request('/payments/stripe/create-intent', { method: 'POST', body: { orderId } }),
      verifyStripe: (paymentIntentId, orderId) =>
        request('/payments/stripe/verify', { method: 'POST', body: { paymentIntentId, orderId } }),
      myPayments: () => request('/payments/my'),
      orderStatus: (orderId) => request(`/payments/order/${orderId}`)
    },

    admin: {
      stats: () => request('/admin/stats'),
      users: () => request('/admin/users'),
      updateUser: (id, data) => request(`/admin/users/${id}`, { method: 'PATCH', body: data }),
      orders: (status = '') => request(`/admin/orders${status ? `?status=${encodeURIComponent(status)}` : ''}`),
      payments: () => request('/admin/payments')
    }
  };
})();
