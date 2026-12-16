import { apiRequest } from './client.js'

export async function loginOperator(username, password) {
  return apiRequest('/api/auth/login', {
    method: 'POST',
    skipAuth: true,
    skipUnauthorizedHandler: true,
    body: JSON.stringify({
      username: typeof username === 'string' ? username.trim() : '',
      password: typeof password === 'string' ? password : '',
    }),
  })
}

export async function logoutOperator() {
  return apiRequest('/api/auth/logout', {
    method: 'POST',
    skipUnauthorizedHandler: true,
  })
}

export async function fetchCurrentOperator() {
  return apiRequest('/api/auth/me', {
    method: 'GET',
  })
}
