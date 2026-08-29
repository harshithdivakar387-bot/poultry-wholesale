import { createContext, useContext, useState, useCallback } from 'react';
import { api } from './api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [username, setUsername] = useState(localStorage.getItem('username') || null);
  const [isAdmin, setIsAdmin] = useState(localStorage.getItem('isAdmin') === 'true');

  const login = useCallback(async (u, p) => {
    const data = await api.login(u, p);
    localStorage.setItem('token', data.token);
    localStorage.setItem('username', data.username);
    localStorage.setItem('isAdmin', data.isAdmin ? 'true' : 'false');
    setUsername(data.username);
    setIsAdmin(!!data.isAdmin);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('token');
    localStorage.removeItem('username');
    localStorage.removeItem('isAdmin');
    setUsername(null);
    setIsAdmin(false);
  }, []);

  const isAuthenticated = !!localStorage.getItem('token');

  return (
    <AuthContext.Provider value={{ username, isAdmin, login, logout, isAuthenticated }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
