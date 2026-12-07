import { createContext, useContext, useEffect, useState } from 'react';
import api from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const verifySession = async () => {
      const token = localStorage.getItem('interview_sim_token');
      if (!token) {
        setLoading(false);
        return;
      }
      try {
        const { data } = await api.get('/auth/me');
        setUser(data.candidate || data.user || data);
      } catch {
        localStorage.removeItem('interview_sim_token');
        setUser(null);
      } finally {
        setLoading(false);
      }
    };
    verifySession();
  }, []);

  const login = async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    const token = data.token || data.accessToken;
    if (token) {
      localStorage.setItem('interview_sim_token', token);
    }
    setUser(data.candidate || data.user || { email });
    return data;
  };

  const register = async (payload) => {
    const { data } = await api.post('/auth/register', payload);
    const token = data.token || data.accessToken;
    if (token) {
      localStorage.setItem('interview_sim_token', token);
    }
    setUser(data.candidate || data.user || { name: payload.name, email: payload.email });
    return data;
  };

  const logout = () => {
    localStorage.removeItem('interview_sim_token');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);