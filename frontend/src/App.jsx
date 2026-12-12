import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { CallProvider } from './context/CallContext';
import { ThemeProvider } from './context/ThemeContext';
import CallModal from './components/CallModal';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import ServiceStatusBanner from './components/ServiceStatusBanner';
import Login from './pages/Login';
import Register from './pages/Register';
import Home from './pages/Home';
import Profile from './pages/Profile';
import Marketplace from './pages/Marketplace';
import Messages from './pages/Messages';
import Notifications from './pages/Notifications';
import People from './pages/People';
import UserProfile from './pages/UserProfile';
import Admin from './pages/Admin';
import NotFound from './pages/NotFound';

const PublicRoute = ({ children }) => {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <div className="page-loader"><div className="spinner"></div></div>;
  const target = location.state?.from?.pathname
    ? `${location.state.from.pathname}${location.state.from.search || ''}`
    : '/';
  return user ? <Navigate to={target} replace /> : children;
};

function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <CallProvider>
          <BrowserRouter>
            <ServiceStatusBanner />
            <CallModal />
            <Routes>
              <Route path="/login" element={<PublicRoute><Login /></PublicRoute>} />
              <Route path="/register" element={<PublicRoute><Register /></PublicRoute>} />
              <Route
                element={
                  <ProtectedRoute>
                    <Layout />
                  </ProtectedRoute>
                }
              >
                <Route path="/" element={<Home />} />
                <Route path="/profile" element={<Profile />} />
                <Route path="/marketplace" element={<Marketplace />} />
                <Route path="/messages" element={<Messages />} />
                <Route path="/notifications" element={<Notifications />} />
                <Route path="/people" element={<People />} />
                <Route path="/user/:id" element={<UserProfile />} />
                <Route path="/admin" element={<Admin />} />
              </Route>
              <Route path="*" element={<NotFound />} />
            </Routes>
          </BrowserRouter>
        </CallProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
