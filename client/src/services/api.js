import axios from 'axios';
const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || (import.meta.env.PROD ? window.location.origin : 'http://localhost:5000'), withCredentials: true, headers: { 'X-Requested-With': 'ReCircuit' } });
export default api;
