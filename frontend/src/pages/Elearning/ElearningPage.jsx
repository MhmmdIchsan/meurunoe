import { useState, useEffect } from 'react';
import { useAuth, extractRole } from '../../context/AuthContext';
import { elearningService } from '../../services/elearningService';
import { jadwalService } from '../../services/jadwalService';
import { kelasService } from '../../services/kelasService';
import { semesterService } from '../../services/semesterService';
import LoadingSpinner from '../../components/Common/LoadingSpinner';
import Alert from '../../components/Common/Alert';

const HARI_NAMA = { 1: 'Senin', 2: 'Selasa', 3: 'Rabu', 4: 'Kamis', 5: 'Jumat', 6: 'Sabtu' };

function flattenJadwalResponse(data) {
  if (Array.isArray(data)) return data;
  if (data?.jadwal_per_hari && typeof data.jadwal_per_hari === 'object') {
    return Object.values(data.jadwal_per_hari).flat();
  }
  if (Array.isArray(data?.data)) return data.data;
  return [];
}

function triggerBlobDownload(response, fallbackName) {
  const disposition = response.headers?.['content-disposition'] || '';
  const match = disposition.match(/filename="?([^"]+)"?/i);
  const filename = match?.[1] || fallbackName;
  const url = window.URL.createObjectURL(new Blob([response.data]));
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

