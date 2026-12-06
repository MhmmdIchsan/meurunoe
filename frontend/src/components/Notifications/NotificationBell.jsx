import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { notificationService } from '../../services/profileService';
import ConfirmDialog from '../Common/ConfirmDialog';

const POLL_INTERVAL = 60_000;

export default function NotificationBell() {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount]     = useState(0);
  const [showDropdown, setShowDropdown]   = useState(false);
  const [confirmClear, setConfirmClear]   = useState(false);

  const fetchNotifications = useCallback(async () => {
    try {
      const res = await notificationService.getAll({ limit: 30 });
      const data = res.data || res;
      setNotifications(data.notifications || []);
      setUnreadCount(data.unread_count ?? 0);
    } catch {
      // silent
    }
  }, []);

  useEffect(() => {
    fetchNotifications();
    const timer = setInterval(fetchNotifications, POLL_INTERVAL);
    return () => clearInterval(timer);
  }, [fetchNotifications]);

  useEffect(() => {
    if (showDropdown) fetchNotifications();
  }, [showDropdown, fetchNotifications]);

  async function handleMarkRead(id) {
    try {
      await notificationService.markRead(id);
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n));
      setUnreadCount(prev => Math.max(0, prev - 1));
    } catch { /* silent */ }
  }

  async function handleMarkAllRead() {
    try {
      await notificationService.markAllRead();
      setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
      setUnreadCount(0);
    } catch { /* silent */ }
  }

  async function handleDeleteAll() {
    try {
      await notificationService.deleteAll();
      setNotifications([]);
      setUnreadCount(0);
      setShowDropdown(false);
    } catch { /* silent */ } finally {
      setConfirmClear(false);
    }
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setShowDropdown(!showDropdown)}
        className="relative p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
        aria-label="Notifikasi"
      >
        <span className="text-2xl">🔔</span>
        {unreadCount > 0 && (
          <span className="absolute top-1 right-1 bg-red-500 text-white text-xs font-bold rounded-full w-5 h-5 flex items-center justify-center">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {showDropdown && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setShowDropdown(false)} />

          <div className="absolute right-0 mt-2 w-96 max-w-[90vw] bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 z-20 overflow-hidden">
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="font-semibold text-slate-900 dark:text-white">
                Notifikasi
                {unreadCount > 0 && (
                  <span className="ml-2 bg-indigo-600 text-white text-xs px-2 py-0.5 rounded-full">
                    {unreadCount}
                  </span>
                )}
              </h3>
              <div className="flex gap-3">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={handleMarkAllRead}
                    className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                  >
                    Tandai Dibaca
                  </button>
                )}
                {notifications.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setConfirmClear(true)}
                    className="text-xs font-medium text-red-600 dark:text-red-400 hover:underline"
                  >
                    Hapus Semua
                  </button>
                )}
              </div>
            </div>

            <div className="max-h-96 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {notifications.length === 0 ? (
                <div className="p-8 text-center text-slate-500 dark:text-slate-400">
                  <div className="text-4xl mb-2">🔕</div>
                  <p className="text-sm">Tidak ada notifikasi</p>
                </div>
              ) : (
                notifications.map(notif => (
                  <div
                    key={notif.id}
                    className={`p-4 hover:bg-slate-50 dark:hover:bg-slate-800/70 cursor-pointer transition-colors ${
                      !notif.is_read ? 'bg-indigo-50/60 dark:bg-indigo-950/30' : ''
                    }`}
                    onClick={() => !notif.is_read && handleMarkRead(notif.id)}
                  >
                    <div className="flex items-start gap-3">
                      <span className="text-xl shrink-0">{notif.icon || '📢'}</span>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-slate-900 dark:text-white text-sm">{notif.title}</p>
                        <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">{notif.message}</p>
                        <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1.5">{formatTime(notif.created_at)}</p>
                        {notif.link && (
                          <Link
                            to={notif.link}
                            className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline mt-1 inline-block"
                            onClick={() => setShowDropdown(false)}
                          >
                            Lihat Detail →
                          </Link>
                        )}
                      </div>
                      {!notif.is_read && (
                        <span className="w-2 h-2 bg-indigo-600 rounded-full shrink-0 mt-1.5" />
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </>
      )}

      <ConfirmDialog
        isOpen={confirmClear}
        title="Hapus Semua Notifikasi"
        message="Semua notifikasi Anda akan dihapus. Lanjutkan?"
        confirmText="Hapus Semua"
        onConfirm={handleDeleteAll}
        onCancel={() => setConfirmClear(false)}
      />
    </div>
  );
}

function formatTime(timestamp) {
  if (!timestamp) return '';
  const now  = new Date();
  const date = new Date(timestamp);
  const diff = Math.floor((now - date) / 1000);

  if (diff < 60)     return 'Baru saja';
  if (diff < 3600)   return `${Math.floor(diff / 60)} menit yang lalu`;
  if (diff < 86400)  return `${Math.floor(diff / 3600)} jam yang lalu`;
  if (diff < 604800) return `${Math.floor(diff / 86400)} hari yang lalu`;

  return date.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}
