import { useState, useEffect } from 'react';
import { useAuth, extractRole } from '../../context/AuthContext';
import { guruService } from '../../services/guruService';
import { userService } from '../../services/userService';
import LoadingSpinner from '../../components/Common/LoadingSpinner';
import Modal from '../../components/Common/Modal';
import Alert from '../../components/Common/Alert';
import PageHeader from '../../components/Common/PageHeader';
import StatCard from '../../components/Common/StatCard';
import EmptyState from '../../components/Common/EmptyState';
import ConfirmDialog from '../../components/Common/ConfirmDialog';

const EMPTY_CREATE = {
  nip: '', nama: '', jenis_kelamin: 'L',
  alamat: '', telepon: '',
  email: '', password: '',
  user_id: '', // '' = buat user baru
};
const EMPTY_EDIT = {
  nip: '', nama: '', jenis_kelamin: 'L',
  alamat: '', telepon: '',
};

const AVATAR_COLORS = [
  'from-purple-500 to-fuchsia-500',
  'from-indigo-500 to-blue-500',
  'from-rose-500 to-pink-500',
  'from-cyan-500 to-teal-500',
  'from-amber-500 to-orange-500',
];

const avatarColor = (id) => AVATAR_COLORS[Number(id) % AVATAR_COLORS.length];
const initials = (nama) =>
  (nama || '')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map(w => w[0].toUpperCase())
    .join('') || '?';

const ROLE_GURU_ID = 3;

