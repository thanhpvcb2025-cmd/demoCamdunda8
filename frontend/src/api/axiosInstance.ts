import axios from 'axios'

const STORAGE_KEY = 'camunda_leave_auth'

// Force clear old auth data on app version change
const APP_VERSION = 'v2-postgres'
const storedVersion = localStorage.getItem('app_version')
if (storedVersion !== APP_VERSION) {
  localStorage.removeItem('camunda_leave_auth')
  localStorage.setItem('app_version', APP_VERSION)
}

const axiosInstance = axios.create({
  baseURL: '/api',
  headers: { 'Content-Type': 'application/json' },
})

// Attach JWT token to every request
axiosInstance.interceptors.request.use((config) => {
  const stored = localStorage.getItem(STORAGE_KEY)
  if (stored) {
    try {
      const { token } = JSON.parse(stored)
      if (token) {
        config.headers.Authorization = `Bearer ${token}`
      }
    } catch { /* ignore */ }
  }
  return config
})

// On 401, clear auth and redirect to login
axiosInstance.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem(STORAGE_KEY)
      window.location.href = '/login'
    }
    return Promise.reject(error)
  }
)

export default axiosInstance
