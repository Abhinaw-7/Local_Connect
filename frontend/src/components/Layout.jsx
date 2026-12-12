import { Outlet, useLocation } from 'react-router-dom';
import Navbar from './Navbar';
import ErrorBoundary from './ErrorBoundary';

const Layout = () => {
  const { pathname } = useLocation();
  const isMessagesPage = pathname === '/messages';

  return (
    <div className="app-layout">
      <Navbar />
      <main className={`main-content ${isMessagesPage ? 'main-content-full' : ''}`}>
        <ErrorBoundary key={pathname}>
          <Outlet />
        </ErrorBoundary>
      </main>
    </div>
  );
};

export default Layout;
