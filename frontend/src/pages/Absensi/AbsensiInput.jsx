import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { absensiService } from '../../services/absensiService';
import { jadwalService } from '../../services/jadwalService';
import { kelasService } from '../../services/kelasService';
import { semesterService } from '../../services/semesterService';
import { useAuth, extractRole } from '../../context/AuthContext';
import LoadingSpinner from '../../components/Common/LoadingSpinner';
import Alert from '../../components/Common/Alert';
import PageHeader from '../../components/Common/PageHeader';
import EmptyState from '../../components/Common/EmptyState';

const STATUS_OPTIONS = [
  { value: 'hadir', label: 'Hadir', color: 'bg-green-500' },
  { value: 'izin', label: 'Izin', color: 'bg-yellow-500' },
  { value: 'sakit', label: 'Sakit', color: 'bg-blue-500' },
  { value: 'alfa', label: 'Alfa', color: 'bg-red-500' },
];

export default function AbsensiInput() {
  const { user } = useAuth();
  const role = extractRole(user);
  const [searchParams] = useSearchParams();
  const jadwalIdParam = searchParams.get('jadwal_id');

  const [step, setStep] = useState(1); // 1: Pilih Jadwal, 2: Input Absensi
  const [jadwalList, setJadwalList] = useState([]);
  const [selectedJadwal, setSelectedJadwal] = useState(null);
  const [siswaList, setSiswaList] = useState([]);
  const [absensiData, setAbsensiData] = useState({});
  const [tanggal, setTanggal] = useState(new Date().toISOString().split('T')[0]);
  const [semesterAktif, setSemesterAktif] = useState(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState('');
  const [errMsg, setErrMsg] = useState('');

  useEffect(() => { init(); }, []);

  async function init() {
    setLoading(true);
    try {
      // 1. Ambil semester aktif
      const semRes = await semesterService.getAktif().catch(() => ({ data: null }));
      const aktif = semRes.data;
      setSemesterAktif(aktif);

      // 2. Ambil jadwal (admin lihat semua jadwal semester aktif; guru/wali lihat jadwal sendiri)
      let allJadwal = [];
      if (role === 'admin') {
        const jadwalRes = await jadwalService.getAll(aktif ? { semester_id: aktif.id } : {});
        allJadwal = Array.isArray(jadwalRes.data) ? jadwalRes.data : [];
      } else {
        const jadwalRes = await jadwalService.getJadwalSaya(aktif ? { semester_id: aktif.id } : {});
        const jadwal = jadwalRes.data?.jadwal_per_hari;
        if (jadwal) {
          Object.values(jadwal).forEach(hariJadwal => {
            if (Array.isArray(hariJadwal)) {
              allJadwal = [...allJadwal, ...hariJadwal];
            }
          });
        }
      }
      setJadwalList(allJadwal);

      // 3. Jika ada jadwal_id di URL, langsung pilih
      if (jadwalIdParam && allJadwal.length > 0) {
        const selected = allJadwal.find(j => j.id === Number(jadwalIdParam));
        if (selected) {
          await selectJadwal(selected);
        }
      }
    } catch (e) {
      console.error('Error:', e);
      setErrMsg('Gagal memuat data');
    } finally {
      setLoading(false);
    }
  }

  async function loadExistingForDate(jadwalId, siswa, targetDate) {
    const absensiRes = await absensiService.getAll({
      jadwal_id: jadwalId,
      tanggal: targetDate,
    });
    const existing = absensiRes.data;
    const existingMap = {};
    if (Array.isArray(existing)) {
      existing.forEach(a => {
        existingMap[a.siswa_id] = a.status;
      });
    }
    const initData = {};
    siswa.forEach(s => {
      initData[s.id] = existingMap[s.id] || 'hadir';
    });
    setAbsensiData(initData);
  }

  async function selectJadwal(jadwal) {
    setSelectedJadwal(jadwal);
    setLoading(true);
    setErrMsg('');
    try {
      const siswaRes = await kelasService.getSiswaByKelas(jadwal.kelas_id);
      const rawSiswa = siswaRes.data;
      const siswa = Array.isArray(rawSiswa) ? rawSiswa : (rawSiswa?.siswa || []);
      setSiswaList(siswa);
      await loadExistingForDate(jadwal.id, siswa, tanggal);
      setStep(2);
    } catch (e) {
      setErrMsg(e.response?.data?.message || 'Gagal memuat siswa');
    } finally {
      setLoading(false);
    }
  }

  async function handleTanggalChange(newDate) {
    setTanggal(newDate);
    if (selectedJadwal && siswaList.length > 0 && newDate) {
      try {
        await loadExistingForDate(selectedJadwal.id, siswaList, newDate);
      } catch { /* ignore */ }
    }
  }

  function handleStatusChange(siswaId, status) {
    setAbsensiData(prev => ({ ...prev, [siswaId]: status }));
  }

  function setAllStatus(status) {
    const newData = {};
    siswaList.forEach(s => {
      newData[s.id] = status;
    });
    setAbsensiData(newData);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setErrMsg('');
    setSaving(true);

    try {
      // Build payload untuk bulk input
      const absensi = siswaList.map(s => ({
        siswa_id: s.id,
        status: absensiData[s.id],
        keterangan: '',
      }));

      const payload = {
        jadwal_id: selectedJadwal.id,
        tanggal: tanggal,
        absensi: absensi,
      };

      const res = await absensiService.bulkInput(payload);
      const hasil = Array.isArray(res.data) ? res.data : [];
      const gagal = hasil.filter(h => !h.berhasil);

      if (gagal.length > 0) {
        const messages = gagal.map((h, i) => {
          const s = siswaList.find(item => item.id === h.siswa_id);
          return `${i + 1}. ${s?.nama || `Siswa #${h.siswa_id}`}: ${h.pesan}`;
        });
        setErrMsg(`${res.message || ''}\n${messages.join('\n')}`);
        if (hasil.length > gagal.length) {
          setSuccess(res.message || 'Sebagian absensi berhasil disimpan');
        }
        return;
      }

      setSuccess(`Absensi berhasil disimpan! ${res.message || ''}`);

      setTimeout(() => {
        setStep(1);
        setSelectedJadwal(null);
        setSiswaList([]);
        setAbsensiData({});
        setSuccess('');
      }, 2000);
    } catch (e) {
      const data = e.response?.data;
      const msg = data?.message || e.message || 'Gagal menyimpan absensi';
      setErrMsg(String(msg));
    } finally {
      setSaving(false);
    }
  }

  if (loading && step === 1) return (
    <div className="flex items-center justify-center h-96"><LoadingSpinner size="lg" /></div>
  );

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <PageHeader
        icon="✅"
        iconBg="from-emerald-500 to-green-500 shadow-emerald-500/20"
        title="Input Absensi"
        subtitle={semesterAktif
          ? `Semester ${semesterAktif.nama} • ${semesterAktif.tahun_ajaran?.nama}`
          : 'Semester belum diset'}
      />

      {/* Step Indicator */}
      <div className="flex items-center gap-2 sm:gap-3">
        {[
          { no: 1, label: 'Pilih Jadwal' },
          { no: 2, label: 'Input Kehadiran' },
        ].map((s, i) => (
          <div key={s.no} className="flex-1 flex items-center gap-2 sm:gap-3">
            <div className={`flex items-center gap-2.5 px-4 py-3 rounded-2xl border transition-all duration-300 flex-1 ${
              step >= s.no
                ? 'bg-gradient-to-r from-emerald-600 to-green-500 border-transparent text-white shadow-lg shadow-emerald-600/20'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-400'
            }`}>
              <span className={`w-7 h-7 shrink-0 rounded-full flex items-center justify-center text-xs font-black ${
                step > s.no
                  ? 'bg-white/20'
                  : step === s.no
                    ? 'bg-white text-emerald-600'
                    : 'bg-slate-100 dark:bg-slate-800 dark:bg-slate-950/60'
              }`}>
                {step > s.no ? '✓' : s.no}
              </span>
              <span className="text-sm font-bold truncate">{s.label}</span>
            </div>
            {i < 1 && <div className={`shrink-0 w-4 sm:w-8 h-1 rounded-full ${step > s.no ? 'bg-emerald-500' : 'bg-slate-200 dark:bg-slate-800'}`} />}
          </div>
        ))}
      </div>

      {success && <Alert type="success" message={success} onClose={() => setSuccess('')} />}
      {errMsg && <Alert type="error" message={errMsg} onClose={() => setErrMsg('')} />}

      {/* Step 1: Pilih Jadwal */}
      {step === 1 && (
        <div>
          <div className="card p-6 border border-slate-200 dark:border-slate-800 rounded-2xl">
            <div className="flex items-center gap-3 mb-5">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center text-xl">📅</div>
              <div>
                <h3 className="font-extrabold text-slate-900 dark:text-white">Pilih Jadwal Pelajaran</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">Tentukan jadwal KBM yang akan diinput absensinya</p>
              </div>
            </div>

            {jadwalList.length === 0 ? (
              <div className="text-center py-14">
                <div className="text-6xl mb-4">📅</div>
                <p className="text-slate-500 dark:text-slate-400 font-bold">Tidak ada jadwal mengajar untuk semester ini.</p>
                <p className="text-slate-400 dark:text-slate-500 text-sm mt-2">
                  Hubungi admin untuk menambahkan jadwal Anda.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {jadwalList.map(j => (
                  <button
                    key={j.id}
                    onClick={() => selectJadwal(j)}
                    className={`p-5 rounded-2xl border-2 transition-all duration-200 text-left hover:-translate-y-1 ${
                      'border-slate-200 dark:border-slate-800 hover:border-emerald-400 dark:hover:border-emerald-600 hover:bg-emerald-50/50 dark:hover:bg-emerald-950/20 hover:shadow-lg hover:shadow-emerald-500/10'
                    }`}
                  >
                    <div className="flex items-start justify-between mb-3">
                      <span className="px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 text-xs font-bold border border-indigo-100 dark:border-indigo-900/40">
                        {j.kelas?.nama || '-'}
                      </span>
                      <span className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 text-[10px] font-bold border border-emerald-100 dark:border-emerald-900/40">
                        {['', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'][j.hari_ke]}
                      </span>
                    </div>
                    <p className="font-extrabold text-slate-900 dark:text-white mb-1.5">{j.mata_pelajaran?.nama}</p>
                    <p className="text-sm text-slate-500 dark:text-slate-400 font-mono font-semibold">
                      ⏰ {j.jam_mulai} - {j.jam_selesai}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Step 2: Input Absensi */}
      {step === 2 && selectedJadwal && (
        <form onSubmit={handleSubmit}>
          {/* Info Jadwal */}
          <div className="card p-6 mb-4 bg-gradient-to-r from-emerald-600/10 to-green-600/10 border-emerald-500/20 dark:border-emerald-800/40">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-emerald-600 to-green-500 text-white flex items-center justify-center text-2xl shadow-lg shadow-emerald-600/20">
                  📚
                </div>
                <div>
                  <h3 className="text-xl font-extrabold text-emerald-700 dark:text-emerald-400 mb-1">
                    {selectedJadwal.mata_pelajaran?.nama}
                  </h3>
                  <p className="text-sm text-slate-500 dark:text-slate-400 font-medium">
                    Kelas {selectedJadwal.kelas?.nama} • {['', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'][selectedJadwal.hari_ke]} • {selectedJadwal.jam_mulai} - {selectedJadwal.jam_selesai}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm font-bold text-slate-700 dark:text-slate-300">
                  {siswaList.length} siswa
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setStep(1);
                    setSelectedJadwal(null);
                  }}
                  className="btn-secondary"
                >
                  ← Ganti Jadwal
                </button>
              </div>
            </div>
          </div>

          {/* Tanggal & Quick Actions */}
          <div className="card p-4 mb-4 border border-slate-200 dark:border-slate-800 rounded-2xl">
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div className="flex items-center gap-3">
                <label className="text-sm font-bold text-slate-600 dark:text-slate-300">📆 Tanggal:</label>
                <input
                  type="date"
                  value={tanggal}
                  onChange={(e) => handleTanggalChange(e.target.value)}
                  className="input-field w-auto"
                  required
                />
              </div>

              <div className="flex gap-2 flex-wrap items-center">
                <span className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider mr-1">Set Semua:</span>
                {STATUS_OPTIONS.map(opt => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setAllStatus(opt.value)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold text-white shadow-sm hover:scale-105 active:scale-95 transition-all ${opt.color}`}
                  >
                    {opt.label}
                  </button>
                ))}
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
                      <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                    {siswaList.length === 0 ? (
                      <EmptyState colSpan={4} icon="🎓" title="Belum ada siswa di kelas ini" message="Pastikan kelas memiliki data siswa" />
                    ) : siswaList.map((s, i) => (
                      <tr key={s.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-950/20 transition-colors">
                        <td className="px-6 py-4 text-slate-500 dark:text-slate-400 font-bold">{i + 1}</td>
                        <td className="px-6 py-4 font-mono text-sm text-slate-700 dark:text-slate-300">{s.nisn}</td>
                        <td className="px-6 py-4 font-bold text-slate-900 dark:text-slate-100">{s.nama}</td>
                        <td className="px-6 py-4">
                          <div className="flex gap-2">
                            {STATUS_OPTIONS.map(opt => (
                              <button
                                key={opt.value}
                                type="button"
                                onClick={() => handleStatusChange(s.id, opt.value)}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                                  absensiData[s.id] === opt.value
                                    ? `${opt.color} text-white shadow-md scale-[1.03]`
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                                }`}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Submit */}
          <div className="mt-6 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => {
                setStep(1);
                setSelectedJadwal(null);
              }}
              className="btn-secondary"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving || siswaList.length === 0}
              className="px-6 py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-green-500 hover:from-emerald-500 hover:to-green-400 text-white font-bold text-sm shadow-md shadow-emerald-600/20 hover:scale-[1.02] active:scale-[0.98] transition-all duration-200 disabled:opacity-50 disabled:pointer-events-none"
            >
              {saving ? 'Menyimpan...' : `💾 Simpan Absensi (${siswaList.length} Siswa)`}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}