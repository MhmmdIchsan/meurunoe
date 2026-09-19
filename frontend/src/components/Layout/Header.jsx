import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth, extractRole } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import NotificationBell from '../Notifications/NotificationBell';
import ConfirmDialog from '../Common/ConfirmDialog';

export default function Header() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  function handleLogout() {
    logout();
    navigate('/login');
  }

  const roleLabel = (() => {
    const r = user?.role;
    if (!r) return '-';
    return (typeof r === 'string') ? r : (r.nama_role || r.nama || r.name || '-');
  })();

  const initials = (user?.nama || 'U')
    .split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();

  const fotoProfil = user?.foto_profil || null;

  const dateStr = new Date().toLocaleDateString('id-ID', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  });

  return (
    <>
      <header className="sticky top-0 z-30 h-20 bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border-b border-slate-200 dark:border-slate-800 flex items-center justify-between px-6 sm:px-8 transition-colors duration-300">
        {/* Greeting */}
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-500 dark:text-indigo-400 flex items-center gap-1.5">
            <span className="inline-block w-1.5 h-1.5 rounded-full bg-indigo-500 animate-pulse" />
            Selamat Datang
          </p>
          <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-slate-100 tracking-tight truncate">
            {user?.nama || 'User'} <span className="align-middle">👋</span>
          </h2>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          {/* Date */}
          <div className="hidden lg:flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span>📅</span>
            <span className="capitalize">{dateStr}</span>
          </div>

          {/* Theme Toggle */}
          <button
            onClick={toggleTheme}
            className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-yellow-400 flex items-center justify-center transition-all shadow-sm hover:scale-105 active:scale-95"
            title="Toggle Theme"
          >
            {theme === 'dark' ? '🌞' : '🌙'}
          </button>

          <NotificationBell />

          {/* User Dropdown */}
          <div className="relative">
            <button
              onClick={() => setShowUserMenu(!showUserMenu)}
              className="flex items-center gap-2.5 pl-1.5 pr-3 py-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm"
            >
              {fotoProfil ? (
                <img
                  src={fotoProfil}
                  alt="Foto Profil"
                  className="w-9 h-9 rounded-full object-cover border-2 border-indigo-500"
                  onError={e => { e.target.style.display = 'none'; }}
                />
              ) : (
                <div className="w-9 h-9 bg-gradient-to-br from-indigo-600 to-pink-500 rounded-full flex items-center justify-center text-white font-bold text-sm shadow-md">
                  {initials}
                </div>
              )}
              <span className="hidden sm:block text-left">
                <span className="block text-xs font-bold text-slate-800 dark:text-slate-100 max-w-[110px] truncate">
                  {user?.nama || '-'}
                </span>
                <span className="block text-[10px] text-slate-400 dark:text-slate-500 capitalize font-medium">
                  {roleLabel}
                </span>
              </span>
              <span className="text-xs text-slate-400">▾</span>
            </button>

            {showUserMenu && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setShowUserMenu(false)} />
                <div className="absolute right-0 mt-3 w-60 bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 z-20 py-2 overflow-hidden animate-in fade-in zoom-in-95 duration-200">
                  <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-gradient-to-r from-indigo-600/5 to-purple-600/5">
                    <p className="text-sm font-bold text-slate-800 dark:text-slate-100 truncate">{user?.nama || '-'}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 capitalize truncate mt-0.5">{roleLabel}</p>
                  </div>

                  <div className="py-1">
                    <Link
                      to="/profile"
                      onClick={() => setShowUserMenu(false)}
                      className="flex items-center gap-3 px-4 py-2.5 text-sm text-slate-700 dark:text-slate-200 hover:bg-indigo-50 dark:hover:bg-slate-800 transition-colors font-semibold"
                    >
                      <span>👤</span> Profil Saya
                    </Link>
                    <Link
                      to="/profile"
                      state={{ tab: 'password' }}
                      onClick={() => setShowUserMenu(false)}
                      className="flex items-center gap-3 px-4 py-2.5 text-sm text-slate-700 dark:text-slate-200 hover:bg-indigo-50 dark:hover:bg-slate-800 transition-colors font-semibold"
                    >
                      <span>🔒</span> Ganti Password
                    </Link>
                  </div>

                  <div className="border-t border-slate-200 dark:border-slate-800 pt-1">
                    <button
                      onClick={() => { setShowUserMenu(false); setShowLogoutConfirm(true); }}
                      className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors font-bold"
                    >
                      <span>🚪</span> Logout
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      <ConfirmDialog
        isOpen={showLogoutConfirm}
        title="Keluar dari Aplikasi"
        message="Yakin ingin logout dari akun ini?"
        confirmText="Ya, Keluar"
        onConfirm={handleLogout}
        onCancel={() => setShowLogoutConfirm(false)}
      />
    </>
  );
}
