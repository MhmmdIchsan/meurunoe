import { useState, useEffect } from 'react';
import { orangTuaService } from '../../services/orangTuaService';
import { userService } from '../../services/userService';
import { siswaService } from '../../services/siswaService';
import api from '../../utils/api';
import LoadingSpinner from '../../components/Common/LoadingSpinner';
import Modal from '../../components/Common/Modal';
import Alert from '../../components/Common/Alert';
import PageHeader from '../../components/Common/PageHeader';
import StatCard from '../../components/Common/StatCard';
import EmptyState from '../../components/Common/EmptyState';
import ConfirmDialog from '../../components/Common/ConfirmDialog';

const EMPTY_FORM = {
  nama: '',
  email: '',
  password: '',
  telepon: '',
  alamat: '',
  pekerjaan: '',
  user_id: '',
};

const AVATAR_COLORS = [
  'from-amber-500 to-orange-500',
  'from-cyan-500 to-teal-500',
  'from-fuchsia-500 to-purple-500',
  'from-emerald-500 to-green-500',
  'from-rose-500 to-pink-500',
];

const avatarColor = (id) => AVATAR_COLORS[Number(id) % AVATAR_COLORS.length];
const initials = (nama) =>
  (nama || '')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map(w => w[0].toUpperCase())
    .join('') || '?';

const HUBUNGAN_LABEL = { wali: 'Wali', ayah: 'Ayah', ibu: 'Ibu' };

const ROLE_ORTU_ID = 6;

