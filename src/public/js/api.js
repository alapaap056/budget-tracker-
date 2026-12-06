export class ApiError extends Error {
  constructor(message, status = 0, type = 'NetworkError') {
    super(message);
    this.name = type;
    this.status = status;
    this.type = type;
  }
}

// Call the JSON API and return the parsed body.
async function request(path, { method = 'GET', body } = {}) {
  const options = { method, headers: {} };
  if (body !== undefined) {
    options.headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(`/api${path}`, options);
  } catch {
    throw new ApiError('Cannot reach server');
  }

  if (response.status === 204) {
    return null;
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const message = data?.error?.message ?? 'Request failed';
    const type = data?.error?.type ?? 'InternalError';
    throw new ApiError(message, response.status, type);
  }

  return data;
}

export function listCategories() {
  return request('/categories');
}

export function createCategory(data) {
  return request('/categories', { method: 'POST', body: data });
}

export function updateCategory(id, data) {
  return request(`/categories/${id}`, { method: 'PUT', body: data });
}

export function deleteCategory(id) {
  return request(`/categories/${id}`, { method: 'DELETE' });
}

export function listTransactions(filters = {}) {
  const params = new URLSearchParams();
  if (filters.month) {
    params.set('month', filters.month);
  }
  if (filters.categoryId) {
    params.set('categoryId', filters.categoryId);
  }
  const query = params.toString();
  return request(`/transactions${query ? `?${query}` : ''}`);
}

export function createTransaction(data) {
  return request('/transactions', { method: 'POST', body: data });
}

export function updateTransaction(id, data) {
  return request(`/transactions/${id}`, { method: 'PUT', body: data });
}

export function deleteTransaction(id) {
  return request(`/transactions/${id}`, { method: 'DELETE' });
}

export function getSummary(year, month) {
  return request(`/summary/${year}/${month}`);
}
