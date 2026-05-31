const API_BASE_URL = process.env.REACT_APP_API_URL || 'https://fyp-code-backend.onrender.com/api';

const getAuthToken = () => localStorage.getItem('token');

export const setAuthToken = (token) => {
  if (token) {
    localStorage.setItem('token', token);
  } else {
    localStorage.removeItem('token');
  }
};

export const setUserSession = (user, token) => {
  if (user) {
    localStorage.setItem('user', JSON.stringify(user));
  }
  if (token) {
    setAuthToken(token);
  }
};

export const clearUserSession = () => {
  setAuthToken(null);
  localStorage.removeItem('user');
  localStorage.removeItem('travelport.rememberedIdentifier');
};

const getAuthHeaders = () => {
  const token = getAuthToken();
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  };
};

const normalizeFieldErrors = (errors) => {
  if (!Array.isArray(errors)) {
    return {};
  }

  return errors.reduce((acc, error) => {
    if (error?.field && error?.message && !acc[error.field]) {
      acc[error.field] = error.message;
    }
    return acc;
  }, {});
};

class ApiError extends Error {
  constructor(message, status = 500, fieldErrors = {}, raw = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fieldErrors = fieldErrors;
    this.raw = raw;
  }
}

const apiRequest = async (endpoint, options = {}) => {
  const url = `${API_BASE_URL}${endpoint}`;
  const config = {
    ...options,
    headers: {
      ...getAuthHeaders(),
      ...options.headers
    }
  };

  try {
    const response = await fetch(url, config);
    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new ApiError(
        data.message || 'An error occurred',
        response.status,
        normalizeFieldErrors(data.errors),
        data
      );
    }

    return data;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }

    throw new ApiError('Unable to connect to server. Please try again.', 500, {}, error);
  }
};

export const authAPI = {
  register: async (userData) => {
    const response = await apiRequest('/auth/register', {
      method: 'POST',
      body: JSON.stringify(userData)
    });

    if (response.success && response.data?.token && response.data?.user) {
      setUserSession(response.data.user, response.data.token);
    }

    return response;
  },

  login: async (identifier, password) => {
    const response = await apiRequest('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password })
    });

    if (response.success && response.data?.token && response.data?.user) {
      setUserSession(response.data.user, response.data.token);
    }

    return response;
  },

  loginWithGoogle: async (idToken) => {
    const response = await apiRequest('/auth/google', {
      method: 'POST',
      body: JSON.stringify({ idToken })
    });

    if (response.success && response.data?.token && response.data?.user) {
      setUserSession(response.data.user, response.data.token);
    }

    return response;
  },

  checkEmailAvailability: async (email) => {
    return apiRequest(`/auth/check-email?email=${encodeURIComponent(email)}`);
  },

  forgotPassword: async (email) => {
    return apiRequest('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email })
    });
  },

  resetPassword: async ({ token, password, confirmPassword }) => {
    return apiRequest('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ token, password, confirmPassword })
    });
  },

  logout: () => {
    clearUserSession();
  },

  getCurrentUser: async () => {
    return apiRequest('/auth/me');
  },

  updatePhone: async (phone) =>
    apiRequest('/auth/phone', {
      method: 'PATCH',
      body: JSON.stringify({ phone })
    })
};

export const routesAPI = {
  getAll: async () => apiRequest('/routes'),
  getById: async (id) => apiRequest(`/routes/${id}`),
  getPopular: async () => apiRequest('/routes/popular/list')
};

export const busesAPI = {
  search: async (filters = {}) => {
    const queryParams = new URLSearchParams();
    if (filters.from) queryParams.append('from', filters.from);
    if (filters.to) queryParams.append('to', filters.to);
    if (filters.date) queryParams.append('date', filters.date);
    if (filters.returnDate) queryParams.append('returnDate', filters.returnDate);
    if (filters.busType) queryParams.append('busType', filters.busType);
    if (filters.sortBy) queryParams.append('sortBy', filters.sortBy);

    const queryString = queryParams.toString();
    return apiRequest(`/buses${queryString ? `?${queryString}` : ''}`);
  },
  getById: async (id) => apiRequest(`/buses/${id}`)
};

export const gpsAPI = {
  getLiveBySchedule: async (scheduleId) => apiRequest(`/gps/live/${scheduleId}`),
  getHistoryBySchedule: async (scheduleId) => apiRequest(`/gps/history/${scheduleId}`)
};

export const packagesAPI = {
  getAll: async () => apiRequest('/packages'),
  getById: async (id) => apiRequest(`/packages/${id}`)
};