export default function OrangTuaList() {
  const [orangTuaList, setOrangTuaList] = useState([]);
  const [siswaList, setSiswaList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [success, setSuccess] = useState('');
  const [errMsg, setErrMsg] = useState('');
  const [search, setSearch] = useState('');
const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [availableUsers, setAvailableUsers] = useState([]);

  // Assign siswa state
  const [selectedSiswaIds, setSelectedSiswaIds] = useState([]);
  const [hubunganMap, setHubunganMap] = useState({});
  const [currentAnak, setCurrentAnak] = useState([]);

  useEffect(() => { fetchAll(); }, []);

  async function fetchAll() {
    setLoading(true);
    try {
      const [ortRes, siswaRes] = await Promise.all([
        orangTuaService.getAll({ page: 1, limit: 100 }),
        siswaService.getAll({ page: 1, limit: 100 }),
      ]);

      const rawOrt = ortRes.data;
      const ortList = Array.isArray(rawOrt) ? rawOrt : (rawOrt?.data || []);

      setOrangTuaList(ortList);

      const rawSiswa = siswaRes.data;
      setSiswaList(Array.isArray(rawSiswa) ? rawSiswa : (rawSiswa?.data || []));
    } catch (e) {
      console.error('Error:', e);
      setErrMsg('Gagal memuat data');
    } finally {
      setLoading(false);
    }
  }

  async function openAdd() {
    setEditMode(false);
    setSelected(null);
    setForm(EMPTY_FORM);
    setErrMsg('');
    setSuccess('');
    try {
      const res = await userService.getAll({ role_id: ROLE_ORTU_ID, limit: 200 });
      const users = Array.isArray(res.data) ? res.data : (res.data?.data || []);
      const ortuUserIds = new Set(orangTuaList.map(o => o.user_id));
      setAvailableUsers(users.filter(u => !ortuUserIds.has(u.id)));
    } catch { setAvailableUsers([]); }
    setShowModal(true);
  }

  function openEdit(item) {
    setEditMode(true);
    setSelected(item);
    setForm({
      nama: item.nama || '',
      email: item.user?.email || item.email || '',
      telepon: item.telepon || '',
      alamat: item.alamat || '',
      pekerjaan: item.pekerjaan || '',
    });
    setErrMsg('');
    setSuccess('');
    setShowModal(true);
  }

  async function openAssign(orangTua) {
    setSelected(orangTua);

    const anak = orangTua.anak || [];
    setCurrentAnak(anak);

    const siswaIds = anak.map(a => a.siswa_id || a.siswa?.id).filter(Boolean);
    setSelectedSiswaIds(siswaIds);

    const hMap = {};
    anak.forEach(a => {
      const sid = a.siswa_id || a.siswa?.id;
      if (sid) {
        hMap[sid] = a.hubungan || 'wali';
      }
    });
    setHubunganMap(hMap);

    setShowAssignModal(true);
  }

  async function handleDelete(id) {
    setDeleting(true);
    try {
      await orangTuaService.delete(id);
      setDeleteTarget(null);
      setSuccess('Orang tua berhasil dihapus');
      fetchAll();
      setTimeout(() => setSuccess(''), 3000);
    } catch (e) {
      setDeleteTarget(null);
      setErrMsg('Gagal hapus: ' + (e.response?.data?.message || e.message));
    } finally {
      setDeleting(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setErrMsg('');
    setSaving(true);

    try {
      const payload = {
        nama: form.nama,
        email: form.email,
        telepon: form.telepon,
        alamat: form.alamat,
        pekerjaan: form.pekerjaan,
      };

      if (editMode) {
        await orangTuaService.update(selected.id, payload);
        setSuccess('Orang tua berhasil diperbarui');
      } else {
        if (form.user_id) {
          payload.user_id = Number(form.user_id);
        } else {
          payload.password = form.password || 'password123';
          payload.email = form.email;
        }
        await orangTuaService.create(payload);
        setSuccess(form.user_id
          ? 'Orang tua berhasil ditambahkan'
          : 'Orang tua berhasil ditambahkan. Password default: password123');
      }

      setShowModal(false);
      fetchAll();
      setTimeout(() => setSuccess(''), 4000);
    } catch (e) {
      const data = e.response?.data;
      let msg = 'Gagal menyimpan data orang tua';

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

  async function handleAssignSiswa(e) {
    e.preventDefault();
    setErrMsg('');
    setSaving(true);

    try {
      const assignments = selectedSiswaIds.map(siswaId => ({
        siswa_id: siswaId,
        hubungan: hubunganMap[siswaId] || 'wali',
      }));

      try {
        await orangTuaService.assignSiswa(selected.id, assignments);
      } catch (err) {
        if (err.response?.status === 400) {
          const response = await api.post(`/orang-tua/${selected.id}/assign-siswa`, {
            siswa_ids: selectedSiswaIds,
          });
          if (!response.data.success) throw err;
        } else {
          throw err;
        }
      }

      setSuccess(`${selectedSiswaIds.length} siswa berhasil di-assign ke ${selected.nama}`);
      setShowAssignModal(false);

      await fetchAll();

      setTimeout(() => setSuccess(''), 4000);
    } catch (e) {
      const msg = e.response?.data?.message || e.message || 'Gagal assign siswa';
      setErrMsg(msg);
    } finally {
      setSaving(false);
    }
  }

  function toggleSiswa(siswaId) {
    setSelectedSiswaIds(prev => {
      if (prev.includes(siswaId)) {
        setHubunganMap(hm => {
          const newMap = { ...hm };
          delete newMap[siswaId];
          return newMap;
        });
        return prev.filter(id => id !== siswaId);
      } else {
        setHubunganMap(hm => ({ ...hm, [siswaId]: 'wali' }));
        return [...prev, siswaId];
      }
    });
  }

  function handleHubunganChange(siswaId, hubungan) {
    setHubunganMap(prev => ({ ...prev, [siswaId]: hubungan }));
  }

  const ch = (e) => setForm(p => ({ ...p, [e.target.name]: e.target.value }));

  const filtered = orangTuaList.filter(o =>
    o.nama?.toLowerCase().includes(search.toLowerCase()) ||
    o.email?.toLowerCase().includes(search.toLowerCase()) ||
    o.telepon?.includes(search) ||
    o.pekerjaan?.toLowerCase().includes(search.toLowerCase())
  );

  const totalAnak = orangTuaList.reduce((acc, o) => acc + (o.anak?.length || 0), 0);

  if (loading) return (
    <div className="flex items-center justify-center h-96"><LoadingSpinner size="lg" /></div>
  );

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <PageHeader
        icon="👨‍👩‍👧"
        iconBg="from-amber-500 to-orange-500 shadow-amber-500/20"
        title="Data Orang Tua"
        subtitle={`Manajemen data orang tua / wali siswa dan relasi anak • ${orangTuaList.length} orang tua`}
      >
        <button
          onClick={openAdd}
          className="px-5 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-white font-bold text-sm shadow-md shadow-amber-500/20 hover:scale-[1.02] active:scale-[0.98] transition-all duration-200"
        >
          ➕ Tambah Orang Tua
        </button>
      </PageHeader>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard label="Total Orang Tua" value={orangTuaList.length} sub="Orang tua / wali terdaftar" color="amber" icon="👨‍👩‍👧" />
        <StatCard label="Total Relasi Anak" value={totalAnak} sub="Jumlah siswa terhubung" color="emerald" icon="🧒" />
        <StatCard label="Total Siswa" value={siswaList.length} sub="Siswa tersedia untuk assign" color="blue" icon="🎓" />
      </div>

      {success && <Alert type="success" message={success} onClose={() => setSuccess('')} />}
      {errMsg && !showModal && !showAssignModal && <Alert type="error" message={errMsg} onClose={() => setErrMsg('')} />}

      {/* Search Bar */}
      <div className="card p-4 flex flex-col md:flex-row gap-3 rounded-2xl border border-slate-200 dark:border-slate-800">
        <div className="relative flex-1">
          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">🔍</span>
          <input
            type="text"
            placeholder="Cari nama, email, telepon, atau pekerjaan..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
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
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Orang Tua</th>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Email</th>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Telepon</th>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Pekerjaan</th>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Anak</th>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {filtered.length === 0 ? (
                <EmptyState
                  colSpan={6}
                  icon={search ? '🔍' : '👨‍👩‍👧'}
                  title={search ? 'Tidak ada data yang cocok' : 'Belum ada data orang tua'}
                  message={search ? 'Coba ubah kata kunci pencarian' : 'Klik "Tambah Orang Tua" untuk menambahkan data pertama'}
                />
              ) : filtered.map(o => {
                const jumlahAnak = o.anak?.length || 0;
                return (
                  <tr key={o.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-950/20 transition-colors group">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className={`w-10 h-10 shrink-0 rounded-full bg-gradient-to-br ${avatarColor(o.id)} text-white text-sm font-black flex items-center justify-center shadow-md`}>
                          {initials(o.nama)}
                        </div>
                        <div>
                          <span className="font-bold text-slate-900 dark:text-slate-100 block">{o.nama || '-'}</span>
                          <span className="text-xs text-slate-400 dark:text-slate-500 truncate max-w-56 block">{o.alamat || 'Alamat belum diisi'}</span>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 font-semibold text-slate-600 dark:text-slate-300">{o.user?.email || o.email || '-'}</td>
                    <td className="px-6 py-4 font-mono text-sm text-slate-700 dark:text-slate-300">{o.telepon || '-'}</td>
                    <td className="px-6 py-4">
                      <span className="px-3 py-1 rounded-xl bg-purple-50 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400 text-xs font-bold border border-purple-100 dark:border-purple-900/40">
                        {o.pekerjaan || '-'}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <button
                        onClick={() => openAssign(o)}
                        className={`px-3 py-1 rounded-xl text-xs font-bold border transition-all hover:scale-105 ${
                          jumlahAnak > 0
                            ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border-emerald-100 dark:border-emerald-900/40 hover:bg-emerald-100 dark:hover:bg-emerald-950/60'
                            : 'bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border-amber-100 dark:border-amber-900/40 hover:bg-amber-100 dark:hover:bg-amber-950/60'
                        }`}>
                        {jumlahAnak > 0 ? `${jumlahAnak} anak` : 'Assign'}
                      </button>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex justify-end gap-2 opacity-100 lg:opacity-0 lg:group-hover:opacity-100 transition-opacity">
                        <button onClick={() => openEdit(o)} className="px-3 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-indigo-600 dark:text-indigo-400 text-xs font-bold transition-colors">
                          ✏️ Edit
                        </button>
                        <button onClick={() => setDeleteTarget(o)} className="px-3 py-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30 text-rose-600 dark:text-rose-400 text-xs font-bold transition-colors">
                          🗑️ Hapus
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Form */}
      <Modal isOpen={showModal} onClose={() => setShowModal(false)}
        title={editMode ? 'Edit Orang Tua' : 'Tambah Orang Tua'} size="lg">
        <form onSubmit={handleSubmit} className="space-y-4">
          {errMsg && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 whitespace-pre-line">
              {errMsg}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">Nama Lengkap *</label>
            <input type="text" name="nama" value={form.nama} onChange={ch}
              className="input-field" required />
          </div>

          {/* Akun Login — hanya saat CREATE */}
          {!editMode && (
            <div className="p-4 bg-slate-50 dark:bg-slate-950/40 rounded-2xl border border-slate-200 dark:border-slate-800">
              <p className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-3">
                🔐 Akun Login Orang Tua
              </p>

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
                    <select name="user_id" value={form.user_id} onChange={ch} className="input-field mt-2">
                      <option value="">-- Pilih User --</option>
                      {availableUsers.map(u => (
                        <option key={u.id} value={u.id}>{u.nama} — {u.email}</option>
                      ))}
                    </select>
                  )}
                </div>
              )}

              {!form.user_id && (
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">Email *</label>
                    <input type="email" name="email" value={form.email} onChange={ch}
                      className="input-field" required={!form.user_id} />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">Password</label>
                    <input type="text" name="password" value={form.password} onChange={ch}
                      className="input-field" placeholder="Default: password123" />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Email — hanya tampil di edit mode (create sudah di section akun) */}
          {editMode && (
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">Email</label>
              <input type="email" name="email" value={form.email} onChange={ch} className="input-field" />
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">Telepon</label>
              <input type="tel" name="telepon" value={form.telepon} onChange={ch}
                className="input-field" />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">Pekerjaan</label>
              <input type="text" name="pekerjaan" value={form.pekerjaan} onChange={ch}
                className="input-field" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">Alamat</label>
            <textarea name="alamat" value={form.alamat} onChange={ch}
              className="input-field" rows="3" />
          </div>

          <div className="p-4 bg-blue-50 dark:bg-blue-950/40 rounded-xl text-sm text-blue-800 dark:text-blue-300 border border-blue-100 dark:border-blue-900/40">
            <strong>ℹ️ Info:</strong>{' '}
            {editMode ? (
              <span>Setelah update, Anda bisa assign siswa di tabel → klik tombol "X anak"</span>
            ) : form.user_id ? (
              <span>Data orang tua akan ditautkan ke user yang dipilih. Setelah simpan, assign siswa melalui kolom Anak.</span>
            ) : (
              <span>Password default untuk login orang tua adalah: <strong>password123</strong>. Orang tua bisa mengubahnya setelah login.</span>
            )}
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
            <button type="button" onClick={() => setShowModal(false)} className="btn-secondary">
              Batal
            </button>
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? 'Menyimpan...' : (editMode ? 'Update' : 'Simpan')}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Assign Siswa */}
      <Modal isOpen={showAssignModal} onClose={() => setShowAssignModal(false)}
        title={`Assign Siswa ke ${selected?.nama}`} size="lg">
        <form onSubmit={handleAssignSiswa} className="space-y-4">
          {errMsg && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
              {errMsg}
            </div>
          )}

          <div className="p-4 bg-amber-50 dark:bg-amber-950/40 rounded-xl text-sm text-amber-800 dark:text-amber-300 border border-amber-100 dark:border-amber-900/40">
            <strong>ℹ️ Pilih siswa</strong> yang merupakan anak dari {selected?.nama}.
            Centang/uncentang untuk assign/unassign.
          </div>

          <div className="max-h-96 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-100 dark:divide-slate-800/60">
            {siswaList.length === 0 ? (
              <div className="text-center py-12 text-slate-400 dark:text-slate-500 font-semibold">Belum ada siswa</div>
            ) : siswaList.map(s => {
              const isChecked = selectedSiswaIds.includes(s.id);
              return (
                <div key={s.id} className={`p-3 transition-colors ${isChecked ? 'bg-indigo-50/60 dark:bg-indigo-950/30' : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'}`}>
                  <label className="flex items-center gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => toggleSiswa(s.id)}
                      className="w-5 h-5 rounded-lg border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <div className={`w-9 h-9 shrink-0 rounded-full bg-gradient-to-br ${avatarColor(s.id)} text-white text-xs font-black flex items-center justify-center shadow-md`}>
                      {initials(s.nama)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-bold text-slate-900 dark:text-slate-100 truncate">{s.nama}</div>
                      <div className="text-xs text-slate-400 dark:text-slate-500">
                        {s.nisn} • Kelas {s.kelas?.nama_kelas || s.kelas?.nama || '-'}
                      </div>
                    </div>
                    {isChecked && (
                      <select
                        value={hubunganMap[s.id] || 'wali'}
                        onChange={(e) => handleHubunganChange(s.id, e.target.value)}
                        onClick={(e) => e.stopPropagation()}
                        className="w-28 py-1.5 px-2 text-sm rounded-xl bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      >
                        {Object.entries(HUBUNGAN_LABEL).map(([k, v]) => (
                          <option key={k} value={k}>{v}</option>
                        ))}
                      </select>
                    )}
                  </label>
                </div>
              );
            })}
          </div>

          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/40 border border-slate-100 dark:border-slate-800 text-sm font-semibold text-slate-700 dark:text-slate-300">
            ✨ Total terpilih: <span className="text-indigo-600 dark:text-indigo-400 font-black">{selectedSiswaIds.length}</span> siswa
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
            <button type="button" onClick={() => setShowAssignModal(false)} className="btn-secondary">
              Batal
            </button>
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? 'Menyimpan...' : `Simpan (${selectedSiswaIds.length} siswa)`}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={!!deleteTarget}
        title="Hapus Data Orang Tua"
        message={`Yakin ingin menghapus data "${deleteTarget?.nama}"?\nRelasi anak dengan orang tua ini juga akan dihapus.`}
        loading={deleting}
        onConfirm={() => handleDelete(deleteTarget.id)}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}