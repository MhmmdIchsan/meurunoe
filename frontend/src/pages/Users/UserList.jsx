import { useState, useEffect, useMemo } from 'react';
import { userService } from '../../services/userService';
import api from '../../utils/api';
import LoadingSpinner from '../../components/Common/LoadingSpinner';
import Modal from '../../components/Common/Modal';
import Alert from '../../components/Common/Alert';
import PageHeader from '../../components/Common/PageHeader';
import EmptyState from '../../components/Common/EmptyState';
import ConfirmDialog from '../../components/Common/ConfirmDialog';
import StatCard from '../../components/Common/StatCard';

const EMPTY = { nama: '', email: '', password: '', role_id: '', is_active: true };
const PAGE_SIZE = 10;

export default function UserList() {
  const [users, setUsers]         = useState([]);
  const [roles, setRoles]         = useState([]);
  const [loading, setLoading]     = useState(true);
  const [saving, setSaving]       = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [editMode, setEditMode]   = useState(false);
  const [selected, setSelected]   = useState(null);
  const [form, setForm]           = useState(EMPTY);
  const [success, setSuccess]     = useState('');
  const [errMsg, setErrMsg]       = useState('');
const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting]   = useState(false);
  const [page, setPage]           = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal]         = useState(0);
  const [search, setSearch]       = useState('');

  useEffect(() => { fetchAll(); }, [page, search]);

  async function fetchAll() {
    setLoading(true);
    try {
      const [rolesRes, usersRes] = await Promise.all([
        userService.getRoles(),
        userService.getAll({ page, limit: PAGE_SIZE, search: search.trim() || undefined }),
      ]);
      const rawRoles = rolesRes.data || [];
      const rawUsers = usersRes.data;
      const list = Array.isArray(rawUsers) ? rawUsers : (rawUsers?.data || []);
      setRoles(Array.isArray(rawRoles) ? rawRoles : []);
      setUsers(list);

      if (usersRes.pagination) {
        setTotalPages(usersRes.pagination.total_pages || 1);
        setTotal(usersRes.pagination.total || 0);
      } else {
        setTotalPages(1);
        setTotal(list.length);
      }
    } catch (e) {
      setErrMsg('Gagal memuat data: ' + (e.response?.data?.message || e.message));
    } finally {
      setLoading(false);
    }
  }

  function openAdd() {
    setEditMode(false); setSelected(null);
    setForm(EMPTY); setErrMsg(''); setSuccess('');
    setShowModal(true);
  }

  function openEdit(u) {
    setEditMode(true); setSelected(u);
    setForm({
      nama:      u.nama || '',
      email:     u.email || '',
      password:  '',
      role_id:   u.role_id || u.role?.id || '',
      is_active: u.is_active ?? true,
    });
    setErrMsg(''); setSuccess('');
    setShowModal(true);
  }

  async function handleDelete(id) {
    try {
      setDeleting(true);
      await userService.delete(id);
      setDeleteTarget(null);
      setSuccess('User berhasil dihapus');
      fetchAll();
    } catch (e) {
      setDeleteTarget(null);
      setErrMsg('Gagal hapus: ' + (e.response?.data?.message || e.message));
    } finally {
      setDeleting(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setErrMsg(''); setSaving(true);

    try {
      if (editMode) {
        const payload = {
          nama:      form.nama,
          email:     form.email,
          role_id:   Number(form.role_id),
          is_active: form.is_active,
        };
        if (form.password && form.password.trim() !== '') {
          payload.password = form.password.trim();
        }
        await userService.update(selected.id, payload);
        setSuccess('User berhasil diperbarui');
      } else {
        const payload = {
          nama:      form.nama,
          email:     form.email,
          password:  form.password,
          role_id:   Number(form.role_id),
          is_active: form.is_active,
        };
        await userService.create(payload);
        setSuccess('User berhasil ditambahkan');
      }
      setShowModal(false);
      fetchAll();
    } catch (e) {
      const data = e.response?.data;
      let msg = 'Gagal menyimpan data user';
      if (data?.message) {
        msg = data.message;
      } else if (data?.errors) {
        if (typeof data.errors === 'object' && !Array.isArray(data.errors)) {
          const errorValues = Object.values(data.errors);
          msg = errorValues.join('\n');
        } else {
          msg = String(data.errors);
        }
      } else if (e.message) {
        msg = e.message;
      }
      setErrMsg(msg);
    } finally {
      setSaving(false);
    }
  }

  const ch = (e) => {
    const v = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setForm(p => ({ ...p, [e.target.name]: v }));
  };

  const getRoleName = (u) => {
    const r = u.role;
    if (!r) return '-';
    return (typeof r === 'string') ? r : (r.nama_role || r.nama || r.name || '-');
  };

  const roleKey = (name) => String(name || '').toLowerCase();

  const ROLE_COLORS = {
    admin: 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 border-indigo-100 dark:border-indigo-900/40',
    kepala_sekolah: 'bg-purple-50 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400 border-purple-100 dark:border-purple-900/40',
    guru: 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border-emerald-100 dark:border-emerald-900/40',
    wali_kelas: 'bg-teal-50 dark:bg-teal-950/40 text-teal-600 dark:text-teal-400 border-teal-100 dark:border-teal-900/40',
    siswa: 'bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border-amber-100 dark:border-amber-900/40',
    orang_tua: 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border-rose-100 dark:border-rose-900/40',
  };

  const AVATAR_GRADS = {
    admin: 'from-indigo-600 to-purple-600',
    kepala_sekolah: 'from-purple-500 to-fuchsia-600',
    guru: 'from-emerald-500 to-teal-600',
    wali_kelas: 'from-teal-500 to-cyan-600',
    siswa: 'from-amber-500 to-orange-600',
    orang_tua: 'from-rose-500 to-red-500',
  };

  const roleBadge = (name) => {
    const k = roleKey(name);
    return ROLE_COLORS[k] || 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700';
  };

  const avatarGrad = (name) => {
    const k = roleKey(name);
    return AVATAR_GRADS[k] || 'from-slate-500 to-slate-700';
  };

  const initials = (name) =>
    String(name || '?').split(' ').filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('') || '?';

  const activeCount = users.filter(u => u.is_active).length;
  const inactiveCount = users.length - activeCount;
  const distinctRoles = new Set(users.map(u => getRoleName(u).toLowerCase())).size;

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return users;
    return users.filter(u =>
      (u.nama || '').toLowerCase().includes(q) ||
      (u.email || '').toLowerCase().includes(q) ||
      getRoleName(u).toLowerCase().includes(q)
    );
  }, [users, search]);

  if (loading) return (
    <div className="flex items-center justify-center h-96"><LoadingSpinner size="lg" /></div>
  );

  return (
<div className="space-y-6 animate-in fade-in duration-300">
      <PageHeader
        icon="👥"
        iconBg="from-indigo-600 to-purple-600 shadow-indigo-600/20"
        title="Manajemen User"
        subtitle={`Kelola akun administrator, kepala sekolah, guru, dan peran lainnya • ${total} user terdaftar`}
      >
        <button
          onClick={openAdd}
          className="px-5 py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-indigo-500 hover:from-indigo-500 hover:to-indigo-400 text-white font-bold text-sm shadow-md shadow-indigo-600/20 hover:scale-[1.02] active:scale-[0.98] transition-all duration-200"
        >
          ➕ Tambah User Baru
        </button>
      </PageHeader>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total User" value={users.length} sub={`${total} terdaftar di database`} color="indigo" icon="👥" />
        <StatCard label="User Aktif" value={activeCount} sub={`${users.length ? Math.round(activeCount / users.length * 100) : 0}% dari total`} color="emerald" icon="✅" />
        <StatCard label="User Nonaktif" value={inactiveCount} sub="Akun dinonaktifkan" color="rose" icon="⛔" />
        <StatCard label="Jenis Peran" value={distinctRoles} sub="Role digunakan" color="purple" icon="🛡️" />
      </div>

      {/* Warning Box */}
      <div className="p-5 rounded-2xl bg-amber-500/10 border border-amber-500/20 dark:border-amber-500/30 text-sm animate-in slide-in-from-top-4 duration-300">
        <div className="flex gap-4">
          <span className="text-2xl">⚠️</span>
          <div>
            <p className="font-bold text-amber-800 dark:text-amber-400 mb-1.5">Relasi Penting: User &rarr; Guru/Siswa</p>
            <ul className="space-y-1 text-slate-600 dark:text-slate-300 font-medium">
              <li>&bull; Menambahkan user dengan role <strong>Guru/Siswa</strong> di sini tidak akan terhubung ke entitas Data Guru atau Data Siswa.</li>
              <li>&bull; Untuk menambah Guru/Siswa baru, silakan langsung gunakan menu <strong>Data Guru</strong> atau <strong>Data Siswa</strong> (sistem otomatis membuatkan akun user + relasi).</li>
            </ul>
          </div>
        </div>
      </div>

      {success && <Alert type="success" message={success} onClose={() => setSuccess('')} />}
      {errMsg && !showModal && <Alert type="error" message={errMsg} onClose={() => setErrMsg('')} />}

      {/* Table Card */}
      <div className="card overflow-hidden border border-slate-200 dark:border-slate-800 shadow-xl bg-white dark:bg-slate-900 rounded-3xl">
        {/* Card Header + Search */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-6 py-5 border-b border-slate-100 dark:border-slate-800/60">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">👥</div>
            <div>
              <h3 className="font-extrabold text-slate-900 dark:text-white">Daftar User</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">{filteredUsers.length} pengguna ditampilkan</p>
            </div>
          </div>
          <div className="relative sm:w-72">
            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400">🔍</span>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama, email, role..."
              className="input-field w-full pl-10 rounded-xl"
            />
            {search && (
              <button
                onClick={() => setSearch('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-sm"
                title="Bersihkan pencarian"
              >
                ✕
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-950/40 border-b border-slate-100 dark:border-slate-800/60">
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">User</th>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Role</th>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Status</th>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {filteredUsers.length === 0 ? (
                <EmptyState colSpan={4} icon="🔍" title={search ? 'Tidak ada hasil pencarian' : 'Belum ada user terdaftar'} message={search ? 'Coba kata kunci lain' : "Klik 'Tambah User Baru' untuk membuat akun pertama"} />
              ) : (
                filteredUsers.map(u => (
                  <tr key={u.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-950/20 transition-colors group">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className={`w-10 h-10 shrink-0 rounded-full bg-gradient-to-br ${avatarGrad(getRoleName(u))} text-white flex items-center justify-center text-sm font-black shadow-md`}>
                          {initials(u.nama)}
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900 dark:text-slate-100 truncate">{u.nama || '-'}</p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{u.email || '-'}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`px-3 py-1 rounded-xl text-xs font-bold border ${roleBadge(getRoleName(u))}`}>
                        {getRoleName(u)}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      {u.is_active ? (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 text-xs font-bold border border-emerald-100 dark:border-emerald-900/40">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" /> Aktif
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 text-xs font-bold border border-rose-100 dark:border-rose-900/40">
                          <span className="w-1.5 h-1.5 rounded-full bg-rose-500" /> Nonaktif
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex justify-end gap-2 opacity-100 lg:opacity-0 lg:group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={() => openEdit(u)}
                          className="px-3 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-indigo-600 dark:text-indigo-400 text-xs font-bold transition-colors"
                        >
                          ✏️ Edit
                        </button>
                        <button
                          onClick={() => setDeleteTarget(u)}
                          className="px-3 py-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30 text-rose-600 dark:text-rose-400 text-xs font-bold transition-colors"
                        >
                          🗑️ Hapus
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-6 py-4 border-t border-slate-100 dark:border-slate-800/60 bg-slate-50/60 dark:bg-slate-950/40">
            <span className="text-sm font-semibold text-slate-500 dark:text-slate-400">
              Halaman {page} dari {totalPages} ({total} user)
            </span>
            <div className="flex gap-1.5">
              <button
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page <= 1}
                className="px-3 py-1.5 text-sm font-bold rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                ← Sebelumnya
              </button>
              {Array.from({ length: totalPages }, (_, i) => i + 1).map(p => (
                <button
                  key={p}
                  onClick={() => setPage(p)}
                  className={`w-9 h-9 text-sm font-bold rounded-xl border transition-colors ${
                    p === page
                      ? 'bg-gradient-to-r from-indigo-600 to-indigo-500 text-white border-transparent shadow-md shadow-indigo-600/20'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800'
                  }`}
                >
                  {p}
                </button>
              ))}
              <button
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
                className="px-3 py-1.5 text-sm font-bold rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                Selanjutnya →
              </button>
            </div>
          </div>
        )}
      </div>

      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title={editMode ? 'Edit User' : 'Tambah User Baru'}>
        <form onSubmit={handleSubmit} className="space-y-5">
          {errMsg && <Alert type="error" message={errMsg} />}

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">Nama Lengkap *</label>
            <input name="nama" value={form.nama} onChange={ch}
              className="input-field" required minLength={3} placeholder="Masukkan nama lengkap" />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">
              Email * <span className="font-normal normal-case text-slate-400">(untuk login, harus unik)</span>
            </label>
            <input type="email" name="email" value={form.email} onChange={ch}
              className="input-field" required placeholder="email@sekolah.sch.id" />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">
              Password {editMode ? <span className="font-normal normal-case text-slate-400">(kosongkan jika tidak diubah)</span> : '* (min. 8 karakter)'}
            </label>
            <input type="password" name="password" value={form.password} onChange={ch}
              className="input-field" required={!editMode} minLength={editMode ? 0 : 8}
              placeholder={editMode ? 'Kosongkan jika tidak diubah' : 'Minimal 8 karakter'} />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">Role *</label>
            <select name="role_id" value={form.role_id} onChange={ch}
              className="input-field" required>
              <option value="">-- Pilih Role --</option>
              {roles.map(r => (
                <option key={r.id} value={r.id}>{r.nama_role || r.nama || r.name}</option>
              ))}
            </select>
            <p className="mt-2 text-xs text-amber-600 dark:text-amber-400 font-semibold">
              ⚠️ Untuk Guru atau Siswa, sebaiknya tambahkan dari menu Data Guru / Data Siswa.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <input type="checkbox" id="chk_active" name="is_active"
              checked={form.is_active} onChange={ch} className="w-5 h-5 rounded-lg border-slate-300 text-indigo-600 focus:ring-indigo-500" />
            <label htmlFor="chk_active" className="text-sm font-bold text-slate-700 dark:text-slate-300">User Aktif</label>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
            <button type="button" onClick={() => setShowModal(false)} className="btn-secondary">Batal</button>
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? 'Menyimpan...' : (editMode ? 'Update' : 'Simpan')}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={!!deleteTarget}
        title="Hapus User"
        message={`Yakin ingin menghapus akun ${deleteTarget?.nama || ''}?\nAkun yang dihapus tidak dapat dikembalikan.`}
        loading={deleting}
        onConfirm={() => handleDelete(deleteTarget.id)}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