export const seatsAPI = {
  getBySchedule: async (scheduleId) => apiRequest(`/seats/${scheduleId}`),
  checkAvailability: async (scheduleId, seatNumbers) =>
    apiRequest('/seats/check', {
      method: 'POST',
      body: JSON.stringify({ scheduleId, seatNumbers })
    }),
  lock: async (scheduleId, seatNumbers) =>
    apiRequest(`/seats/${scheduleId}/lock`, {
      method: 'POST',
      body: JSON.stringify({ seatNumbers })
    }),
  release: async (scheduleId, seatNumbers) =>
    apiRequest(`/seats/${scheduleId}/release`, {
      method: 'POST',
      body: JSON.stringify({ seatNumbers })
    })
};

export const bookingsAPI = {
  create: async (bookingData) =>
    apiRequest('/bookings', {
      method: 'POST',
      body: JSON.stringify(bookingData)
    }),
  createRoundTrip: async (bookingData) =>
    apiRequest('/bookings/round-trip', {
      method: 'POST',
      body: JSON.stringify(bookingData)
    }),
  getMyBookings: async () => apiRequest('/bookings/my-bookings'),
  getById: async (id) => apiRequest(`/bookings/${id}`),
  cancel: async (id) =>
    apiRequest(`/bookings/${id}/cancel`, {
      method: 'PATCH'
    }),
  adminFinancialSummary: async () => apiRequest('/bookings/admin/financial-summary')
};

export const trackingAPI = {
  getTripTracking: async (tripId) => apiRequest(`/tracking/trip/${tripId}`),
  updateDriverLocation: async (payload) =>
    apiRequest('/driver/location/update', {
      method: 'POST',
      body: JSON.stringify(payload)
    })
};

export const contactAPI = {
  submit: async (formData) =>
    apiRequest('/contact', {
      method: 'POST',
      body: JSON.stringify(formData)
    })
};

export const packageBookingAPI = {
  create: async (payload) =>
    apiRequest('/contact/package-booking', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  getMyTrips: async () => apiRequest('/contact/package-booking/my-trips'),
  getAllForAdmin: async () => apiRequest('/contact/package-booking/admin/all'),
  adminAction: async (id, payload) =>
    apiRequest(`/contact/package-booking/${id}/admin-action`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    }),
  approveRefund: async (id) =>
    apiRequest(`/contact/package-booking/${id}/approve-refund`, {
      method: 'PATCH'
    }),
  initiatePayment: async (id) =>
    apiRequest(`/contact/package-booking/${id}/initiate-payment`, {
      method: 'POST'
    }),
  respondToProposal: async (id, payload) =>
    apiRequest(`/contact/package-booking/${id}/respond`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    }),
  cancel: async (id) =>
    apiRequest(`/contact/package-booking/${id}/cancel`, {
      method: 'PATCH'
    }),
  progressTrip: async (id, payload) =>
    apiRequest(`/contact/package-booking/${id}/progress`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    }),
  deleteByAdmin: async (id) =>
    apiRequest(`/contact/package-booking/${id}`, {
      method: 'DELETE'
    })
};

export const uploadAPI = {
  uploadSingle: async (file) => {
    const formData = new FormData();
    formData.append('image', file);

    const token = getAuthToken();
    const response = await fetch(`${API_BASE_URL}/upload/single`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: formData
    });

    const data = await response.json();
    if (!response.ok) {
      throw new ApiError(data.message || 'Upload failed', response.status);
    }

    return data;
  }
};

export const notificationsAPI = {
  getAll: async () => apiRequest('/notifications'),
  markAsRead: async (id) =>
    apiRequest(`/notifications/${id}/read`, {
      method: 'PATCH'
    }),
  markAllAsRead: async () =>
    apiRequest('/notifications/read-all', {
      method: 'POST'
    })
};

export const reviewsAPI = {
  submitBusReview: async (reviewData) =>
    apiRequest('/reviews/bus', {
      method: 'POST',
      body: JSON.stringify(reviewData)
    }),
  submitPackageReview: async (reviewData) =>
    apiRequest('/reviews/package', {
      method: 'POST',
      body: JSON.stringify(reviewData)
    }),
  getBusReviews: async (busId) => apiRequest(`/reviews/bus/${busId}`),
  getPackageReviews: async (packageId) => apiRequest(`/reviews/package/${packageId}`),
  adminGetAll: async () => apiRequest('/reviews/admin/all'),
  adminUpdateStatus: async (type, reviewId, status) =>
    apiRequest(`/reviews/admin/${type}/${reviewId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status })
    }),
  adminDelete: async (type, reviewId) =>
    apiRequest(`/reviews/admin/${type}/${reviewId}`, {
      method: 'DELETE'
    })
};

export { ApiError };

