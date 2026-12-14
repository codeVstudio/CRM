import { Navigate, Outlet } from 'react-router-dom';
import { useAuthStore } from '../../store/auth';
import { Layout } from './Layout';
import { useEffect, useState } from 'react';
import { Loader2, AlertCircle } from 'lucide-react';
import { API_BASE_URL } from '../../lib/api';

export function ProtectedRoute({ adminOnly = false }: { adminOnly?: boolean }) {
  const { token, user, logout, setAuth } = useAuthStore();
  const [loading, setLoading] = useState(!user);

  useEffect(() => {
    if (token && !user) {
      // Fetch user profile if token exists but no user data
      fetch(`${API_BASE_URL}/auth/me`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      })
      .then(res => {
        if (!res.ok) throw new Error('Not authorized');
        return res.json();
      })
      .then(data => {
        setAuth(token, data);
        setLoading(false);
      })
      .catch(() => {
        logout();
        setLoading(false);
      });
    } else {
      setLoading(false);
    }
  }, [token, user, setAuth, logout]);

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center text-slate-600 gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
        <span className="text-sm font-medium">Loading CodeVStudio ERP...</span>
      </div>
    );
  }

  if (adminOnly && user && !user.is_admin) {
    return <Navigate to="/" replace />;
  }

  // Check status
  if (user && user.status === 'suspended') {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-8 text-center shadow-lg">
          <div className="w-12 h-12 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto mb-4">
            <AlertCircle size={24} />
          </div>
          <h1 className="text-xl font-bold text-slate-900 mb-2">Account Suspended</h1>
          <p className="text-sm text-slate-600 mb-6">Your CodeVStudio account has been suspended. Please contact your organization administrator.</p>
          <button 
            onClick={logout} 
            className="px-4 py-2 bg-slate-900 text-white rounded-lg text-sm font-medium hover:bg-slate-800 transition-colors"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  return (
    <Layout>
      <Outlet />
    </Layout>
  );
}
