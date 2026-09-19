import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { nilaiService } from '../../services/nilaiService';
import { kelasService } from '../../services/kelasService';
import { mataPelajaranService } from '../../services/mataPelajaranService';
import { semesterService } from '../../services/semesterService';
import { useAuth, extractRole } from '../../context/AuthContext';
import { notifyNilaiUpdated } from '../../utils/notifications';
import LoadingSpinner from '../../components/Common/LoadingSpinner';
import Modal from '../../components/Common/Modal';
import Alert from '../../components/Common/Alert';
import EmptyState from '../../components/Common/EmptyState';
import PageHeader from '../../components/Common/PageHeader';

export default function NilaiInput() {
  const { user } = useAuth();
  const role = extractRole(user);
  const [searchParams] = useSearchParams();

  const [step, setStep] = useState(1); // 1: Pilih Kelas & Mapel, 2: Input Nilai
  const [kelasList, setKelasList]       = useState([]);
  const [mapelList, setMapelList]       = useState([]);
  const [semesterList, setSemesterList] = useState([]);
  const [semesterAktif, setSemesterAktif] = useState(null);

  const [selectedKelas, setSelectedKelas]   = useState(null);
  const [selectedMapel, setSelectedMapel]   = useState(null);
  const [selectedSemester, setSelectedSemester] = useState('');
  const [siswaList, setSiswaList]           = useState([]);
  const [nilaiData, setNilaiData]           = useState({});

  const [loading, setLoading]     = useState(true);
  const [saving, setSaving]       = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [editingSiswa, setEditingSiswa] = useState(null);
  const [form, setForm]           = useState({ nilai_harian: '', nilai_uts: '', nilai_uas: '' });
  const [success, setSuccess]     = useState('');
  const [errMsg, setErrMsg]       = useState('');

  useEffect(() => { init(); }, []);

  async function init() {
    setLoading(true);
    try {
      const [semRes, semAktifRes, kelasRes, mapelRes] = await Promise.all([
        semesterService.getAll(),
        semesterService.getAktif().catch(() => ({ data: null })),
        kelasService.getAll(),
        mataPelajaranService.getAll(),
      ]);

      const rawSem = semRes.data;
      setSemesterList(Array.isArray(rawSem) ? rawSem : (rawSem?.data || []));

      const aktif = semAktifRes.data;
      setSemesterAktif(aktif);
      if (aktif) setSelectedSemester(String(aktif.id));

      const rawKelas = kelasRes.data;
      setKelasList(Array.isArray(rawKelas) ? rawKelas : (rawKelas?.data || []));

      const rawMapel = mapelRes.data;
      setMapelList(Array.isArray(rawMapel) ? rawMapel : (rawMapel?.data || []));
    } catch (e) {
      console.error('Error:', e);
      setErrMsg('Gagal memuat data');
    } finally {
      setLoading(false);
    }
  }

  async function handleSelectKelasMapel() {
    if (!selectedKelas || !selectedMapel || !selectedSemester) {
      setErrMsg('Pilih kelas, mata pelajaran, dan semester');
      return;
    }

    setLoading(true);
    setErrMsg('');
    try {
      // Fetch siswa di kelas
      const siswaRes = await kelasService.getSiswaByKelas(selectedKelas);
      const rawSiswa = siswaRes.data;
      const siswa = Array.isArray(rawSiswa) ? rawSiswa : (rawSiswa?.siswa || []);
      setSiswaList(siswa);

      // Fetch nilai yang sudah ada
      const nilaiRes = await nilaiService.getAll({
        mata_pelajaran_id: selectedMapel,
        semester_id: selectedSemester,
      });
      const existingNilai = Array.isArray(nilaiRes.data) ? nilaiRes.data : (nilaiRes.data?.data || []);

      // Map nilai existing ke siswa
      const nilaiMap = {};
      siswa.forEach(s => {
        const existing = existingNilai.find(n => n.siswa_id === s.id);
        if (existing) {
          nilaiMap[s.id] = {
            id: existing.id,
            nilai_harian: existing.nilai_harian || 0,
            nilai_uts: existing.nilai_uts || 0,
            nilai_uas: existing.nilai_uas || 0,
            nilai_akhir: existing.nilai_akhir || 0,
            predikat: existing.predikat || '-',
          };
        } else {
          nilaiMap[s.id] = null;
        }
      });
      setNilaiData(nilaiMap);
      setStep(2);
    } catch (e) {
      console.error('Error:', e);
      setErrMsg('Gagal memuat data siswa');
    } finally {
      setLoading(false);
    }
  }

  function openInputModal(siswa) {
    setEditingSiswa(siswa);
    const existing = nilaiData[siswa.id];
    if (existing) {
      setForm({
        nilai_harian: existing.nilai_harian || '',
        nilai_uts: existing.nilai_uts || '',
        nilai_uas: existing.nilai_uas || '',
      });
    } else {
      setForm({ nilai_harian: '', nilai_uts: '', nilai_uas: '' });
    }
    setErrMsg('');
    setShowModal(true);
  }

  async function handleSubmitNilai(e) {
    e.preventDefault();
    setErrMsg('');
    setSaving(true);

    try {
      const payload = {
        siswa_id: editingSiswa.id,
        mata_pelajaran_id: Number(selectedMapel),
        semester_id: Number(selectedSemester),
        nilai_harian: Number(form.nilai_harian) || 0,
        nilai_uts: Number(form.nilai_uts) || 0,
        nilai_uas: Number(form.nilai_uas) || 0,
      };

      const existing = nilaiData[editingSiswa.id];
      let result;

      if (existing?.id) {
        // Update
        result = await nilaiService.update(existing.id, payload);
      } else {
        // Create
        result = await nilaiService.create(payload);
      }

      // Update local state
      const newNilai = result.data;
      setNilaiData(prev => ({
        ...prev,
        [editingSiswa.id]: {
          id: newNilai.id,
          nilai_harian: newNilai.nilai_harian,
          nilai_uts: newNilai.nilai_uts,
          nilai_uas: newNilai.nilai_uas,
          nilai_akhir: newNilai.nilai_akhir,
          predikat: newNilai.predikat,
        },
      }));

      const kelasObj = kelasList.find(k => k.id === Number(selectedKelas));
      const mapelObj = mapelList.find(m => m.id === Number(selectedMapel));
      notifyNilaiUpdated(mapelObj?.nama || 'Mata Pelajaran', kelasObj?.nama || 'Kelas');

      setSuccess(`Nilai ${editingSiswa.nama} berhasil disimpan`);
      setShowModal(false);

      setTimeout(() => setSuccess(''), 3000);
    } catch (e) {
      const data = e.response?.data;
      const msg = data?.message || e.message || 'Gagal menyimpan nilai';
      setErrMsg(msg);
    } finally {
      setSaving(false);
    }
  }

  const ch = (e) => setForm(p => ({ ...p, [e.target.name]: e.target.value }));

  const kelasObj = kelasList.find(k => k.id === Number(selectedKelas));
  const mapelObj = mapelList.find(m => m.id === Number(selectedMapel));
  const semesterObj = semesterList.find(s => s.id === Number(selectedSemester));

  if (loading && step === 1) return (
    <div className="flex items-center justify-center h-96"><LoadingSpinner size="lg" /></div>
  );

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <PageHeader
        icon="📝"
        iconBg="from-blue-600 to-indigo-600 shadow-blue-600/20"
        title="Input & Kelola Nilai"
        subtitle={
          semesterAktif
            ? `Semester ${semesterAktif.nama} • ${semesterAktif.tahun_ajaran?.nama}`
            : 'Semester belum diset'
        }
      />

      {/* Step Indicator */}
      <div className="flex items-center gap-2 sm:gap-3">
        {[
          { no: 1, label: 'Pilih Kelas & Mapel' },
          { no: 2, label: 'Input Nilai Siswa' },
        ].map((s, i) => (
          <div key={s.no} className="flex-1 flex items-center gap-2 sm:gap-3">
            <div className={`flex items-center gap-2.5 px-4 py-3 rounded-2xl border transition-all duration-300 flex-1 ${
              step >= s.no
                ? 'bg-gradient-to-r from-blue-600 to-indigo-600 border-transparent text-white shadow-lg shadow-blue-600/20'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-400'
            }`}>
              <span className={`w-7 h-7 shrink-0 rounded-full flex items-center justify-center text-xs font-black ${
                step > s.no
                  ? 'bg-white/20'
                  : step === s.no
                    ? 'bg-white text-blue-600'
                    : 'bg-slate-100 dark:bg-slate-800 dark:bg-slate-950/60'
              }`}>
                {step > s.no ? '✓' : s.no}
              </span>
              <span className="text-sm font-bold truncate">{s.label}</span>
            </div>
            {i < 1 && <div className={`shrink-0 w-4 sm:w-8 h-1 rounded-full ${step > s.no ? 'bg-blue-500' : 'bg-slate-200 dark:bg-slate-800'}`} />}
          </div>
        ))}
      </div>

      {success && <Alert type="success" message={success} onClose={() => setSuccess('')} />}
      {errMsg && <Alert type="error" message={errMsg} onClose={() => setErrMsg('')} />}

      {/* Step 1: Pilih Kelas & Mapel */}
      {step === 1 && (
        <div className="card p-6 sm:p-8 border border-slate-200 dark:border-slate-800 shadow-xl bg-white dark:bg-slate-900 rounded-3xl">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center text-xl">📝</div>
            <div>
              <h3 className="font-extrabold text-slate-900 dark:text-white">Pilih Kelas & Mata Pelajaran</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Tentukan rombongan belajar dan mapel untuk input nilai</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">Kelas *</label>
              <select
                value={selectedKelas || ''}
                onChange={(e) => setSelectedKelas(e.target.value)}
                className="input-field"
              >
                <option value="">-- Pilih Kelas --</option>
                {kelasList.map(k => (
                  <option key={k.id} value={k.id}>{k.nama}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">Mata Pelajaran *</label>
              <select
                value={selectedMapel || ''}
                onChange={(e) => setSelectedMapel(e.target.value)}
                className="input-field"
              >
                <option value="">-- Pilih Mata Pelajaran --</option>
                {mapelList.map(m => (
                  <option key={m.id} value={m.id}>{m.nama}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">Semester *</label>
              <select
                value={selectedSemester}
                onChange={(e) => setSelectedSemester(e.target.value)}
                className="input-field"
              >
                <option value="">-- Pilih Semester --</option>
                {semesterList.map(s => (
                  <option key={s.id} value={s.id}>
                    {s.nama} - {s.tahun_ajaran?.nama}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex justify-end mt-6">
            <button
              onClick={handleSelectKelasMapel}
              disabled={!selectedKelas || !selectedMapel || !selectedSemester}
              className="px-6 py-3 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-500 hover:from-blue-500 hover:to-indigo-400 text-white font-bold text-sm shadow-md shadow-blue-600/20 hover:scale-[1.02] active:scale-[0.98] transition-all duration-200 disabled:opacity-50 disabled:pointer-events-none"
            >
              Lanjutkan →
            </button>
          </div>
        </div>
      )}

      {/* Step 2: Input Nilai per Siswa */}
      {step === 2 && (
        <div>
          {/* Info Header */}
          <div className="card p-6 mb-4 bg-gradient-to-r from-blue-600/10 to-indigo-600/10 border-blue-500/20 dark:border-blue-800/40">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white flex items-center justify-center text-2xl shadow-lg shadow-blue-600/20">
                  📝
                </div>
                <div>
                  <h3 className="text-xl font-extrabold text-blue-700 dark:text-blue-400 mb-1">
                    {mapelObj?.nama || 'Mata Pelajaran'}
                  </h3>
                  <p className="text-sm text-slate-500 dark:text-slate-400 font-medium">
                    Kelas {kelasObj?.nama || '-'} • Semester {semesterObj?.nama || '-'}
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  setStep(1);
                  setSelectedKelas(null);
                  setSelectedMapel(null);
                }}
                className="btn-secondary rounded-xl"
              >
                ← Ganti Kelas/Mapel
              </button>
            </div>
          </div>

          {/* Tabel Nilai */}
          <div className="card overflow-hidden border border-slate-200 dark:border-slate-800 shadow-xl bg-white dark:bg-slate-900 rounded-3xl">
            {loading ? (
              <div className="flex justify-center py-12"><LoadingSpinner /></div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-950/40 border-b border-slate-100 dark:border-slate-800/60">
                      <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">No</th>
                      <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">NISN</th>
                      <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Nama Siswa</th>
                      <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Harian</th>
                      <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">UTS</th>
                      <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">UAS</th>
                      <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Akhir</th>
                      <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Predikat</th>
                      <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                    {siswaList.length === 0 ? (
                      <EmptyState colSpan={9} icon="🎓" title="Belum ada siswa di kelas ini" message="Pastikan kelas memiliki data siswa" />
                    ) : siswaList.map((s, i) => {
                      const nilai = nilaiData[s.id];
                      return (
                        <tr key={s.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-950/20 transition-colors group">
                          <td className="px-6 py-4 text-slate-500 dark:text-slate-400 font-bold">{i + 1}</td>
                          <td className="px-6 py-4 font-mono text-sm text-slate-700 dark:text-slate-300">{s.nisn}</td>
                          <td className="px-6 py-4 font-bold text-slate-900 dark:text-slate-100">{s.nama}</td>
                          <td className="px-6 py-4 text-center text-slate-700 dark:text-slate-300">
                            {nilai ? nilai.nilai_harian : <span className="text-slate-400 dark:text-slate-500">-</span>}
                          </td>
                          <td className="px-6 py-4 text-center text-slate-700 dark:text-slate-300">
                            {nilai ? nilai.nilai_uts : <span className="text-slate-400 dark:text-slate-500">-</span>}
                          </td>
                          <td className="px-6 py-4 text-center text-slate-700 dark:text-slate-300">
                            {nilai ? nilai.nilai_uas : <span className="text-slate-400 dark:text-slate-500">-</span>}
                          </td>
                          <td className="px-6 py-4 text-center font-semibold text-slate-900 dark:text-slate-100">
                            {nilai ? nilai.nilai_akhir.toFixed(2) : <span className="text-slate-400 dark:text-slate-500">-</span>}
                          </td>
                          <td className="px-6 py-4 text-center">
                            {nilai ? (
                              <span className={`px-3 py-1 rounded-xl text-xs font-bold border ${getPredikatColor(nilai.predikat)}`}>
                                {nilai.predikat}
                              </span>
                            ) : (
                              <span className="text-slate-400 dark:text-slate-500">-</span>
                            )}
                          </td>
                          <td className="px-6 py-4 text-right">
                            <button
                              onClick={() => openInputModal(s)}
                              className="px-3 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-indigo-600 dark:text-indigo-400 text-xs font-bold transition-colors"
                            >
                              {nilai ? '✏️ Edit' : '➕ Input'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal Input Nilai */}
      <Modal isOpen={showModal} onClose={() => setShowModal(false)}
        title={`Input Nilai - ${editingSiswa?.nama}`} size="md">
        <form onSubmit={handleSubmitNilai} className="space-y-5">
          {errMsg && <Alert type="error" message={errMsg} />}

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">
              Nilai Harian (0-100) *
            </label>
            <input
              type="number"
              name="nilai_harian"
              value={form.nilai_harian}
              onChange={ch}
              min="0"
              max="100"
              step="0.01"
              className="input-field"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">
              Nilai UTS (0-100) *
            </label>
            <input
              type="number"
              name="nilai_uts"
              value={form.nilai_uts}
              onChange={ch}
              min="0"
              max="100"
              step="0.01"
              className="input-field"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">
              Nilai UAS (0-100) *
            </label>
            <input
              type="number"
              name="nilai_uas"
              value={form.nilai_uas}
              onChange={ch}
              min="0"
              max="100"
              step="0.01"
              className="input-field"
              required
            />
          </div>

          <div className="p-4 bg-blue-500/10 border border-blue-500/20 dark:border-blue-800/40 rounded-2xl text-sm text-blue-900 dark:text-blue-300">
            <strong>Formula Nilai Akhir:</strong> Harian (40%) + UTS (30%) + UAS (30%)
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
            <button type="button" onClick={() => setShowModal(false)} className="btn-secondary rounded-xl">
              Batal
            </button>
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? 'Menyimpan...' : 'Simpan Nilai'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function getPredikatColor(predikat) {
  switch (predikat) {
    case 'A': return 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border-emerald-100 dark:border-emerald-900/40';
    case 'B': return 'bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border-blue-100 dark:border-blue-900/40';
    case 'C': return 'bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border-amber-100 dark:border-amber-900/40';
    case 'D': return 'bg-orange-50 dark:bg-orange-950/40 text-orange-600 dark:text-orange-400 border-orange-100 dark:border-orange-900/40';
    case 'E': return 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border-rose-100 dark:border-rose-900/40';
    default: return 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700';
  }
}