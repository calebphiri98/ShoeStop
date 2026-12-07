// In development Vite proxies relative /api requests to the local Express server.
// Production can override the preserved Render address with VITE_API_URL.
const API_URL = (import.meta.env.VITE_API_URL || (import.meta.env.DEV ? '' : 'https://shoestop-backend.onrender.com')).replace(/\/$/, '');
export default API_URL;
