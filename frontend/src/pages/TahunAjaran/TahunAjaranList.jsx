import { useEffect, useState } from 'react';
import { semesterService } from '../../services/semesterService';
import { tahunAjaranService } from '../../services/tahunAjaranService';
import LoadingSpinner from '../../components/Common/LoadingSpinner';
import Modal from '../../components/Common/Modal';
import Alert from '../../components/Common/Alert';
import ConfirmDialog from '../../components/Common/ConfirmDialog';
import PageHeader from '../../components/Common/PageHeader';
import StatCard from '../../components/Common/StatCard';
import EmptyState from '../../components/Common/EmptyState';

const toArray = (res) => (Array.isArray(res) ? res : (res?.data || []));

const SemesterTahunAjaranPage = () => {
  const [tahunAjaran, setTahunAjaran] = useState([]);
  const [semester, setSemester] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [showModalTA, setShowModalTA] = useState(false);
  const [editingTA, setEditingTA] = useState(null);
  const [formTA, setFormTA] = useState({ nama: '', is_aktif: false });
  const [errTA, setErrTA] = useState('');

  const [showModalSemester, setShowModalSemester] = useState(false);
  const [editingSem, setEditingSem] = useState(null);
  const [formSemester, setFormSemester] = useState({ nama: '', tahun_ajaran_id: '', is_aktif: false });
  const [errSem, setErrSem] = useState('');

  const [alert, setAlert] = useState({ show: false, type: '', message: '' });
  const [confirmDelete, setConfirmDelete] = useState({ open: false, type: '', item: null });

  useEffect(() => { fetchData(); }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [ta, sem] = await Promise.all([
        tahunAjaranService.getAll(),
        semesterService.getAll(),
      ]);
      setTahunAjaran(toArray(ta.data));
      setSemester(toArray(sem.data));
    } catch {
      showAlert('error', 'Gagal memuat data tahun ajaran & semester');
    } finally {
      setLoading(false);
    }
  };

  const showAlert = (type, message) => {
    setAlert({ show: true, type, message });
    setTimeout(() => setAlert({ show: false, type: '', message: '' }), 4000);
  };

  const openCreateTA = () => {
    setEditingTA(null);
    setFormTA({ nama: '', is_aktif: tahunAjaran.length === 0 });
    setErrTA('');
    setShowModalTA(true);
  };

  const openEditTA = (ta) => {
    setEditingTA(ta);
    setFormTA({ nama: ta.nama, is_aktif: !!ta.is_aktif });
    setErrTA('');
    setShowModalTA(true);
  };

  const handleSubmitTA = async (e) => {
    e.preventDefault();
    setSaving(true);
    setErrTA('');
    try {
      const payload = { nama: formTA.nama.trim(), is_aktif: !!formTA.is_aktif };
      if (editingTA) {
        await tahunAjaranService.update(editingTA.id, payload);
        showAlert('success', 'Tahun Ajaran berhasil diperbarui');
      } else {
        await tahunAjaranService.create(payload);
        showAlert('success', 'Tahun Ajaran berhasil ditambahkan');
      }
      setShowModalTA(false);
      fetchData();
    } catch (err) {
      const msg = err.response?.data?.message || err.response?.data?.errors || 'Gagal menyimpan tahun ajaran';
      setErrTA(String(msg));
    } finally {
      setSaving(false);
    }
  };

  const handleActivateTA = async (ta) => {
    try {
      await tahunAjaranService.update(ta.id, { is_aktif: true });
      showAlert('success', `Tahun Ajaran ${ta.nama} sekarang aktif`);
      fetchData();
    } catch (err) {
      showAlert('error', err.response?.data?.message || 'Gagal mengaktifkan tahun ajaran');
    }
  };

  const openCreateSem = () => {
    setEditingSem(null);
    const activeTA = tahunAjaran.find(t => t.is_aktif) || tahunAjaran[0];
    setFormSemester({ nama: 'Ganjil', tahun_ajaran_id: activeTA ? String(activeTA.id) : '', is_aktif: semester.length === 0 });
    setErrSem('');
    setShowModalSemester(true);
  };

  const openEditSem = (sem) => {
    setEditingSem(sem);
    setFormSemester({ nama: sem.nama, tahun_ajaran_id: String(sem.tahun_ajaran_id), is_aktif: !!sem.is_aktif });
    setErrSem('');
    setShowModalSemester(true);
  };

  const handleSubmitSemester = async (e) => {
    e.preventDefault();
    setSaving(true);
    setErrSem('');
    try {
      if (editingSem) {
        await semesterService.update(editingSem.id, {
          nama: formSemester.nama,
          is_aktif: !!formSemester.is_aktif,
        });
        showAlert('success', 'Semester berhasil diperbarui');
      } else {
        await semesterService.create({
          nama: formSemester.nama,
          tahun_ajaran_id: Number(formSemester.tahun_ajaran_id),
          is_aktif: !!formSemester.is_aktif,
        });
        showAlert('success', 'Semester berhasil ditambahkan');
      }
      setShowModalSemester(false);
      fetchData();
    } catch (err) {
      const msg = err.response?.data?.message || err.response?.data?.errors || 'Gagal menyimpan semester';
      setErrSem(String(msg));
    } finally {
      setSaving(false);
    }
  };

  const handleActivateSem = async (sem) => {
    try {
      await semesterService.update(sem.id, { is_aktif: true });
      showAlert('success', `Semester ${sem.nama} (${sem.tahun_ajaran?.nama || ''}) sekarang aktif`);
      fetchData();
    } catch (err) {
      showAlert('error', err.response?.data?.message || 'Gagal mengaktifkan semester');
    }
  };

  const handleConfirmDelete = async () => {
    const { type, item } = confirmDelete;
    if (!item) return;
    try {
      if (type === 'ta') {
        await tahunAjaranService.delete(item.id);
        showAlert('success', `Tahun Ajaran ${item.nama} dihapus`);
      } else {
        await semesterService.delete(item.id);
        showAlert('success', `Semester ${item.nama} dihapus`);
      }
      fetchData();
    } catch (err) {
      showAlert('error', err.response?.data?.message || 'Gagal menghapus data');
    } finally {
      setConfirmDelete({ open: false, type: '', item: null });
    }
  };

  if (loading) {
    return <div className="flex justify-center h-96 items-center"><LoadingSpinner size="lg" /></div>;
  }

  const activeTA = tahunAjaran.find(t => t.is_aktif);
  const activeSem = semester.find(s => s.is_aktif);
  const semesterPerTA = (taId) => semester.filter(s => String(s.tahun_ajaran_id) === String(taId));

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <PageHeader
        icon="🗓️"
        iconBg="from-violet-600 to-indigo-500 shadow-violet-600/20"
        title="Semester & Tahun Ajaran"
        subtitle={`Kelola periode akademik sekolah • ${tahunAjaran.length} tahun ajaran, ${semester.length} semester`}
      >
        <button type="button" onClick={openCreateTA} className="btn-secondary">
          ➕ Tahun Ajaran
        </button>
        <button
          type="button"
          onClick={openCreateSem}
          className="px-5 py-3 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-500 hover:from-violet-500 hover:to-indigo-400 text-white font-bold text-sm shadow-md shadow-violet-600/20 transition-all"
        >
          ➕ Semester
        </button>
      </PageHeader>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard label="Total Tahun Ajaran" value={tahunAjaran.length} sub={activeTA ? `Aktif: ${activeTA.nama}` : 'Belum ada yang aktif'} color="indigo" icon="🗓️" />
        <StatCard label="Total Semester" value={semester.length} sub={activeSem ? `Aktif: ${activeSem.nama} ${activeSem.tahun_ajaran?.nama || ''}` : 'Belum ada yang aktif'} color="purple" icon="📅" />
        <StatCard label="Semester Ganjil / Genap" value={`${semester.filter(s => s.nama === 'Ganjil').length} / ${semester.filter(s => s.nama === 'Genap').length}`} color="blue" icon="1️⃣" />
      </div>

      {alert.show && <Alert type={alert.type} message={alert.message} onClose={() => setAlert({ show: false, type: '', message: '' })} />}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Tahun Ajaran Cards */}
        <div className="card p-6 border border-slate-200 dark:border-slate-800 shadow-xl bg-white dark:bg-slate-900 rounded-3xl">
          <div className="flex items-center justify-between mb-5">
            <h3 className="text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              🗓️ Tahun Ajaran
            </h3>
            <span className="px-3 py-1 rounded-full bg-violet-50 dark:bg-violet-950/40 text-violet-600 dark:text-violet-400 text-xs font-bold">
              {tahunAjaran.length} periode
            </span>
          </div>

          <div className="space-y-3">
            {tahunAjaran.length === 0 ? (
              <div className="text-center py-10">
                <div className="text-4xl mb-2">🗓️</div>
                <p className="text-slate-400 dark:text-slate-500 font-semibold">Belum ada tahun ajaran</p>
              </div>
            ) : (
              tahunAjaran.map((ta, i) => (
                <div
                  key={ta.id}
                  className={`p-4 rounded-2xl border transition-all ${
                    ta.is_aktif
                      ? 'border-emerald-300 dark:border-emerald-700 bg-emerald-50/40 dark:bg-emerald-950/20'
                      : 'border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/30'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 shrink-0 rounded-xl bg-gradient-to-br from-violet-600 to-indigo-500 flex items-center justify-center text-white text-sm font-black">
                        {i + 1}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="font-extrabold text-slate-900 dark:text-white truncate">{ta.nama}</p>
                          {ta.is_aktif && (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold">
                              Aktif
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {semesterPerTA(ta.id).length} semester terdaftar
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {!ta.is_aktif && (
                        <button
                          type="button"
                          onClick={() => handleActivateTA(ta)}
                          className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                        >
                          Aktifkan
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openEditTA(ta)}
                        className="px-2.5 py-1 rounded-lg bg-slate-200/70 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete({ open: true, type: 'ta', item: ta })}
                        className="px-2.5 py-1 rounded-lg bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 hover:bg-red-100 text-xs font-semibold"
                      >
                        Hapus
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Semester Table */}
        <div className="card p-6 border border-slate-200 dark:border-slate-800 shadow-xl bg-white dark:bg-slate-900 rounded-3xl">
          <div className="flex items-center justify-between mb-5">
            <h3 className="text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              📅 Daftar Semester
            </h3>
            <span className="px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 text-xs font-bold">
              {semester.length} semester
            </span>
          </div>

          <div className="overflow-x-auto -mx-6">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-950/40 border-b border-slate-100 dark:border-slate-800/60">
                  <th className="px-6 py-3 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Semester</th>
                  <th className="px-4 py-3 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Tahun Ajaran</th>
                  <th className="px-4 py-3 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Status</th>
                  <th className="px-6 py-3 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {semester.length === 0 ? (
                  <EmptyState colSpan={4} icon="📅" title="Belum ada semester" message='Klik "Tambah Semester" untuk membuat semester baru' />
                ) : semester.map(sem => (
                  <tr key={sem.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-950/20 transition-colors">
                    <td className="px-6 py-3">
                      <span className={`px-3 py-1 rounded-xl text-xs font-bold border ${
                        sem.nama === 'Genap'
                          ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border-amber-100 dark:border-amber-900/40'
                          : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border-emerald-100 dark:border-emerald-900/40'
                      }`}>
                        {sem.nama}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-700 dark:text-slate-300">{sem.tahun_ajaran?.nama || '-'}</td>
                    <td className="px-4 py-3">
                      {sem.is_aktif ? (
                        <span className="px-2.5 py-1 rounded-full bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 text-xs font-bold">
                          Aktif
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400 dark:text-slate-500">Nonaktif</span>
                      )}
                    </td>
                    <td className="px-6 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        {!sem.is_aktif && (
                          <button
                            type="button"
                            onClick={() => handleActivateSem(sem)}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                          >
                            Aktifkan
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEditSem(sem)}
                          className="px-2.5 py-1 rounded-lg bg-slate-200/70 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete({ open: true, type: 'sem', item: sem })}
                          className="px-2.5 py-1 rounded-lg bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 hover:bg-red-100 text-xs font-semibold"
                        >
                          Hapus
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Modal Tahun Ajaran */}
      <Modal
        isOpen={showModalTA}
        onClose={() => setShowModalTA(false)}
        title={editingTA ? 'Edit Tahun Ajaran' : 'Tambah Tahun Ajaran'}
        size="md"
      >
        <form onSubmit={handleSubmitTA} className="space-y-4">
          {errTA && <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-xl text-sm text-red-700 dark:text-red-300">{errTA}</div>}

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">Nama Tahun Ajaran *</label>
            <input
              className="input-field"
              placeholder="Contoh: 2025/2026"
              value={formTA.nama}
              onChange={e => setFormTA({ ...formTA, nama: e.target.value })}
              required
            />
          </div>

          <label className="flex items-center gap-2.5 cursor-pointer text-sm text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={formTA.is_aktif}
              onChange={e => setFormTA({ ...formTA, is_aktif: e.target.checked })}
              className="w-4 h-4 rounded"
            />
            <span>Set sebagai Tahun Ajaran Aktif</span>
          </label>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
            <button type="button" className="btn-secondary" onClick={() => setShowModalTA(false)}>Batal</button>
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? 'Menyimpan...' : 'Simpan'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Semester */}
      <Modal
        isOpen={showModalSemester}
        onClose={() => setShowModalSemester(false)}
        title={editingSem ? 'Edit Semester' : 'Tambah Semester'}
        size="md"
      >
        <form onSubmit={handleSubmitSemester} className="space-y-4">
          {errSem && <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-xl text-sm text-red-700 dark:text-red-300">{errSem}</div>}

          {!editingSem && (
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">Tahun Ajaran *</label>
              <select
                className="input-field"
                value={formSemester.tahun_ajaran_id}
                onChange={e => setFormSemester({ ...formSemester, tahun_ajaran_id: e.target.value })}
                required
              >
                <option value="">-- Pilih Tahun Ajaran --</option>
                {tahunAjaran.map(ta => (
                  <option key={ta.id} value={ta.id}>{ta.nama} {ta.is_aktif ? '(Aktif)' : ''}</option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">Semester *</label>
            <select
              className="input-field"
              value={formSemester.nama}
              onChange={e => setFormSemester({ ...formSemester, nama: e.target.value })}
              required
            >
              <option value="">-- Pilih Semester --</option>
              <option value="Ganjil">Ganjil</option>
              <option value="Genap">Genap</option>
            </select>
          </div>

          <label className="flex items-center gap-2.5 cursor-pointer text-sm text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={formSemester.is_aktif}
              onChange={e => setFormSemester({ ...formSemester, is_aktif: e.target.checked })}
              className="w-4 h-4 rounded"
            />
            <span>Set sebagai Semester Aktif</span>
          </label>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
            <button type="button" className="btn-secondary" onClick={() => setShowModalSemester(false)}>Batal</button>
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? 'Menyimpan...' : 'Simpan'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={confirmDelete.open}
        title={confirmDelete.type === 'ta' ? 'Hapus Tahun Ajaran' : 'Hapus Semester'}
        message={`Yakin ingin menghapus ${confirmDelete.item?.nama || 'data ini'}?`}
        confirmText="Hapus"
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmDelete({ open: false, type: '', item: null })}
      />
    </div>
  );
};

export default SemesterTahunAjaranPage;
