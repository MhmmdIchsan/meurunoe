import { useState, useEffect } from 'react';
import { jadwalService } from '../../services/jadwalService';
import { kelasService } from '../../services/kelasService';
import { guruService } from '../../services/guruService';
import { mataPelajaranService } from '../../services/matapelajaranService';
import { semesterService } from '../../services/semesterService';
import { useAuth, extractRole } from '../../context/AuthContext';
import LoadingSpinner from '../../components/Common/LoadingSpinner';
import Modal from '../../components/Common/Modal';
import Alert from '../../components/Common/Alert';
import PageHeader from '../../components/Common/PageHeader';
import EmptyState from '../../components/Common/EmptyState';
import ConfirmDialog from '../../components/Common/ConfirmDialog';
import { Link } from 'react-router-dom';

const HARI = {
  1: 'Senin',
  2: 'Selasa', 
  3: 'Rabu',
  4: 'Kamis',
  5: 'Jumat',
  6: 'Sabtu',
};

const EMPTY_FORM = {
  kelas_id: '',
  guru_id: '',
  mata_pelajaran_id: '',
  semester_id: '',
  hari_ke: '',
  jam_mulai: '',
  jam_selesai: '',
};

export default function JadwalList() {
  const { user } = useAuth();
  const role = extractRole(user);

  const [viewMode, setViewMode] = useState('table'); // table | timetable
  const [jadwalList, setJadwalList] = useState([]);
  const [kelasList, setKelasList]   = useState([]);
  const [guruList, setGuruList]     = useState([]);
  const [mapelList, setMapelList]   = useState([]);
  const [semesterList, setSemesterList] = useState([]);
  const [semesterAktif, setSemesterAktif] = useState(null);

  const [loading, setLoading]     = useState(true);
  const [saving, setSaving]       = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [editMode, setEditMode]   = useState(false);
  const [selected, setSelected]   = useState(null);
  const [form, setForm]           = useState(EMPTY_FORM);
  const [success, setSuccess]     = useState('');
  const [errMsg, setErrMsg]       = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting]   = useState(false);

  // Filter
  const [filterSemester, setFilterSemester] = useState('');
  const [filterKelas, setFilterKelas]       = useState('');
  const [filterHari, setFilterHari]         = useState('');

  useEffect(() => { fetchAll(); }, []);
  useEffect(() => {
    if (semesterAktif && !filterSemester) {
      setFilterSemester(String(semesterAktif.id));
    }
  }, [semesterAktif]);

  async function fetchAll() {
    setLoading(true);
    setErrMsg('');
    try {
      const isStaff = role !== 'siswa' && role !== 'orang_tua';
      const [semRes, semAktifRes, kelasRes, guruRes, mapelRes] = await Promise.all([
        semesterService.getAll(),
        semesterService.getAktif().catch(() => ({ data: null })),
        kelasService.getAll(),
        isStaff ? guruService.getAll({ page: 1, limit: 100 }).catch(() => ({ data: [] })) : Promise.resolve({ data: [] }),
        isStaff ? mataPelajaranService.getAll().catch(() => ({ data: [] })) : Promise.resolve({ data: [] }),
      ]);

      const rawSem = semRes.data;
      setSemesterList(Array.isArray(rawSem) ? rawSem : (rawSem?.data || []));

      const aktif = semAktifRes.data;
      setSemesterAktif(aktif);

      const rawKelas = kelasRes.data;
      setKelasList(Array.isArray(rawKelas) ? rawKelas : (rawKelas?.data || []));

      const rawGuru = guruRes.data;
      setGuruList(Array.isArray(rawGuru) ? rawGuru : (rawGuru?.data || []));

      const rawMapel = mapelRes.data;
      setMapelList(Array.isArray(rawMapel) ? rawMapel : (rawMapel?.data || []));

      if (aktif) {
        await fetchJadwal({ semester_id: aktif.id });
      } else {
        await fetchJadwal();
      }
    } catch {
      setErrMsg('Gagal memuat data jadwal');
    } finally {
      setLoading(false);
    }
  }

  async function fetchJadwal(params = {}) {
    try {
      const res = await jadwalService.getAll(params);
      const raw = res.data;
      setJadwalList(Array.isArray(raw) ? raw : (raw?.data || []));
    } catch (e) {
      console.error('Error fetch jadwal:', e);
    }
  }

  function applyFilter() {
    const params = {};
    if (filterSemester) params.semester_id = filterSemester;
    if (filterKelas) params.kelas_id = filterKelas;
    if (filterHari) params.hari_ke = filterHari;
    fetchJadwal(params);
  }

  useEffect(() => {
    if (!loading) applyFilter();
  }, [filterSemester, filterKelas, filterHari]);

  function openAdd() {
    setEditMode(false);
    setSelected(null);
    setForm({
      ...EMPTY_FORM,
      semester_id: semesterAktif?.id || '',
    });
    setErrMsg('');
    setSuccess('');
    setShowModal(true);
  }

  function openEdit(item) {
    setEditMode(true);
    setSelected(item);
    setForm({
      kelas_id:         item.kelas_id || '',
      guru_id:          item.guru_id || '',
      mata_pelajaran_id: item.mata_pelajaran_id || '',
      semester_id:      item.semester_id || '',
      hari_ke:          item.hari_ke || '',
      jam_mulai:        item.jam_mulai || '',
      jam_selesai:      item.jam_selesai || '',
    });
    setErrMsg('');
    setSuccess('');
    setShowModal(true);
  }

  async function handleDelete(id) {
    setDeleting(true);
    try {
      await jadwalService.delete(id);
      setDeleteTarget(null);
      setSuccess('Jadwal berhasil dihapus');
      applyFilter();
      setTimeout(() => setSuccess(''), 3000);
    } catch (e) {
      setDeleteTarget(null);
      alert('Gagal hapus: ' + (e.response?.data?.message || e.message));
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
        kelas_id:         Number(form.kelas_id),
        guru_id:          Number(form.guru_id),
        mata_pelajaran_id: Number(form.mata_pelajaran_id),
        semester_id:      Number(form.semester_id),
        hari_ke:          Number(form.hari_ke),
        jam_mulai:        form.jam_mulai,
        jam_selesai:      form.jam_selesai,
      };

      if (editMode) {
        await jadwalService.update(selected.id, payload);
        setSuccess('Jadwal berhasil diperbarui');
      } else {
        await jadwalService.create(payload);
        setSuccess('Jadwal berhasil ditambahkan');
      }

      setShowModal(false);
      applyFilter();
    } catch (e) {
      const data = e.response?.data;
      
      // Handle conflict error (409) - jadwal bentrok
      if (e.response?.status === 409 && data?.errors) {
        const errors = data.errors;
        if (errors.ada_konflik && Array.isArray(errors.konflik)) {
          // Ambil keterangan dari setiap konflik
          const messages = errors.konflik.map(k => k.keterangan || '').filter(Boolean);
          if (messages.length > 0) {
            setErrMsg('⚠️ Jadwal Bentrok:\n' + messages.join('\n'));
            return;
          }
        }
      }

      // Handle error lainnya
      const msg = data?.message || e.message || 'Gagal menyimpan jadwal';
      setErrMsg(String(msg));
    } finally {
      setSaving(false);
    }
  }

  const ch = (e) => setForm(p => ({ ...p, [e.target.name]: e.target.value }));

  // Hitung jadwal per hari untuk timetable view
  const jadwalPerHari = {};
  for (let i = 1; i <= 6; i++) {
    jadwalPerHari[i] = jadwalList
      .filter(j => j.hari_ke === i)
      .sort((a, b) => a.jam_mulai.localeCompare(b.jam_mulai));
  }

  if (loading) return (
    <div className="flex items-center justify-center h-96"><LoadingSpinner size="lg" /></div>
  );

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <PageHeader
        icon="📅"
        iconBg="from-rose-500 to-pink-500 shadow-rose-500/20"
        title="Jadwal Pelajaran"
        subtitle={semesterAktif
          ? `Semester ${semesterAktif.nama} • ${semesterAktif.tahun_ajaran?.nama}`
          : 'Semester belum diset'}
      >
        <div className="flex items-center gap-2 p-1 rounded-2xl bg-slate-100 dark:bg-slate-800">
          <button
            onClick={() => setViewMode('table')}
            className={`px-4 py-2 rounded-xl text-sm font-bold transition-all ${
              viewMode === 'table'
                ? 'bg-white dark:bg-slate-900 text-rose-600 dark:text-rose-400 shadow-md'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
            }`}
          >
            📋 Tabel
          </button>
          <button
            onClick={() => setViewMode('timetable')}
            className={`px-4 py-2 rounded-xl text-sm font-bold transition-all ${
              viewMode === 'timetable'
                ? 'bg-white dark:bg-slate-900 text-rose-600 dark:text-rose-400 shadow-md'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
            }`}
          >
            🗓️ Jadwal Mingguan
          </button>
        </div>
        {role === 'admin' && (
          <button
            onClick={openAdd}
            className="px-5 py-3 rounded-xl bg-gradient-to-r from-rose-600 to-pink-500 hover:from-rose-500 hover:to-pink-400 text-white font-bold text-sm shadow-md shadow-rose-600/20 hover:scale-[1.02] active:scale-[0.98] transition-all duration-200"
          >
            ➕ Tambah Jadwal
          </button>
        )}
      </PageHeader>

      {success && <Alert type="success" message={success} onClose={() => setSuccess('')} />}
      {errMsg && !showModal && <Alert type="error" message={errMsg} onClose={() => setErrMsg('')} />}

      {/* Filter & View Mode */}
      <div className="card p-4 border border-slate-200 dark:border-slate-800 rounded-2xl">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <select value={filterSemester} onChange={(e) => setFilterSemester(e.target.value)}
            className="input-field">
            <option value="">Semua Semester</option>
            {semesterList.map(s => (
              <option key={s.id} value={s.id}>
                {s.nama} - {s.tahun_ajaran?.nama}
              </option>
            ))}
          </select>

          <select value={filterKelas} onChange={(e) => setFilterKelas(e.target.value)}
            className="input-field">
            <option value="">Semua Kelas</option>
            {kelasList.map(k => (
              <option key={k.id} value={k.id}>{k.nama}</option>
            ))}
          </select>

          <select value={filterHari} onChange={(e) => setFilterHari(e.target.value)}
            className="input-field">
            <option value="">Semua Hari</option>
            {Object.entries(HARI).map(([key, val]) => (
              <option key={key} value={key}>{val}</option>
            ))}
          </select>
        </div>
      </div>

      {viewMode === 'table' ? (
        <TableView
          jadwalList={jadwalList}
          role={role}
          onEdit={openEdit}
          onDelete={(item) => setDeleteTarget(item)}
        />
      ) : (
        <TimetableView
          jadwalPerHari={jadwalPerHari}
          filterKelas={filterKelas}
          kelasList={kelasList}
          role={role}
        />
      )}

      {/* Modal Form */}
      <Modal isOpen={showModal} onClose={() => setShowModal(false)}
        title={editMode ? 'Edit Jadwal' : 'Tambah Jadwal'} size="lg">
        <form onSubmit={handleSubmit} className="space-y-4">
          {errMsg && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 whitespace-pre-line">
              {errMsg}
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">Kelas *</label>
              <select name="kelas_id" value={form.kelas_id} onChange={ch}
                className="input-field" required>
                <option value="">-- Pilih Kelas --</option>
                {kelasList.map(k => (
                  <option key={k.id} value={k.id}>{k.nama}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">Guru *</label>
              <select name="guru_id" value={form.guru_id} onChange={ch}
                className="input-field" required>
                <option value="">-- Pilih Guru --</option>
                {guruList.map(g => (
                  <option key={g.id} value={g.id}>{g.nama}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">Mata Pelajaran *</label>
              <select name="mata_pelajaran_id" value={form.mata_pelajaran_id} onChange={ch}
                className="input-field" required>
                <option value="">-- Pilih Mapel --</option>
                {mapelList.map(m => (
                  <option key={m.id} value={m.id}>{m.nama}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">Semester *</label>
              <select name="semester_id" value={form.semester_id} onChange={ch}
                className="input-field" required>
                <option value="">-- Pilih Semester --</option>
                {semesterList.map(s => (
                  <option key={s.id} value={s.id}>
                    {s.nama} - {s.tahun_ajaran?.nama}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">Hari *</label>
              <select name="hari_ke" value={form.hari_ke} onChange={ch}
                className="input-field" required>
                <option value="">-- Pilih Hari --</option>
                {Object.entries(HARI).map(([key, val]) => (
                  <option key={key} value={key}>{val}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">Jam Mulai *</label>
              <input type="time" name="jam_mulai" value={form.jam_mulai} onChange={ch}
                className="input-field" required />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">Jam Selesai *</label>
              <input type="time" name="jam_selesai" value={form.jam_selesai} onChange={ch}
                className="input-field" required />
            </div>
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

      <ConfirmDialog
        isOpen={!!deleteTarget}
        title="Hapus Jadwal"
        message={'Yakin ingin menghapus jadwal pelajaran ini?\nJadwal yang dihapus tidak dapat dikembalikan.'}
        loading={deleting}
        onConfirm={() => handleDelete(deleteTarget.id)}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// TABLE VIEW
// ═══════════════════════════════════════════════════════════════
function TableView({ jadwalList, role, onEdit, onDelete }) {
  return (
    <div className="card overflow-hidden border border-slate-200 dark:border-slate-800 shadow-xl bg-white dark:bg-slate-900 rounded-3xl">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50 dark:bg-slate-950/40 border-b border-slate-100 dark:border-slate-800/60">
              <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Hari</th>
              <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Jam</th>
              <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Kelas</th>
              <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Mata Pelajaran</th>
              <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Guru</th>
              {role === 'admin' && <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 text-right">Aksi</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
            {jadwalList.length === 0 ? (
              <EmptyState colSpan={role === 'admin' ? 6 : 5} icon="📅" title="Belum ada jadwal" message="Atur jadwal pelajaran untuk semester ini" />
            ) : jadwalList.map(j => (
              <tr key={j.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-950/20 transition-colors group">
                <td className="px-6 py-4">
                  <span className="px-3 py-1 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 text-xs font-bold border border-rose-100 dark:border-rose-900/40">
                    {HARI[j.hari_ke]}
                  </span>
                </td>
                <td className="px-6 py-4 font-mono text-sm text-slate-700 dark:text-slate-300">{j.jam_mulai} - {j.jam_selesai}</td>
                <td className="px-6 py-4">
                  <span className="px-3 py-1 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 text-xs font-bold border border-indigo-100 dark:border-indigo-900/40">
                    {j.kelas?.nama}
                  </span>
                </td>
                <td className="px-6 py-4 font-bold text-slate-900 dark:text-slate-100">{j.mata_pelajaran?.nama}</td>
                <td className="px-6 py-4 font-semibold text-slate-600 dark:text-slate-300">{j.guru?.nama}</td>
                {role === 'admin' && (
                  <td className="px-6 py-4">
                    <div className="flex justify-end gap-2 opacity-100 lg:opacity-0 lg:group-hover:opacity-100 transition-opacity">
                      <button onClick={() => onEdit(j)} className="px-3 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-indigo-600 dark:text-indigo-400 text-xs font-bold transition-colors">
                        ✏️ Edit
                      </button>
                      <button onClick={() => onDelete(j)} className="px-3 py-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30 text-rose-600 dark:text-rose-400 text-xs font-bold transition-colors">
                        🗑️ Hapus
                      </button>
                    </div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// TIMETABLE VIEW (Jadwal Mingguan)
// ═══════════════════════════════════════════════════════════════
const DAY_COLORS = {
  1: { grad: 'from-rose-500 to-pink-500', text: 'text-rose-600 dark:text-rose-400' },
  2: { grad: 'from-orange-500 to-amber-500', text: 'text-orange-600 dark:text-orange-400' },
  3: { grad: 'from-emerald-500 to-teal-500', text: 'text-emerald-600 dark:text-emerald-400' },
  4: { grad: 'from-sky-500 to-blue-500', text: 'text-sky-600 dark:text-sky-400' },
  5: { grad: 'from-purple-500 to-fuchsia-500', text: 'text-purple-600 dark:text-purple-400' },
  6: { grad: 'from-slate-500 to-slate-600', text: 'text-slate-600 dark:text-slate-400' },
};

function TimetableView({ jadwalPerHari, filterKelas, kelasList, role }) {
  const canInputAbsensi = role === 'admin' || role === 'guru' || role === 'wali_kelas';
  const selectedKelas = kelasList.find(k => k.id === Number(filterKelas));

  return (
    <div>
      {filterKelas && selectedKelas && (
        <div className="mb-4 p-4 bg-gradient-to-r from-rose-600/10 to-pink-600/10 border border-rose-500/20 dark:border-rose-800/40 rounded-2xl flex items-center gap-3">
          <span className="text-2xl">🏫</span>
          <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
            Jadwal Kelas: <strong className="text-rose-600 dark:text-rose-400">{selectedKelas.nama}</strong>
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {Object.entries(HARI).map(([hariKe, namaHari]) => {
          const dc = DAY_COLORS[hariKe] || DAY_COLORS[1];
          return (
            <div key={hariKe} className="card overflow-hidden border border-slate-200 dark:border-slate-800 rounded-2xl">
              <div className={`p-4 bg-gradient-to-r ${dc.grad} text-white flex items-center justify-between`}>
                <h3 className="font-extrabold">{namaHari}</h3>
                <span className="text-xs font-bold bg-white/20 px-2.5 py-1 rounded-full backdrop-blur-sm">
                  {jadwalPerHari[hariKe]?.length || 0} sesi
                </span>
              </div>
              <div className="p-4 space-y-3">
                {jadwalPerHari[hariKe]?.length === 0 ? (
                  <p className="text-sm text-slate-400 dark:text-slate-500 text-center py-4">Tidak ada jadwal</p>
                ) : jadwalPerHari[hariKe]?.map(j => {
                  const content = (
                    <>
                      <div className="flex items-start justify-between mb-2">
                        <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                          {j.jam_mulai} - {j.jam_selesai}
                        </span>
                        <span className="px-2 py-0.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 text-[10px] font-bold border border-indigo-100 dark:border-indigo-900/40">
                          {j.kelas?.nama}
                        </span>
                      </div>
                      <p className="font-extrabold text-slate-900 dark:text-white text-sm mb-1">
                        {j.mata_pelajaran?.nama}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        👨‍🏫 {j.guru?.nama}
                      </p>
                    </>
                  );
                  return canInputAbsensi ? (
                    <Link
                      key={j.id}
                      to={`/absensi?jadwal_id=${j.id}`}
                      className="block p-3 rounded-xl border border-slate-100 dark:border-slate-800 hover:border-rose-300 dark:hover:border-rose-800 hover:bg-rose-50/50 dark:hover:bg-rose-950/20 hover:-translate-y-0.5 transition-all"
                    >
                      {content}
                    </Link>
                  ) : (
                    <div
                      key={j.id}
                      className="block p-3 rounded-xl border border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900"
                    >
                      {content}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}