import { useState, useEffect, useCallback } from 'react';
import { auditLogService } from '../../services/auditLogService';
import PageHeader from '../../components/Common/PageHeader';
import LoadingSpinner from '../../components/Common/LoadingSpinner';
import Alert from '../../components/Common/Alert';

const ACTION_BADGE = {
  CREATE: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  BULK_CREATE: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  UPDATE: 'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300',
  DELETE: 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300',
  GENERATE: 'bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300',
  PINDAH_KELAS: 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
  ASSIGN_SISWA: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300',
};

export default function AuditLogList() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, total_pages: 1 });
  const [filters, setFilters] = useState({ search: '', action: '', entity: '' });

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { page, limit: 20 };
      if (filters.search.trim()) params.search = filters.search.trim();
      if (filters.action) params.action = filters.action;
      if (filters.entity) params.entity = filters.entity;

      const res = await auditLogService.getAll(params);
      setLogs(res.data || []);
      if (res.pagination) setPagination(res.pagination);
    } catch (e) {
      setError(e.response?.data?.message || 'Gagal memuat riwayat audit log');
    } finally {
      setLoading(false);
    }
  }, [page, filters]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  return (
    <div>
      <PageHeader
        title="Audit Log Aktivitas"
        subtitle="Pantau riwayat perubahan data penting di seluruh sistem"
      />

      {error && (
        <div className="mb-4">
          <Alert type="error" message={error} onClose={() => setError('')} />
        </div>
      )}

      {/* Filter Bar */}
      <div className="card p-4 mb-6 grid grid-cols-1 md:grid-cols-4 gap-3">
        <input
          type="text"
          className="input-field"
          placeholder="Cari nama/email/aksi..."
          value={filters.search}
          onChange={(e) => { setPage(1); setFilters(prev => ({ ...prev, search: e.target.value })); }}
        />
        <select
          className="input-field"
          value={filters.action}
          onChange={(e) => { setPage(1); setFilters(prev => ({ ...prev, action: e.target.value })); }}
        >
          <option value="">Semua Aksi</option>
          <option value="CREATE">CREATE</option>
          <option value="BULK_CREATE">BULK_CREATE</option>
          <option value="UPDATE">UPDATE</option>
          <option value="DELETE">DELETE</option>
          <option value="GENERATE">GENERATE</option>
          <option value="PINDAH_KELAS">PINDAH_KELAS</option>
          <option value="ASSIGN_SISWA">ASSIGN_SISWA</option>
        </select>
        <select
          className="input-field"
          value={filters.entity}
          onChange={(e) => { setPage(1); setFilters(prev => ({ ...prev, entity: e.target.value })); }}
        >
          <option value="">Semua Entitas</option>
          <option value="user">user</option>
          <option value="guru">guru</option>
          <option value="siswa">siswa</option>
          <option value="orang_tua">orang_tua</option>
          <option value="kelas">kelas</option>
          <option value="jadwal">jadwal</option>
          <option value="absensi">absensi</option>
          <option value="nilai">nilai</option>
          <option value="rapor">rapor</option>
          <option value="tahun_ajaran">tahun_ajaran</option>
          <option value="semester">semester</option>
          <option value="jurusan">jurusan</option>
          <option value="mata_pelajaran">mata_pelajaran</option>
        </select>
        <button
          type="button"
          onClick={() => { setPage(1); setFilters({ search: '', action: '', entity: '' }); }}
          className="btn-secondary"
        >
          Reset Filter
        </button>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        {loading ? (
          <div className="p-12"><LoadingSpinner size="lg" /></div>
        ) : logs.length === 0 ? (
          <div className="p-12 text-center text-slate-500 dark:text-slate-400">
            Belum ada catatan aktivitas yang sesuai filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-4 py-3 text-left font-semibold text-slate-600 dark:text-slate-300">Waktu</th>
                  <th className="px-4 py-3 text-left font-semibold text-slate-600 dark:text-slate-300">Pengguna</th>
                  <th className="px-4 py-3 text-left font-semibold text-slate-600 dark:text-slate-300">Aksi</th>
                  <th className="px-4 py-3 text-left font-semibold text-slate-600 dark:text-slate-300">Entitas</th>
                  <th className="px-4 py-3 text-left font-semibold text-slate-600 dark:text-slate-300">Entity ID</th>
                  <th className="px-4 py-3 text-left font-semibold text-slate-600 dark:text-slate-300">IP Address</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3 whitespace-nowrap text-slate-600 dark:text-slate-300">
                      {new Date(log.created_at).toLocaleString('id-ID')}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900 dark:text-white">{log.user?.nama || `User #${log.user_id}`}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">{log.user?.email || '-'}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${ACTION_BADGE[log.action] || 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'}`}>
                        {log.action}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-700 dark:text-slate-300">{log.entity}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600 dark:text-slate-400">{log.entity_id ?? '-'}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-500 dark:text-slate-400">{log.ip_address || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {pagination.total_pages > 1 && (
          <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-sm">
            <span className="text-slate-500 dark:text-slate-400">
              Menampilkan halaman {pagination.page} dari {pagination.total_pages} (total {pagination.total} log)
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage(p => Math.max(1, p - 1))}
                className="btn-secondary px-3 py-1 disabled:opacity-50"
              >
                ← Prev
              </button>
              <button
                type="button"
                disabled={page >= pagination.total_pages}
                onClick={() => setPage(p => Math.min(pagination.total_pages, p + 1))}
                className="btn-secondary px-3 py-1 disabled:opacity-50"
              >
                Next →
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
