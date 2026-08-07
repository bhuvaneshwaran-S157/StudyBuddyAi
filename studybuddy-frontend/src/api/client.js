import axios from 'axios'

const client = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
})

client.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

client.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token')
      localStorage.removeItem('user')
      if (window.location.pathname !== '/login') {
        window.location.href = '/login'
      }
    }

    // Every component can just show err.message - normalizing the error
    // shape here keeps try/catch blocks in the UI simple and consistent.
    const message =
      error.response?.data?.error ||
      'Could not reach the server. Please check your connection and try again.'

    return Promise.reject(new Error(message))
  },
)

export default client
