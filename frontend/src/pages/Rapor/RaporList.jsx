import { useState, useEffect } from 'react';
import { useAuth, extractRole } from '../../context/AuthContext';
import { kelasService } from '../../services/kelasService';
import { semesterService } from '../../services/semesterService';
import { nilaiService } from '../../services/nilaiService';
import { absensiService } from '../../services/absensiService';
import { exportRaporToPDF } from '../../utils/pdfExport';
import { notifyRaporReady } from '../../utils/notifications';
import LoadingSpinner from '../../components/Common/LoadingSpinner';
import Alert from '../../components/Common/Alert';
import EmptyState from '../../components/Common/EmptyState';
import PageHeader from '../../components/Common/PageHeader';

export default function RaporList() {
  const { user } = useAuth();
  const role = extractRole(user);

  const [step, setStep] = useState(1); // 1: Pilih, 2: Preview & Generate
  const [kelasList, setKelasList]       = useState([]);
  const [semesterList, setSemesterList] = useState([]);
  const [siswaList, setSiswaList]       = useState([]);

  const [selectedKelas, setSelectedKelas]   = useState('');
  const [selectedSemester, setSelectedSemester] = useState('');
  const [selectedSiswa, setSelectedSiswa]   = useState(null);
  
  const [raporData, setRaporData] = useState(null);
  const [loading, setLoading]     = useState(true);
  const [generating, setGenerating] = useState(false);
  const [success, setSuccess]     = useState('');
  const [errMsg, setErrMsg]       = useState('');

  useEffect(() => { init(); }, []);

  async function init() {
    setLoading(true);
    try {
      const [semRes, semAktifRes, kelasRes] = await Promise.all([
        semesterService.getAll(),
        semesterService.getAktif().catch(() => ({ data: null })),
        kelasService.getAll(),
      ]);

      const rawSem = semRes.data;
      setSemesterList(Array.isArray(rawSem) ? rawSem : (rawSem?.data || []));

      const aktif = semAktifRes.data;
      if (aktif) setSelectedSemester(String(aktif.id));

      const rawKelas = kelasRes.data;
      setKelasList(Array.isArray(rawKelas) ? rawKelas : (rawKelas?.data || []));
    } catch (e) {
      console.error('Error:', e);
      setErrMsg('Gagal memuat data');
    } finally {
      setLoading(false);
    }
  }

  async function handleSelectKelas() {
    if (!selectedKelas) {
      setErrMsg('Pilih kelas terlebih dahulu');
      return;
    }

    setLoading(true);
    setErrMsg('');
    try {
      const siswaRes = await kelasService.getSiswaByKelas(selectedKelas);
      const rawSiswa = siswaRes.data;
      const siswa = Array.isArray(rawSiswa) ? rawSiswa : (rawSiswa?.siswa || []);
      setSiswaList(siswa);
      setStep(2);
    } catch (e) {
      console.error('Error:', e);
      setErrMsg('Gagal memuat siswa');
    } finally {
      setLoading(false);
    }
  }

  async function handleGenerateRapor(siswa) {
    setGenerating(true);
    setErrMsg('');
    setSuccess('');

    try {
      // Fetch nilai siswa
      const nilaiRes = await nilaiService.getNilaiSiswa(siswa.id, {
        semester_id: selectedSemester,
      });
      const nilaiData = nilaiRes.data;

      // Fetch rekap absensi siswa
      const absensiRes = await absensiService.getRekapSiswa(siswa.id, {
        semester_id: selectedSemester,
      });
      const absensiData = absensiRes.data;

      const kelasObj = kelasList.find(k => k.id === Number(selectedKelas));
      const semesterObj = semesterList.find(s => s.id === Number(selectedSemester));

      // Generate PDF
      exportRaporToPDF({
        siswa: {
          ...siswa,
          kelas: kelasObj,
        },
        semester: semesterObj,
        nilai: nilaiData?.nilai || [],
        rataRata: nilaiData?.rata_rata || 0,
        predikat: nilaiData?.predikat_umum || '-',
        absensi: {
          hadir: absensiData?.hadir || 0,
          izin: absensiData?.izin || 0,
          sakit: absensiData?.sakit || 0,
          alfa: absensiData?.alfa || 0,
        },
      });

      notifyRaporReady(siswa.nama, semesterObj?.nama || 'Semester');
      setSuccess(`Rapor ${siswa.nama} berhasil di-generate!`);

      setTimeout(() => setSuccess(''), 3000);
    } catch (e) {
      console.error('Error:', e);
      const msg = e.response?.data?.message || e.message || 'Gagal generate rapor';
      setErrMsg(msg);
    } finally {
      setGenerating(false);
    }
  }

  const kelasObj = kelasList.find(k => k.id === Number(selectedKelas));
  const semesterObj = semesterList.find(s => s.id === Number(selectedSemester));

  if (loading && step === 1) return (
    <div className="flex items-center justify-center h-96"><LoadingSpinner size="lg" /></div>
  );

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <PageHeader
        icon="📄"
        iconBg="from-blue-600 to-indigo-600 shadow-blue-600/20"
        title="Generate Rapor"
        subtitle="Cetak rapor siswa per semester dalam format PDF"
      />

      {/* Step Indicator */}
      <div className="flex items-center gap-2 sm:gap-3">
        {[
          { no: 1, label: 'Pilih Kelas & Semester' },
          { no: 2, label: 'Generate Rapor Siswa' },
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

      {/* Step 1: Pilih Kelas & Semester */}
      {step === 1 && (
        <div className="card p-6 sm:p-8 border border-slate-200 dark:border-slate-800 shadow-xl bg-white dark:bg-slate-900 rounded-3xl">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center text-xl">🏫</div>
            <div>
              <h3 className="font-extrabold text-slate-900 dark:text-white">Pilih Kelas & Semester</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Tentukan rombongan belajar yang ingin di-cetak rapor-nya</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">Kelas *</label>
              <select
                value={selectedKelas}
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
              onClick={handleSelectKelas}
              disabled={!selectedKelas || !selectedSemester}
              className="px-6 py-3 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-500 hover:from-blue-500 hover:to-indigo-400 text-white font-bold text-sm shadow-md shadow-blue-600/20 hover:scale-[1.02] active:scale-[0.98] transition-all duration-200 disabled:opacity-50 disabled:pointer-events-none"
            >
              Lanjutkan →
            </button>
          </div>
        </div>
      )}

      {/* Step 2: Pilih Siswa & Generate */}
      {step === 2 && (
        <div>
          {/* Info Header */}
          <div className="card p-6 mb-4 bg-gradient-to-r from-blue-600/10 to-indigo-600/10 border-blue-500/20 dark:border-blue-800/40">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white flex items-center justify-center text-2xl shadow-lg shadow-blue-600/20">
                  🏫
                </div>
                <div>
                  <h3 className="text-xl font-extrabold text-blue-700 dark:text-blue-400 mb-1">
                    Kelas {kelasObj?.nama || '-'}
                  </h3>
                  <p className="text-sm text-slate-500 dark:text-slate-400 font-medium">
                    Semester {semesterObj?.nama || '-'} • {semesterObj?.tahun_ajaran?.nama || '-'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm font-bold text-slate-700 dark:text-slate-300">
                  {siswaList.length} siswa
                </span>
                <button
                  onClick={() => {
                    setStep(1);
                    setSiswaList([]);
                  }}
                  className="btn-secondary"
                >
                  ← Ganti Kelas
                </button>
              </div>
            </div>
          </div>

          {/* Daftar Siswa */}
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
                      <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                    {siswaList.length === 0 ? (
                      <EmptyState colSpan={4} icon="🎓" title="Belum ada siswa di kelas ini" message="Pastikan kelas memiliki data siswa" />
                    ) : siswaList.map((s, i) => (
                      <tr key={s.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-950/20 transition-colors group">
                        <td className="px-6 py-4 text-slate-500 dark:text-slate-400 font-bold">{i + 1}</td>
                        <td className="px-6 py-4 font-mono text-sm text-slate-700 dark:text-slate-300">{s.nisn}</td>
                        <td className="px-6 py-4 font-bold text-slate-900 dark:text-slate-100">{s.nama}</td>
                        <td className="px-6 py-4 text-right">
                          <button
                            onClick={() => handleGenerateRapor(s)}
                            disabled={generating}
                            className="px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-500 hover:from-blue-500 hover:to-indigo-400 text-white font-bold text-sm shadow-md shadow-blue-600/20 hover:scale-[1.02] active:scale-[0.98] transition-all duration-200 disabled:opacity-50 disabled:pointer-events-none"
                          >
                            {generating ? '⏳ Generating...' : '📄 Generate Rapor'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}