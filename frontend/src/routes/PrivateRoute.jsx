import { Navigate, Link } from 'react-router-dom';
import { useAuth, extractRole } from '../context/AuthContext';

const PrivateRoute = ({ children, allowedRoles }) => {
  const { isAuthenticated, user } = useAuth();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && allowedRoles.length > 0) {
    const role = extractRole(user);
    if (!role || !allowedRoles.includes(role)) {
      return (
        <div className="min-h-[60vh] flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-center shadow-sm">
            <div className="text-5xl mb-4">🔒</div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-2">
              Akses Ditolak
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mb-6">
              Anda tidak memiliki hak akses untuk membuka halaman ini.
            </p>
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold transition-colors"
            >
              ← Kembali ke Dashboard
            </Link>
          </div>
        </div>
      );
    }
  }

  return children;
};

export default PrivateRoute;