export default function ElearningPage() {
  const { user } = useAuth();
  const role = extractRole(user);
  const isAdmin = role === 'admin';
  const isGuru = role === 'guru' || role === 'wali_kelas' || isAdmin;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [semesterAktif, setSemesterAktif] = useState(null);
  const [jadwalList, setJadwalList] = useState([]);
  const [selectedJadwal, setSelectedJadwal] = useState(null);
  const [pertemuan, setPertemuan] = useState([]);
  const [selectedPertemuan, setSelectedPertemuan] = useState(null);
  const [view, setView] = useState('list'); // list | detail
  const [showAddPertemuan, setShowAddPertemuan] = useState(false);

  useEffect(() => { fetchJadwal(); }, [role]);

  async function fetchJadwal() {
    setLoading(true);
    setError('');
    try {
      let sem = null;
      try {
        const semRes = await semesterService.getAktif();
        sem = semRes.data;
      } catch {
        const allSem = await semesterService.getAll().catch(() => ({ data: [] }));
        const list = Array.isArray(allSem.data) ? allSem.data : [];
        sem = list[0] || null;
      }
      setSemesterAktif(sem);

      if (!sem) {
        setJadwalList([]);
        setError('Belum ada semester aktif. Hubungi admin untuk mengaktifkan semester terlebih dahulu.');
        return;
      }

      if (isAdmin) {
        const res = await jadwalService.getAll({ semester_id: sem.id });
        setJadwalList(flattenJadwalResponse(res.data));
      } else {
        const res = await jadwalService.getJadwalSaya({ semester_id: sem.id });
        setJadwalList(flattenJadwalResponse(res.data));
      }
    } catch (e) {
      setError(e.response?.data?.message || 'Gagal memuat jadwal e-learning');
      setJadwalList([]);
    } finally {
      setLoading(false);
    }
  }

  async function selectJadwal(j) {
    setSelectedJadwal(j);
    setSelectedPertemuan(null);
    setShowAddPertemuan(false);
    setView('list');
    setLoading(true);
    setError('');
    try {
      const res = await elearningService.getPertemuan({ jadwal_id: j.id });
      setPertemuan(Array.isArray(res.data) ? res.data : []);
    } catch (e) {
      setError(e.response?.data?.message || 'Gagal memuat daftar pertemuan');
      setPertemuan([]);
    } finally {
      setLoading(false);
    }
  }

  async function openPertemuan(p) {
    setLoading(true);
    setError('');
    try {
      const res = await elearningService.getPertemuanById(p.id);
      setSelectedPertemuan(res.data);
      setView('detail');
    } catch (e) {
      setError(e.response?.data?.message || 'Gagal memuat detail pertemuan');
    } finally {
      setLoading(false);
    }
  }

  async function handleDeletePertemuan(e, p) {
    e.stopPropagation();
    try {
      await elearningService.deletePertemuan(p.id);
      await selectJadwal(selectedJadwal);
    } catch (err) {
      setError(err.response?.data?.message || 'Gagal menghapus pertemuan');
    }
  }

  if (loading && !selectedJadwal) return (
    <div className="flex items-center justify-center h-64"><LoadingSpinner size="lg" /></div>
  );

  // ── Pilih Jadwal ──
  if (!selectedJadwal) return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">📚 E-Learning</h1>
        <p className="text-slate-500 dark:text-slate-400 mt-1">
          {isGuru ? 'Pilih jadwal mengajar untuk mengelola pertemuan, materi, quiz, dan tugas' : 'Pilih mata pelajaran untuk mengakses materi, quiz, dan tugas'}
          {semesterAktif && <span className="ml-2 font-semibold text-indigo-600 dark:text-indigo-400">({semesterAktif.tahun_ajaran?.nama} — {semesterAktif.nama})</span>}
        </p>
      </div>

      {error && <Alert type="error" message={error} onClose={() => setError('')} />}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {jadwalList.length === 0 ? (
          <div className="col-span-full card p-12 text-center text-slate-500 dark:text-slate-400">
            {isGuru ? '📅 Belum ada jadwal mengajar pada semester ini. Hubungi admin untuk membuat jadwal.' : '📅 Belum ada jadwal untuk kelas Anda pada semester ini.'}
          </div>
        ) : jadwalList.map(j => (
          <button
            type="button"
            key={j.id}
            onClick={() => selectJadwal(j)}
            className="card p-5 text-left hover:shadow-lg transition-all border-2 border-transparent hover:border-indigo-400/50 dark:bg-slate-900"
          >
            <div className="text-lg font-bold text-indigo-600 dark:text-indigo-400 mb-2">
              {j.mata_pelajaran?.nama || 'Mata Pelajaran'}
            </div>
            <div className="text-sm text-slate-600 dark:text-slate-400 space-y-1">
              <div>🏫 {j.kelas?.nama || '-'}</div>
              <div>👨‍🏫 {j.guru?.nama || '-'}</div>
              <div>🕐 {HARI_NAMA[j.hari_ke] || `Hari ${j.hari_ke}`} • {j.jam_mulai}-{j.jam_selesai}</div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );

  // ── Detail Pertemuan ──
  if (view === 'detail' && selectedPertemuan) return (
    <DetailPertemuan
      pertemuan={selectedPertemuan}
      isGuru={isGuru}
      onBack={() => { setView('list'); selectJadwal(selectedJadwal); }}
      onRefresh={() => openPertemuan(selectedPertemuan)}
    />
  );

  // ── Daftar Pertemuan ──
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={() => { setSelectedJadwal(null); setPertemuan([]); setShowAddPertemuan(false); }}
            className="text-indigo-600 dark:text-indigo-400 hover:underline text-sm mb-2 block"
          >
            ← Kembali ke daftar jadwal
          </button>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            {selectedJadwal.mata_pelajaran?.nama} — {selectedJadwal.kelas?.nama}
          </h1>
        </div>
        {isGuru && (
          <button
            type="button"
            onClick={() => setShowAddPertemuan(true)}
            className="btn-primary"
          >
            ➕ Pertemuan Baru
          </button>
        )}
      </div>

      {error && <Alert type="error" message={error} onClose={() => setError('')} />}

      {loading ? (
        <div className="flex items-center justify-center h-48"><LoadingSpinner size="lg" /></div>
      ) : pertemuan.length === 0 ? (
        <div className="card p-12 text-center text-slate-500 dark:text-slate-400">
          📋 Belum ada pertemuan. {isGuru && 'Klik "Pertemuan Baru" untuk mulai (Pertemuan 1–18).'}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {pertemuan.map(p => (
            <div
              key={p.id}
              onClick={() => openPertemuan(p)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === 'Enter' && openPertemuan(p)}
              className="card p-5 text-left hover:shadow-lg transition-all cursor-pointer border-2 border-transparent hover:border-indigo-400/50 dark:bg-slate-900"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                  Pertemuan ke-{p.pertemuan_ke}
                </span>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-500 dark:text-slate-400">{p.tanggal?.split('T')[0]}</span>
                  {isGuru && (
                    <button
                      type="button"
                      onClick={(e) => handleDeletePertemuan(e, p)}
                      className="text-red-500 hover:text-red-700 text-xs px-1"
                      title="Hapus pertemuan"
                    >
                      🗑️
                    </button>
                  )}
                </div>
              </div>
              <div className="font-semibold text-slate-900 dark:text-white mb-1">{p.topik || 'Tanpa Topik'}</div>
              <div className="text-sm text-slate-500 dark:text-slate-400 line-clamp-2">{p.deskripsi || '-'}</div>
              <div className="flex gap-3 mt-3 text-xs">
                {p.materi?.length > 0 && <span className="text-blue-600 dark:text-blue-400">📄 {p.materi.length} materi</span>}
              </div>
            </div>
          ))}
        </div>
      )}

      {showAddPertemuan && (
        <AddPertemuanForm
          jadwalId={selectedJadwal.id}
          pertemuanCount={pertemuan.length}
          onClose={() => setShowAddPertemuan(false)}
          onDone={() => { setShowAddPertemuan(false); selectJadwal(selectedJadwal); }}
        />
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// FORM TAMBAH PERTEMUAN (1–18)
// ═══════════════════════════════════════════════════════════════
function AddPertemuanForm({ jadwalId, pertemuanCount, onClose, onDone }) {
  const [form, setForm] = useState({
    pertemuan_ke: Math.min(18, pertemuanCount + 1),
    tanggal: new Date().toISOString().split('T')[0],
    topik: '',
    deskripsi: '',
  });
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setErr('');
    try {
      await elearningService.createPertemuan({ ...form, jadwal_id: jadwalId });
      onDone();
    } catch (error) {
      setErr(error.response?.data?.message || 'Gagal menyimpan pertemuan');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 w-full max-w-lg shadow-xl">
        <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-4">Pertemuan Baru (1–18)</h3>
        {err && <div className="p-3 mb-3 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 text-sm rounded-xl">{err}</div>}
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-sm font-medium text-slate-700 dark:text-slate-300">Pertemuan ke- (1–18)</label>
              <input
                type="number"
                value={form.pertemuan_ke}
                onChange={e => setForm(p => ({ ...p, pertemuan_ke: Number(e.target.value) }))}
                className="input-field mt-1"
                min={1}
                max={18}
                required
              />
            </div>
            <div>
              <label className="text-sm font-medium text-slate-700 dark:text-slate-300">Tanggal</label>
              <input
                type="date"
                value={form.tanggal}
                onChange={e => setForm(p => ({ ...p, tanggal: e.target.value }))}
                className="input-field mt-1"
                required
              />
            </div>
          </div>
          <div>
            <label className="text-sm font-medium text-slate-700 dark:text-slate-300">Topik</label>
            <input
              value={form.topik}
              onChange={e => setForm(p => ({ ...p, topik: e.target.value }))}
              className="input-field mt-1"
              placeholder="Materi yang dibahas..."
              required
            />
          </div>
          <div>
            <label className="text-sm font-medium text-slate-700 dark:text-slate-300">Deskripsi</label>
            <textarea
              value={form.deskripsi}
              onChange={e => setForm(p => ({ ...p, deskripsi: e.target.value }))}
              className="input-field mt-1"
              rows={3}
            />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary">Batal</button>
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? 'Menyimpan...' : 'Simpan'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// DETAIL PERTEMUAN
// ═══════════════════════════════════════════════════════════════
function DetailPertemuan({ pertemuan, isGuru, onBack, onRefresh }) {
  const [tab, setTab] = useState(isGuru ? 'kehadiran' : 'materi');
  const [siswaList, setSiswaList] = useState([]);

  useEffect(() => {
    if (isGuru && pertemuan.jadwal?.kelas_id) {
      kelasService.getSiswaByKelas(pertemuan.jadwal.kelas_id)
        .then(res => setSiswaList(Array.isArray(res.data) ? res.data : (res.data?.siswa || [])))
        .catch(() => {});
    }
  }, [pertemuan, isGuru]);

  const tabs = isGuru
    ? ['kehadiran', 'materi', 'quiz', 'tugas']
    : ['materi', 'quiz', 'tugas'];

  const tabLabels = { kehadiran: '✅ Kehadiran', materi: '📄 Materi', quiz: '📝 Quiz', tugas: '📤 Tugas' };

  return (
    <div className="space-y-6">
      <button type="button" onClick={onBack} className="text-indigo-600 dark:text-indigo-400 hover:underline text-sm">
        ← Kembali ke daftar pertemuan
      </button>

      <div className="card p-6 bg-gradient-to-r from-indigo-600/10 to-purple-600/10 border border-indigo-200/60 dark:border-indigo-900/50">
        <h2 className="text-xl font-bold text-indigo-700 dark:text-indigo-300">
          Pertemuan ke-{pertemuan.pertemuan_ke}: {pertemuan.topik || 'Tanpa Topik'}
        </h2>
        <p className="text-slate-600 dark:text-slate-400 mt-1 text-sm">
          📅 {pertemuan.tanggal?.split('T')[0]} • 🏫 {pertemuan.jadwal?.kelas?.nama} • 📚 {pertemuan.jadwal?.mata_pelajaran?.nama}
        </p>
        {pertemuan.deskripsi && <p className="text-sm text-slate-600 dark:text-slate-300 mt-2">{pertemuan.deskripsi}</p>}
      </div>

      <div className="flex gap-2 border-b border-slate-200 dark:border-slate-800">
        {tabs.map(t => (
          <button
            type="button"
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2.5 font-semibold text-sm transition-colors ${
              tab === t
                ? 'text-indigo-600 dark:text-indigo-400 border-b-2 border-indigo-600'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white'
            }`}
          >
            {tabLabels[t]}
          </button>
        ))}
      </div>

      {tab === 'kehadiran' && isGuru && <TabKehadiran pertemuan={pertemuan} siswaList={siswaList} onRefresh={onRefresh} />}
      {tab === 'materi' && <TabMateri pertemuan={pertemuan} isGuru={isGuru} onRefresh={onRefresh} />}
      {tab === 'quiz' && <TabQuiz pertemuan={pertemuan} isGuru={isGuru} onRefresh={onRefresh} />}
      {tab === 'tugas' && <TabTugas pertemuan={pertemuan} isGuru={isGuru} onRefresh={onRefresh} />}
    </div>
  );
}

// ── Tab: Kehadiran ──
function TabKehadiran({ pertemuan, siswaList, onRefresh }) {
  const [kehadiranMap, setKehadiranMap] = useState({});
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });

  useEffect(() => {
    const map = {};
    (pertemuan.kehadiran || []).forEach(k => { map[k.siswa_id] = k.status; });
    siswaList.forEach(s => { if (!map[s.id]) map[s.id] = 'hadir'; });
    setKehadiranMap(map);
  }, [pertemuan, siswaList]);

  async function save() {
    setSaving(true);
    setMsg({ type: '', text: '' });
    try {
      const data = {
        pertemuan_id: pertemuan.id,
        kehadiran: Object.entries(kehadiranMap).map(([siswaId, status]) => ({
          siswa_id: Number(siswaId),
          status,
          keterangan: '',
        })),
      };
      await elearningService.inputKehadiran(data);
      setMsg({ type: 'success', text: 'Kehadiran berhasil disimpan' });
      onRefresh();
    } catch (e) {
      setMsg({ type: 'error', text: e.response?.data?.message || 'Gagal menyimpan kehadiran' });
    } finally {
      setSaving(false);
    }
  }

  if (siswaList.length === 0) return <div className="card p-8 text-center text-slate-500 dark:text-slate-400">Tidak ada siswa di kelas ini</div>;

  return (
    <div className="space-y-4">
      {msg.text && <Alert type={msg.type} message={msg.text} onClose={() => setMsg({ type: '', text: '' })} />}
      <div className="flex justify-end">
        <button type="button" onClick={save} className="btn-primary" disabled={saving}>
          {saving ? 'Menyimpan...' : '💾 Simpan Kehadiran'}
        </button>
      </div>
      <div className="card overflow-hidden">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800">
            <tr>
              <th className="px-4 py-3">No</th>
              <th className="px-4 py-3">Nama Siswa</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {siswaList.map((s, i) => (
              <tr key={s.id}>
                <td className="px-4 py-3">{i + 1}</td>
                <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">{s.nama}</td>
                <td className="px-4 py-3">
                  <select
                    value={kehadiranMap[s.id] || 'hadir'}
                    onChange={e => setKehadiranMap(p => ({ ...p, [s.id]: e.target.value }))}
                    className="input-field w-36 text-sm"
                  >
                    <option value="hadir">✅ Hadir</option>
                    <option value="izin">📝 Izin</option>
                    <option value="sakit">🏥 Sakit</option>
                    <option value="alfa">❌ Alfa</option>
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ── Tab: Materi (URL + Upload File FR-EL-07) ──
function TabMateri({ pertemuan, isGuru, onRefresh }) {
  const [showForm, setShowForm] = useState(false);
  const [err, setErr] = useState('');
  const materi = pertemuan.materi || [];

  async function handleDownload(m) {
    setErr('');
    try {
      const res = await elearningService.downloadMateri(m.id);
      triggerBlobDownload(res, `${m.judul}.pdf`);
    } catch (e) {
      setErr(e.response?.data?.message || 'Gagal mengunduh file materi');
    }
  }

  async function handleDelete(id) {
    setErr('');
    try {
      await elearningService.deleteMateri(id);
      onRefresh();
    } catch (e) {
      setErr(e.response?.data?.message || 'Gagal menghapus materi');
    }
  }

  return (
    <div className="space-y-4">
      {err && <Alert type="error" message={err} onClose={() => setErr('')} />}
      {isGuru && (
        <div className="flex justify-end">
          <button type="button" onClick={() => setShowForm(!showForm)} className="btn-primary">
            ➕ Tambah Materi
          </button>
        </div>
      )}
      {showForm && (
        <AddMateriForm
          pertemuanId={pertemuan.id}
          onCancel={() => setShowForm(false)}
          onDone={() => { setShowForm(false); onRefresh(); }}
        />
      )}
      {materi.length === 0 ? (
        <div className="card p-8 text-center text-slate-500 dark:text-slate-400">Belum ada materi</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {materi.map(m => (
            <div key={m.id} className="card p-4 dark:bg-slate-900 space-y-2">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="text-2xl">{m.tipe === 'video' ? '🎥' : m.tipe === 'link' ? '🔗' : '📄'}</span>
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900 dark:text-white truncate">{m.judul}</div>
                    <span className="text-xs text-slate-500 dark:text-slate-400 uppercase">{m.tipe}</span>
                  </div>
                </div>
                {isGuru && (
                  <button
                    type="button"
                    onClick={() => handleDelete(m.id)}
                    className="text-red-500 hover:text-red-700 text-xs font-medium"
                  >
                    Hapus
                  </button>
                )}
              </div>
              {m.deskripsi && <p className="text-sm text-slate-600 dark:text-slate-300">{m.deskripsi}</p>}
              <div className="flex flex-wrap gap-3 pt-1">
                {m.url && (
                  <a href={m.url} target="_blank" rel="noreferrer" className="text-indigo-600 dark:text-indigo-400 text-sm font-medium hover:underline">
                    🔗 Buka Link →
                  </a>
                )}
                {m.file_path && (
                  <button
                    type="button"
                    onClick={() => handleDownload(m)}
                    className="text-emerald-600 dark:text-emerald-400 text-sm font-medium hover:underline"
                  >
                    ⬇️ Unduh File Lampiran
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function AddMateriForm({ pertemuanId, onCancel, onDone }) {
  const [mode, setMode] = useState('upload'); // upload | url
  const [form, setForm] = useState({ judul: '', tipe: 'dokumen', url: '', deskripsi: '' });
  const [file, setFile] = useState(null);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setErr('');
    try {
      if (mode === 'upload') {
        if (!file) {
          setErr('Pilih file materi terlebih dahulu (maks 10 MB)');
          setSaving(false);
          return;
        }
        const fd = new FormData();
        fd.append('pertemuan_id', String(pertemuanId));
        fd.append('judul', form.judul);
        fd.append('tipe', form.tipe);
        fd.append('deskripsi', form.deskripsi);
        fd.append('file', file);
        await elearningService.uploadMateri(fd);
      } else {
        await elearningService.createMateri({ ...form, pertemuan_id: pertemuanId });
      }
      onDone();
    } catch (error) {
      setErr(error.response?.data?.message || 'Gagal menyimpan materi');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="card p-5 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
      <div className="flex gap-2 mb-4">
        <button
          type="button"
          onClick={() => setMode('upload')}
          className={`px-3 py-1.5 rounded-lg text-xs font-bold ${mode === 'upload' ? 'bg-indigo-600 text-white' : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'}`}
        >
          📎 Upload File (Maks 10 MB)
        </button>
        <button
          type="button"
          onClick={() => setMode('url')}
          className={`px-3 py-1.5 rounded-lg text-xs font-bold ${mode === 'url' ? 'bg-indigo-600 text-white' : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'}`}
        >
          🔗 Tautan URL
        </button>
      </div>
      {err && <div className="p-2.5 mb-3 bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300 text-xs rounded-lg">{err}</div>}
      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Tipe</label>
            <select value={form.tipe} onChange={e => setForm(p => ({ ...p, tipe: e.target.value }))} className="input-field mt-1">
              <option value="dokumen">Dokumen</option>
              <option value="video">Video</option>
              <option value="link">Link</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Judul Materi *</label>
            <input value={form.judul} onChange={e => setForm(p => ({ ...p, judul: e.target.value }))} className="input-field mt-1" required />
          </div>
        </div>
        {mode === 'upload' ? (
          <div>
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">File Materi (PDF/DOC/PPT/XLS/ZIP/Gambar, maks 10 MB) *</label>
            <input
              type="file"
              accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.zip,.jpg,.jpeg,.png"
              onChange={e => setFile(e.target.files?.[0] || null)}
              className="input-field mt-1 text-sm"
              required
            />
          </div>
        ) : (
          <div>
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">URL (YouTube, Google Drive, dll) *</label>
            <input type="url" value={form.url} onChange={e => setForm(p => ({ ...p, url: e.target.value }))} className="input-field mt-1" placeholder="https://..." required />
          </div>
        )}
        <div>
          <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Deskripsi</label>
          <textarea value={form.deskripsi} onChange={e => setForm(p => ({ ...p, deskripsi: e.target.value }))} className="input-field mt-1" rows={2} />
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onCancel} className="btn-secondary text-sm">Batal</button>
          <button type="submit" className="btn-primary text-sm" disabled={saving}>
            {saving ? 'Menyimpan...' : 'Simpan Materi'}
          </button>
        </div>
      </form>
    </div>
  );
}

// ── Tab: Quiz ──
function TabQuiz({ pertemuan, isGuru, onRefresh }) {
  const [quizList, setQuizList] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [selectedQuiz, setSelectedQuiz] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    elearningService.getQuiz({ pertemuan_id: pertemuan.id })
      .then(res => setQuizList(res.data || []))
      .catch(e => setErr(e.response?.data?.message || 'Gagal memuat daftar quiz'));
  }, [pertemuan]);

  async function handleDelete(e, id) {
    e.stopPropagation();
    setErr('');
    try {
      await elearningService.deleteQuiz(id);
      onRefresh();
    } catch (error) {
      setErr(error.response?.data?.message || 'Gagal menghapus quiz');
    }
  }

  if (selectedQuiz) return (
    <QuizDetail quizId={selectedQuiz.id} isGuru={isGuru} onBack={() => { setSelectedQuiz(null); onRefresh(); }} />
  );

  return (
    <div className="space-y-4">
      {err && <Alert type="error" message={err} onClose={() => setErr('')} />}
      {isGuru && (
        <div className="flex justify-end">
          <button type="button" onClick={() => setShowForm(!showForm)} className="btn-primary">➕ Buat Quiz</button>
        </div>
      )}
      {showForm && (
        <AddQuizForm
          pertemuanId={pertemuan.id}
          onCancel={() => setShowForm(false)}
          onDone={() => { setShowForm(false); onRefresh(); }}
        />
      )}
      {quizList.length === 0 ? (
        <div className="card p-8 text-center text-slate-500 dark:text-slate-400">Belum ada quiz</div>
      ) : (
        <div className="space-y-3">
          {quizList.map(q => (
            <div
              key={q.id}
              onClick={() => setSelectedQuiz(q)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === 'Enter' && setSelectedQuiz(q)}
              className="card p-4 w-full text-left hover:shadow-lg transition-shadow cursor-pointer dark:bg-slate-900"
            >
              <div className="flex justify-between items-center gap-3">
                <div>
                  <div className="font-semibold text-slate-900 dark:text-white">📝 {q.judul}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    {q.soal?.length || 0} soal • {q.durasi_menit} menit • Deadline: {q.deadline && !q.deadline.startsWith('0001') ? new Date(q.deadline).toLocaleString('id-ID') : '-'}
                  </div>
                </div>
                {isGuru && (
                  <button
                    type="button"
                    onClick={(e) => handleDelete(e, q.id)}
                    className="text-red-500 hover:text-red-700 text-xs font-semibold px-2 py-1"
                  >
                    🗑️ Hapus
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function AddQuizForm({ pertemuanId, onCancel, onDone }) {
  const [form, setForm] = useState({
    judul: '', deskripsi: '', deadline: '', durasi_menit: 30,
    soal: [{ nomor: 1, pertanyaan: '', pilihan_a: '', pilihan_b: '', pilihan_c: '', pilihan_d: '', jawaban_benar: 'a', bobot: 10 }],
  });
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  function addSoal() {
    setForm(p => ({ ...p, soal: [...p.soal, { nomor: p.soal.length + 1, pertanyaan: '', pilihan_a: '', pilihan_b: '', pilihan_c: '', pilihan_d: '', jawaban_benar: 'a', bobot: 10 }] }));
  }
  function updateSoal(idx, field, value) {
    setForm(p => {
      const s = [...p.soal];
      s[idx] = { ...s[idx], [field]: value };
      return { ...p, soal: s };
    });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setErr('');
    try {
      await elearningService.createQuiz({ ...form, pertemuan_id: pertemuanId });
      onDone();
    } catch (error) {
      setErr(error.response?.data?.message || 'Gagal menyimpan quiz');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 w-full max-w-3xl shadow-xl max-h-[90vh] overflow-y-auto">
        <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-4">Buat Quiz Baru</h3>
        {err && <div className="p-3 mb-3 bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300 text-sm rounded-xl">{err}</div>}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="text-sm font-medium text-slate-700 dark:text-slate-300">Judul Quiz *</label>
              <input value={form.judul} onChange={e => setForm(p => ({ ...p, judul: e.target.value }))} className="input-field mt-1" required />
            </div>
            <div>
              <label className="text-sm font-medium text-slate-700 dark:text-slate-300">Durasi (menit)</label>
              <input type="number" min={1} value={form.durasi_menit} onChange={e => setForm(p => ({ ...p, durasi_menit: Number(e.target.value) }))} className="input-field mt-1" />
            </div>
          </div>
          <div>
            <label className="text-sm font-medium text-slate-700 dark:text-slate-300">Deadline (WIB)</label>
            <input type="datetime-local" value={form.deadline} onChange={e => setForm(p => ({ ...p, deadline: e.target.value }))} className="input-field mt-1 w-64" />
          </div>

          <div className="border-t border-slate-200 dark:border-slate-800 pt-4">
            <h4 className="font-semibold text-slate-900 dark:text-white mb-3">Soal ({form.soal.length})</h4>
            {form.soal.map((s, idx) => (
              <div key={idx} className="p-3 mb-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl space-y-2">
                <div className="flex gap-2 items-center">
                  <span className="text-sm font-bold text-indigo-600 dark:text-indigo-400">#{s.nomor}</span>
                  <input value={s.pertanyaan} onChange={e => updateSoal(idx, 'pertanyaan', e.target.value)} className="input-field flex-1" placeholder="Pertanyaan..." required />
                  <input type="number" min={1} value={s.bobot} onChange={e => updateSoal(idx, 'bobot', Number(e.target.value))} className="input-field w-20 text-sm" title="Bobot" />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {['a', 'b', 'c', 'd'].map(opt => (
                    <div key={opt} className="flex items-center gap-2">
                      <span className="text-xs font-bold uppercase w-4 text-slate-600 dark:text-slate-300">{opt}.</span>
                      <input value={s[`pilihan_${opt}`]} onChange={e => updateSoal(idx, `pilihan_${opt}`, e.target.value)} className="input-field flex-1 text-sm" placeholder={`Pilihan ${opt.toUpperCase()}`} required={opt === 'a' || opt === 'b'} />
                    </div>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <label className="text-xs font-medium text-slate-600 dark:text-slate-300">Jawaban Benar:</label>
                  <select value={s.jawaban_benar} onChange={e => updateSoal(idx, 'jawaban_benar', e.target.value)} className="input-field w-20 text-sm">
                    {['a', 'b', 'c', 'd'].map(o => <option key={o} value={o}>{o.toUpperCase()}</option>)}
                  </select>
                </div>
              </div>
            ))}
            <button type="button" onClick={addSoal} className="btn-secondary text-sm">➕ Tambah Soal</button>
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button type="button" onClick={onCancel} className="btn-secondary">Batal</button>
            <button type="submit" className="btn-primary" disabled={saving}>{saving ? 'Menyimpan...' : 'Simpan Quiz'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

function QuizDetail({ quizId, isGuru, onBack }) {
  const [quiz, setQuiz] = useState(null);
  const [jawaban, setJawaban] = useState({});
  const [submitted, setSubmitted] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [jawabanSiswa, setJawabanSiswa] = useState([]);
  const [err, setErr] = useState('');

  useEffect(() => {
    elearningService.getQuizById(quizId)
      .then(res => setQuiz(res.data))
      .catch(e => setErr(e.response?.data?.message || 'Gagal memuat quiz'));
    elearningService.getQuizJawaban(quizId)
      .then(res => setJawabanSiswa(res.data || []))
      .catch(() => {});
  }, [quizId, isGuru]);

  if (err && !quiz) return (
    <div className="space-y-4">
      <button type="button" onClick={onBack} className="text-indigo-600 dark:text-indigo-400 hover:underline text-sm">← Kembali</button>
      <Alert type="error" message={err} />
    </div>
  );

  if (!quiz) return <div className="p-8"><LoadingSpinner /></div>;

  async function submitQuiz(e) {
    e.preventDefault();
    setSubmitting(true);
    setErr('');
    try {
      const res = await elearningService.submitQuiz({ quiz_id: quiz.id, jawaban });
      setSubmitted(res.data || res);
    } catch (error) {
      setErr(error.response?.data?.message || 'Gagal mengirim jawaban quiz');
    } finally {
      setSubmitting(false);
    }
  }

  const existingMySubmission = !isGuru && jawabanSiswa.length > 0 ? jawabanSiswa[0] : null;

  return (
    <div className="space-y-4">
      <button type="button" onClick={onBack} className="text-indigo-600 dark:text-indigo-400 hover:underline text-sm">← Kembali</button>
      {err && <Alert type="error" message={err} onClose={() => setErr('')} />}

      <div className="card p-6 dark:bg-slate-900">
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">📝 {quiz.judul}</h2>
        <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">
          {quiz.soal?.length || 0} soal • {quiz.durasi_menit} menit
          {quiz.deadline && !quiz.deadline.startsWith('0001') && <> • Deadline: {new Date(quiz.deadline).toLocaleString('id-ID')}</>}
        </p>
        {existingMySubmission && !submitted && (
          <div className="mt-3 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-sm">
            Anda sudah pernah mengerjakan quiz ini dengan nilai <strong>{existingMySubmission.nilai}</strong>. Anda dapat mengirim ulang sebelum deadline.
          </div>
        )}
      </div>

      {isGuru ? (
        <div>
          <h4 className="font-semibold text-slate-900 dark:text-white mb-3">📊 Rekap Jawaban Siswa</h4>
          {jawabanSiswa.length === 0 ? (
            <div className="card p-8 text-center text-slate-500 dark:text-slate-400">Belum ada yang mengerjakan</div>
          ) : (
            <div className="card overflow-hidden">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="px-4 py-3">Siswa</th>
                    <th className="px-4 py-3">Nilai</th>
                    <th className="px-4 py-3">Dikumpulkan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {jawabanSiswa.map(j => (
                    <tr key={j.id}>
                      <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">{j.siswa?.nama || '-'}</td>
                      <td className="px-4 py-3"><span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">{j.nilai}</span></td>
                      <td className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400">{j.selesai_pada ? new Date(j.selesai_pada).toLocaleString('id-ID') : '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : submitted ? (
        <div className="card p-12 text-center dark:bg-slate-900">
          <div className="text-5xl mb-4">🎉</div>
          <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mb-2">Jawaban Terkirim!</div>
          <p className="text-lg text-slate-900 dark:text-white">Nilai: <strong>{submitted.nilai}</strong></p>
          <p className="text-slate-500 dark:text-slate-400">Benar {submitted.benar} dari {submitted.total_soal} soal</p>
        </div>
      ) : (
        <form onSubmit={submitQuiz} className="space-y-4">
          {(quiz.soal || []).map((s) => (
            <div key={s.id} className="card p-5 dark:bg-slate-900">
              <p className="font-semibold text-slate-900 dark:text-white mb-3">{s.nomor}. {s.pertanyaan}</p>
              <div className="space-y-2">
                {['a', 'b', 'c', 'd'].filter(opt => s[`pilihan_${opt}`]).map(opt => (
                  <label key={opt} className="flex items-center gap-3 p-2.5 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                    <input
                      type="radio"
                      name={`q${s.nomor}`}
                      value={opt}
                      checked={jawaban[String(s.nomor)] === opt}
                      onChange={() => setJawaban(p => ({ ...p, [String(s.nomor)]: opt }))}
                      className="w-4 h-4"
                    />
                    <span className="text-sm text-slate-700 dark:text-slate-200">{opt.toUpperCase()}. {s[`pilihan_${opt}`]}</span>
                  </label>
                ))}
              </div>
            </div>
          ))}
          <button
            type="submit"
            className="btn-primary w-full"
            disabled={submitting || Object.keys(jawaban).length < (quiz.soal?.length || 0)}
          >
            {submitting ? 'Mengirim...' : 'Kirim Jawaban'}
          </button>
        </form>
      )}
    </div>
  );
}

// ── Tab: Tugas ──
function TabTugas({ pertemuan, isGuru, onRefresh }) {
  const [tugasList, setTugasList] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });

  useEffect(() => {
    elearningService.getTugas(pertemuan.id)
      .then(res => setTugasList(res.data || []))
      .catch(e => setMsg({ type: 'error', text: e.response?.data?.message || 'Gagal memuat tugas' }));
  }, [pertemuan]);

  async function handleDownloadPengumpulan(p) {
    setMsg({ type: '', text: '' });
    try {
      const res = await elearningService.downloadPengumpulan(p.id);
      triggerBlobDownload(res, `pengumpulan_${p.id}`);
    } catch (e) {
      setMsg({ type: 'error', text: e.response?.data?.message || 'Gagal mengunduh file tugas' });
    }
  }

  async function handleGrade(pId, rawVal) {
    if (rawVal === '' || rawVal === null || rawVal === undefined) return;
    const val = Number(rawVal);
    if (Number.isNaN(val) || val < 0 || val > 100) {
      setMsg({ type: 'error', text: 'Nilai tugas harus antara 0 hingga 100' });
      return;
    }
    try {
      await elearningService.nilaiPengumpulan(pId, val);
      setMsg({ type: 'success', text: 'Nilai tugas berhasil disimpan' });
    } catch (e) {
      setMsg({ type: 'error', text: e.response?.data?.message || 'Gagal menyimpan nilai tugas' });
    }
  }

  async function handleDeleteTugas(id) {
    try {
      await elearningService.deleteTugas(id);
      onRefresh();
    } catch (e) {
      setMsg({ type: 'error', text: e.response?.data?.message || 'Gagal menghapus tugas' });
    }
  }

  return (
    <div className="space-y-4">
      {msg.text && <Alert type={msg.type} message={msg.text} onClose={() => setMsg({ type: '', text: '' })} />}
      {isGuru && (
        <div className="flex justify-end">
          <button type="button" onClick={() => setShowForm(!showForm)} className="btn-primary">➕ Buat Tugas</button>
        </div>
      )}
      {showForm && (
        <AddTugasForm
          pertemuanId={pertemuan.id}
          onCancel={() => setShowForm(false)}
          onDone={() => { setShowForm(false); onRefresh(); }}
        />
      )}
      {tugasList.length === 0 ? (
        <div className="card p-8 text-center text-slate-500 dark:text-slate-400">Belum ada tugas</div>
      ) : (
        <div className="space-y-4">
          {tugasList.map(t => {
            const mySubmission = !isGuru && (t.pengumpulan || [])[0];
            return (
              <div key={t.id} className="card p-5 dark:bg-slate-900 space-y-3">
                <div className="flex justify-between items-start gap-3">
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white">📤 {t.judul}</div>
                    {t.deskripsi && <div className="text-sm text-slate-600 dark:text-slate-300 mt-1">{t.deskripsi}</div>}
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      Deadline: {t.deadline && !t.deadline.startsWith('0001') ? new Date(t.deadline).toLocaleString('id-ID') : '-'}
                    </div>
                  </div>
                  {isGuru && (
                    <button type="button" onClick={() => handleDeleteTugas(t.id)} className="text-red-500 hover:text-red-700 text-xs font-semibold">
                      🗑️ Hapus
                    </button>
                  )}
                </div>

                {isGuru && (t.pengumpulan || []).length > 0 && (
                  <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                    <div className="text-sm font-semibold text-slate-800 dark:text-slate-200">📥 Pengumpulan ({t.pengumpulan.length}):</div>
                    {t.pengumpulan.map(p => (
                      <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-1.5 text-sm border-b border-slate-100 dark:border-slate-800 last:border-0">
                        <div>
                          <span className="font-medium text-slate-900 dark:text-white">{p.siswa?.nama || '-'}</span>
                          <span className="text-xs text-slate-500 dark:text-slate-400 ml-2">
                            ({p.dikumpulkan_pada ? new Date(p.dikumpulkan_pada).toLocaleString('id-ID') : '-'})
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => handleDownloadPengumpulan(p)}
                            className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                          >
                            ⬇️ Unduh File
                          </button>
                          <input
                            type="number"
                            min={0}
                            max={100}
                            step="0.5"
                            defaultValue={p.nilai ?? ''}
                            onBlur={e => handleGrade(p.id, e.target.value)}
                            className="input-field w-20 text-sm py-1"
                            placeholder="0–100"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {!isGuru && (
                  <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
                    {mySubmission && (
                      <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-xs text-emerald-700 dark:text-emerald-300">
                        <span>
                          ✅ Sudah dikumpulkan ({mySubmission.dikumpulkan_pada ? new Date(mySubmission.dikumpulkan_pada).toLocaleString('id-ID') : '-'})
                          {mySubmission.nilai != null && <> • Nilai: <strong>{mySubmission.nilai}</strong></>}
                        </span>
                        <button type="button" onClick={() => handleDownloadPengumpulan(mySubmission)} className="underline font-semibold">
                          ⬇️ File Saya
                        </button>
                      </div>
                    )}
                    <UploadTugas tugasId={t.id} onUploaded={onRefresh} />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function AddTugasForm({ pertemuanId, onCancel, onDone }) {
  const [form, setForm] = useState({ judul: '', deskripsi: '', deadline: '' });
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setErr('');
    try {
      await elearningService.createTugas({ ...form, pertemuan_id: pertemuanId });
      onDone();
    } catch (error) {
      setErr(error.response?.data?.message || 'Gagal membuat tugas');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="card p-4 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
      {err && <div className="p-2.5 mb-3 bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300 text-xs rounded-lg">{err}</div>}
      <form onSubmit={handleSubmit} className="space-y-3">
        <input value={form.judul} onChange={e => setForm(p => ({ ...p, judul: e.target.value }))} className="input-field" placeholder="Judul tugas..." required />
        <textarea value={form.deskripsi} onChange={e => setForm(p => ({ ...p, deskripsi: e.target.value }))} className="input-field" rows={2} placeholder="Deskripsi & instruksi tugas..." />
        <div className="flex flex-wrap items-center gap-3">
          <input type="datetime-local" value={form.deadline} onChange={e => setForm(p => ({ ...p, deadline: e.target.value }))} className="input-field w-64" />
          <button type="submit" className="btn-primary text-sm" disabled={saving}>{saving ? 'Menyimpan...' : 'Simpan Tugas'}</button>
          <button type="button" onClick={onCancel} className="btn-secondary text-sm">Batal</button>
        </div>
      </form>
    </div>
  );
}

function UploadTugas({ tugasId, onUploaded }) {
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [err, setErr] = useState('');

  async function handleUpload(e) {
    e.preventDefault();
    if (!file) return;
    setUploading(true);
    setErr('');
    try {
      const fd = new FormData();
      fd.append('tugas_id', String(tugasId));
      fd.append('file', file);
      await elearningService.uploadTugas(fd);
      setFile(null);
      onUploaded?.();
    } catch (error) {
      setErr(error.response?.data?.message || 'Gagal mengunggah file tugas');
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-2">
      {err && <div className="text-xs text-red-600 dark:text-red-400">{err}</div>}
      <form onSubmit={handleUpload} className="flex flex-wrap items-center gap-2">
        <input
          type="file"
          accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.zip,.jpg,.jpeg,.png"
          onChange={e => setFile(e.target.files?.[0] || null)}
          className="text-sm text-slate-600 dark:text-slate-300"
        />
        <button type="submit" className="btn-primary text-xs px-3 py-1.5" disabled={!file || uploading}>
          {uploading ? 'Mengunggah...' : '📤 Kumpulkan (Maks 10 MB)'}
        </button>
      </form>
    </div>
  );
}
