import { createContext, useContext, useState, useEffect } from 'react';
import API from '../api';

const AuthContext = createContext();

export const useAuth = () => useContext(AuthContext);

const readStoredUser = () => {
  try {
    const raw = localStorage.getItem('user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(readStoredUser);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const syncFreshUser = async () => {
      const stored = readStoredUser();
      if (!stored?.token) return;
      try {
        const { data } = await API.get('/auth/me');
        const merged = { ...stored, ...data };
        localStorage.setItem('user', JSON.stringify(merged));
        setUser(merged);
      } catch (err) {
        const status = err?.response?.status;
        if ((status === 403 && err?.response?.data?.banned) || status === 401) {
          localStorage.removeItem('user');
          setUser(null);
        }
        // keep stored session if offline/503 transient error
      }
    };
    syncFreshUser();

    const handleSessionCleared = () => {
      localStorage.removeItem('user');
      setUser(null);
    };
    window.addEventListener('localconnect:banned', handleSessionCleared);
    window.addEventListener('localconnect:unauthorized', handleSessionCleared);
    return () => {
      window.removeEventListener('localconnect:banned', handleSessionCleared);
      window.removeEventListener('localconnect:unauthorized', handleSessionCleared);
    };
  }, []);

  const login = async (email, password) => {
    const { data } = await API.post('/auth/login', { email, password });
    localStorage.setItem('user', JSON.stringify(data));
    setUser(data);
    return data;
  };

  const register = async (name, email, password, location, username) => {
    const { data } = await API.post('/auth/register', { name, email, password, location, username });
    localStorage.setItem('user', JSON.stringify(data));
    setUser(data);
    return data;
  };

  const logout = () => {
    localStorage.removeItem('user');
    setUser(null);
  };

  const updateProfile = (updatedUser) => {
    const currentUser = readStoredUser() || {};
    const newUser = { ...currentUser, ...updatedUser };
    localStorage.setItem('user', JSON.stringify(newUser));
    setUser(newUser);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, updateProfile }}>
      {children}
    </AuthContext.Provider>
  );
};