export default function GuruList() {
  const { user } = useAuth();
  const isAdmin = extractRole(user) === 'admin';
  const [guru, setGuru]           = useState([]);
  const [loading, setLoading]     = useState(true);
  const [saving, setSaving]       = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [editMode, setEditMode]   = useState(false);
  const [selected, setSelected]   = useState(null);
  const [form, setForm]           = useState(EMPTY_CREATE);
  const [success, setSuccess]     = useState('');
  const [errMsg, setErrMsg]       = useState('');
const [search, setSearch]       = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting]   = useState(false);
  const [availableUsers, setAvailableUsers] = useState([]);

  useEffect(() => { fetchGuru(); }, []);

  async function fetchGuru() {
    setLoading(true);
    try {
      const res = await guruService.getAll({ page: 1, limit: 100 });
      const raw = res.data;
      setGuru(Array.isArray(raw) ? raw : (raw?.data || []));
    } catch (e) {
      setErrMsg('Gagal memuat data guru');
    } finally {
      setLoading(false);
    }
  }

  async function openAdd() {
    setEditMode(false); setSelected(null);
    setForm(EMPTY_CREATE); setErrMsg(''); setSuccess('');
    // Fetch users dengan role guru yang belum punya data guru
    try {
      const res = await userService.getAll({ role_id: ROLE_GURU_ID, limit: 200 });
      const users = Array.isArray(res.data) ? res.data : (res.data?.data || []);
      // Filter: hanya user yang belum jadi guru
      const guruUserIds = new Set(guru.map(g => g.user_id));
      setAvailableUsers(users.filter(u => !guruUserIds.has(u.id)));
    } catch { setAvailableUsers([]); }
    setShowModal(true);
  }

  function openEdit(item) {
    setEditMode(true); setSelected(item);
    setForm({
      nip:           item.nip || '',
      nama:          item.nama || '',
      jenis_kelamin: item.jenis_kelamin || 'L',
      alamat:        item.alamat || '',
      telepon:       item.telepon || '',
    });
    setErrMsg(''); setSuccess('');
    setShowModal(true);
  }

  async function handleDelete(id) {
    setDeleting(true);
    try {
      await guruService.delete(id);
      setDeleteTarget(null);
      setSuccess('Data guru berhasil dihapus');
      setTimeout(() => setSuccess(''), 3000);
      fetchGuru();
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
          nama:          form.nama,
          nip:           form.nip || undefined,
          jenis_kelamin: form.jenis_kelamin || undefined,
          alamat:        form.alamat || undefined,
          telepon:       form.telepon || undefined,
        };
        await guruService.update(selected.id, payload);
        setSuccess('Data guru berhasil diperbarui');
      } else {
        // POST /guru — buat user baru ATAU pakai user yang sudah ada
        const payload = {
          nama:          form.nama,
          nip:           form.nip || undefined,
          jenis_kelamin: form.jenis_kelamin || undefined,
          alamat:        form.alamat || undefined,
          telepon:       form.telepon || undefined,
        };
        if (form.user_id) {
          // Pakai user yang sudah ada
          payload.user_id = Number(form.user_id);
        } else {
          // Buat user baru
          payload.email = form.email;
          payload.password = form.password;
        }
        await guruService.create(payload);
        setSuccess('Data guru berhasil ditambahkan');
      }
      setShowModal(false);
      setTimeout(() => setSuccess(''), 3000);
      fetchGuru();
    } catch (e) {
      const data = e.response?.data;
      let msg = 'Gagal menyimpan data guru';

      if (data?.message) {
        msg = data.message;
      } else if (data?.errors) {
        if (typeof data.errors === 'object' && !Array.isArray(data.errors)) {
          msg = Object.values(data.errors).join('\n');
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

  const ch = (e) => setForm(p => ({ ...p, [e.target.name]: e.target.value }));

  const filtered = guru.filter(g =>
    !search ||
    g.nama?.toLowerCase().includes(search.toLowerCase()) ||
    g.nip?.includes(search) ||
    g.user?.email?.toLowerCase().includes(search.toLowerCase()) ||
    g.telepon?.includes(search)
  );

  const totalLaki = guru.filter(g => g.jenis_kelamin === 'L').length;
  const totalPerempuan = guru.filter(g => g.jenis_kelamin === 'P').length;
  const totalPunyaNIP = guru.filter(g => g.nip).length;

  if (loading) return (
    <div className="flex items-center justify-center h-96"><LoadingSpinner size="lg" /></div>
  );

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <PageHeader
        icon="👨‍🏫"
        iconBg="from-purple-500 to-pink-500 shadow-purple-500/20"
        title="Data Guru"
        subtitle={`Kelola data pendidik & staf pengajar • ${guru.length} guru terdaftar`}
      >
        {isAdmin && (
          <button
            onClick={openAdd}
            className="px-5 py-3 rounded-xl bg-gradient-to-r from-purple-600 to-pink-500 hover:from-purple-500 hover:to-pink-400 text-white font-bold text-sm shadow-md shadow-purple-600/20 hover:scale-[1.02] active:scale-[0.98] transition-all duration-200"
          >
            ➕ Tambah Guru
          </button>
        )}
      </PageHeader>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Guru" value={guru.length} sub={`${guru.length} tenaga pendidik`} color="purple" icon="👨‍🏫" />
        <StatCard label="Laki-laki" value={totalLaki} color="blue" icon="👨" />
        <StatCard label="Perempuan" value={totalPerempuan} color="rose" icon="👩" />
        <StatCard label="Memiliki NIP" value={totalPunyaNIP} sub={`${totalPunyaNIP} guru ber-NIP`} color="cyan" icon="🪪" />
      </div>

      {/* Info Box */}
      <div className="p-5 rounded-2xl bg-blue-500/10 border border-blue-500/20 dark:border-blue-500/30 text-sm animate-in slide-in-from-top-4 duration-300 flex gap-3">
        <span className="text-2xl">ℹ️</span>
        <p className="font-medium text-blue-900 dark:text-blue-300 leading-relaxed">
          Menambah guru otomatis membuat akun login dengan role <strong>Guru</strong>.
          Gunakan email yang belum pernah dipakai di sistem.
        </p>
      </div>

      {success && <Alert type="success" message={success} onClose={() => setSuccess('')} />}
      {errMsg && !showModal && <Alert type="error" message={errMsg} onClose={() => setErrMsg('')} />}

      {/* Search Bar */}
      <div className="card p-4 flex flex-col md:flex-row gap-3 rounded-2xl border border-slate-200 dark:border-slate-800">
        <div className="relative flex-1">
          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">🔍</span>
          <input
            type="text"
            placeholder="Cari nama, NIP, email, atau telepon..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="input-field pl-11"
          />
        </div>
        {search && (
          <button
            onClick={() => setSearch('')}
            className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            Reset
          </button>
        )}
      </div>

      {/* Table */}
      <div className="card overflow-hidden border border-slate-200 dark:border-slate-800 shadow-xl bg-white dark:bg-slate-900 rounded-3xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-950/40 border-b border-slate-100 dark:border-slate-800/60">
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Guru</th>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">NIP</th>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Jenis Kelamin</th>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Email Login</th>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Telepon</th>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {filtered.length === 0 ? (
                <EmptyState
                  colSpan={6}
                  icon={search ? '🔍' : '👨‍🏫'}
                  title={search ? 'Tidak ada data yang cocok' : 'Belum ada data guru'}
                  message={search ? 'Coba ubah kata kunci pencarian' : 'Klik "Tambah Guru" untuk menambahkan data pertama'}
                />
              ) : filtered.map(item => (
                <tr key={item.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-950/20 transition-colors group">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className={`w-10 h-10 shrink-0 rounded-full bg-gradient-to-br ${avatarColor(item.id)} text-white text-sm font-black flex items-center justify-center shadow-md`}>
                        {initials(item.nama)}
                      </div>
                      <div>
                        <span className="font-bold text-slate-900 dark:text-slate-100 block">{item.nama || '-'}</span>
                        <span className="text-xs text-slate-400 dark:text-slate-500 truncate max-w-56 block">{item.alamat || 'Alamat belum diisi'}</span>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className="font-mono text-sm text-slate-700 dark:text-slate-300">{item.nip || '-'}</span>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`px-3 py-1 rounded-xl text-xs font-bold border ${
                      item.jenis_kelamin === 'L'
                        ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border-blue-100 dark:border-blue-900/40'
                        : 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border-rose-100 dark:border-rose-900/40'
                    }`}>
                      {item.jenis_kelamin === 'L' ? '👨 Laki-laki' : '👩 Perempuan'}
                    </span>
                  </td>
                  <td className="px-6 py-4 font-semibold text-slate-600 dark:text-slate-300">{item.user?.email || '-'}</td>
                  <td className="px-6 py-4 font-mono text-sm text-slate-700 dark:text-slate-300">{item.telepon || '-'}</td>
                  <td className="px-6 py-4">
                    {isAdmin ? (
                      <div className="flex justify-end gap-2 opacity-100 lg:opacity-0 lg:group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={() => openEdit(item)}
                          className="px-3 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-indigo-600 dark:text-indigo-400 text-xs font-bold transition-colors"
                        >
                          ✏️ Edit
                        </button>
                        <button
                          onClick={() => setDeleteTarget(item)}
                          className="px-3 py-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30 text-rose-600 dark:text-rose-400 text-xs font-bold transition-colors"
                        >
                          🗑️ Hapus
                        </button>
                      </div>
                    ) : (
                      <span className="text-xs text-slate-400 dark:text-slate-500">Read-only</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal isOpen={showModal} onClose={() => setShowModal(false)}
        title={editMode ? 'Edit Data Guru' : 'Tambah Data Guru'} size="lg">
        <form onSubmit={handleSubmit} className="space-y-4">
          {errMsg && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 whitespace-pre-line">
              {errMsg}
            </div>
          )}

          {!editMode && (
            <div className="p-4 bg-slate-50 dark:bg-slate-950/40 rounded-2xl border border-border dark:border-slate-800">
              <p className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-3">
                🔐 Akun Login Guru
              </p>
{/* Toggle: pakai user yang sudah ada */}
              {availableUsers.length > 0 && (
                <div className="mb-3">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={!!form.user_id}
                      onChange={e => setForm(p => ({ ...p, user_id: e.target.checked ? (availableUsers[0]?.id || '') : '' }))}
                      className="rounded"
                    />
                    <span className="text-sm font-semibold text-slate-600 dark:text-slate-300">Gunakan user yang sudah ada (dari Manajemen User)</span>
                  </label>
                  {form.user_id && (
                    <select
                      name="user_id"
                      value={form.user_id}
                      onChange={ch}
                      className="input-field mt-2"
                    >
                      <option value="">-- Pilih User --</option>
                      {availableUsers.map(u => (
                        <option key={u.id} value={u.id}>{u.nama} — {u.email}</option>
                      ))}
                    </select>
                  )}
                </div>
              )}

              {/* Form email/password hanya jika tidak pakai user yang sudah ada */}
              {!form.user_id && (
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">Email * <span className="font-normal normal-case text-slate-400">(harus unik)</span></label>
                    <input type="email" name="email" value={form.email} onChange={ch}
                      className="input-field" required={!form.user_id} placeholder="guru@sekolah.sch.id" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">Password * (min. 8)</label>
                    <input type="password" name="password" value={form.password} onChange={ch}
                      className="input-field" required={!form.user_id} minLength={8} placeholder="Min. 8 karakter" />
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">NIP</label>
              <input name="nip" value={form.nip} onChange={ch}
                className="input-field" placeholder="Nomor Induk Pegawai" />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">Nama Lengkap * <span className="font-normal normal-case text-slate-400">(min. 3)</span></label>
              <input name="nama" value={form.nama} onChange={ch}
                className="input-field" required minLength={3} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">Jenis Kelamin</label>
              <select name="jenis_kelamin" value={form.jenis_kelamin} onChange={ch} className="input-field">
                <option value="L">Laki-laki</option>
                <option value="P">Perempuan</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">Telepon</label>
              <input name="telepon" value={form.telepon} onChange={ch}
                className="input-field" placeholder="08xx-xxxx-xxxx" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">Alamat</label>
            <textarea name="alamat" value={form.alamat} onChange={ch}
              className="input-field" rows="2" />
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
        title="Hapus Data Guru"
        message={`Yakin ingin menghapus data guru "${deleteTarget?.nama}"?\nTindakan ini tidak dapat dibatalkan.`}
        loading={deleting}
        onConfirm={() => handleDelete(deleteTarget.id)}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}