import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api from '../services/api';
const AuthContext = createContext(null);
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sessionError, setSessionError] = useState(false);
  const refreshSession = useCallback(async () => {
    setLoading(true);
    setSessionError(false);
    try { const { data } = await api.get('/api/auth/me'); setUser(data.user); }
    catch (error) { if (error.response?.status === 401) setUser(null); else setSessionError(true); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { refreshSession(); }, [refreshSession]);
  const login = async (data) => { const response = await api.post('/api/auth/login', data); setUser(response.data.user); };
  const register = async (data) => { const response = await api.post('/api/auth/register', data); setUser(response.data.user); };
  const logout = async () => { await api.post('/api/auth/logout'); setUser(null); };
  return <AuthContext.Provider value={{user, loading, sessionError, refreshSession, login, register, logout}}>{children}</AuthContext.Provider>;
}
export const useAuth = () => useContext(AuthContext);
