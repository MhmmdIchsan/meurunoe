import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { orangTuaService } from '../../services/orangTuaService';
import { nilaiService } from '../../services/nilaiService';
import { absensiService } from '../../services/absensiService';
import { semesterService } from '../../services/semesterService';
import LoadingSpinner from '../../components/Common/LoadingSpinner';
import PageHeader from '../../components/Common/PageHeader';
import StatCard from '../../components/Common/StatCard';

export default function DashboardOrangTua() {
  const [anakList, setAnakList] = useState([]);
  const [selectedAnak, setSelectedAnak] = useState(null);
  const [nilaiData, setNilaiData] = useState(null);
  const [absensiData, setAbsensiData] = useState(null);
  const [semesterAktif, setSemesterAktif] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errMsg, setErrMsg] = useState('');

  useEffect(() => { init(); }, []);

  async function init() {
    setLoading(true);
    setErrMsg('');
    try {
      const [semRes, anakRes] = await Promise.all([
        semesterService.getAktif().catch(() => ({ data: null })),
        orangTuaService.getAnakSaya(),
      ]);

      const aktif = semRes.data;
      setSemesterAktif(aktif);

      let anak = [];
      if (anakRes.data) {
        if (Array.isArray(anakRes.data)) anak = anakRes.data;
        else if (Array.isArray(anakRes.data.siswa)) anak = anakRes.data.siswa;
        else if (Array.isArray(anakRes.data.anak)) anak = anakRes.data.anak.map(a => a.siswa || a).filter(Boolean);
      }

      setAnakList(anak);

      if (anak.length === 0) {
        setErrMsg('Belum ada anak yang terdaftar. Hubungi admin untuk menghubungkan akun Anda dengan siswa.');
      } else {
        setSelectedAnak(anak[0]);
        if (aktif) {
          await loadAnakStats(anak[0].id, aktif.id);
        }
      }
    } catch (e) {
      setErrMsg(e.response?.data?.message || 'Gagal memuat data anak. Pastikan akun Anda sudah dihubungkan oleh admin.');
    } finally {
      setLoading(false);
    }
  }

  async function loadAnakStats(siswaId, semesterId) {
    try {
      const [nilaiRes, absensiRes] = await Promise.all([
        nilaiService.getNilaiSiswa(siswaId, { semester_id: semesterId }).catch(() => ({ data: null })),
        absensiService.getRekapSiswa(siswaId, { semester_id: semesterId }).catch(() => ({ data: null })),
      ]);
      setNilaiData(nilaiRes.data);
      setAbsensiData(absensiRes.data);
    } catch {
      setNilaiData(null);
      setAbsensiData(null);
    }
  }

  function handleAnakChange(e) {
    const siswaId = Number(e.target.value);
    const anak = anakList.find(a => a.id === siswaId);
    setSelectedAnak(anak || null);
    if (anak && semesterAktif) {
      loadAnakStats(anak.id, semesterAktif.id);
    }
  }

  if (loading) {
    return <div className="flex items-center justify-center h-96"><LoadingSpinner size="lg" /></div>;
  }

  const totalAbsensi =
    (absensiData?.hadir || 0) +
    (absensiData?.izin || 0) +
    (absensiData?.sakit || 0) +
    (absensiData?.alfa || 0);
  const persenHadir = totalAbsensi > 0
    ? `${((absensiData.hadir / totalAbsensi) * 100).toFixed(1)}%`
    : '0.0%';

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <PageHeader
        icon="👨‍👩‍👧"
        iconBg="from-emerald-600 to-teal-600 shadow-emerald-600/20"
        title="Dashboard Orang Tua"
        subtitle="Pantau perkembangan akademik anak Anda"
      />

      {errMsg && (
        <div className="rounded-3xl bg-amber-50/80 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 p-8 text-center">
          <div className="text-5xl mb-4">⚠️</div>
          <h3 className="text-lg font-bold mb-2 text-amber-900 dark:text-amber-300">Perhatian</h3>
          <p className="whitespace-pre-line">{errMsg}</p>
        </div>
      )}

      {anakList.length > 1 && (
        <div className="card p-4 border border-slate-200 dark:border-slate-800 rounded-2xl">
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">Pilih Anak</label>
          <select
            value={selectedAnak?.id || ''}
            onChange={handleAnakChange}
            className="input-field w-64"
          >
            {anakList.map(a => (
              <option key={a.id} value={a.id}>{a.nama}</option>
            ))}
          </select>
        </div>
      )}

      {selectedAnak && (
        <>
          <div className="p-6 rounded-3xl bg-gradient-to-r from-blue-600/10 to-emerald-600/10 border border-blue-500/20 dark:border-blue-800/40">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 shrink-0 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white text-2xl font-black flex items-center justify-center shadow-lg shadow-blue-600/20">
                  {initials(selectedAnak.nama)}
                </div>
                <div>
                  <h2 className="text-xl sm:text-2xl font-extrabold text-blue-700 dark:text-blue-400 mb-1">{selectedAnak.nama}</h2>
                  <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
                    NISN: {selectedAnak.nisn} • Kelas: {selectedAnak.kelas?.nama || '-'}
                  </p>
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    {semesterAktif
                      ? `Semester ${semesterAktif.nama} • ${semesterAktif.tahun_ajaran?.nama || '-'}`
                      : 'Belum ada semester aktif'}
                  </p>
                </div>
              </div>
              {nilaiData && (
                <div className="text-right shrink-0">
                  <div className="text-3xl font-black text-blue-700 dark:text-blue-400">
                    {nilaiData.total_mapel > 0 ? Number(nilaiData.rata_rata || 0).toFixed(2) : '-'}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 font-semibold">Rata-rata Nilai</div>
                  {nilaiData.predikat_umum && nilaiData.predikat_umum !== '-' && (
                    <span className={`px-3 py-1 rounded-xl text-xs font-bold border mt-2 inline-block ${getPredikatColor(nilaiData.predikat_umum)}`}>
                      {nilaiData.predikat_umum}
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard label="Total Mapel" value={nilaiData?.total_mapel || 0} sub="Mata pelajaran" color="indigo" icon="📚" />
            <StatCard
              label="Kehadiran"
              value={absensiData ? persenHadir : '-'}
              sub={`${absensiData?.hadir || 0} dari ${totalAbsensi} pertemuan`}
              color="emerald"
              icon="✅"
            />
            <StatCard label="Izin + Sakit" value={(absensiData?.izin || 0) + (absensiData?.sakit || 0)} sub="hari" color="amber" icon="🩹" />
            <StatCard label="Alfa" value={absensiData?.alfa || 0} sub="Tanpa keterangan" color="rose" icon="🚫" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Link to="/nilai-anak" className="border border-slate-200 dark:border-slate-800 rounded-3xl shadow-xl bg-white dark:bg-slate-900 p-6 hover:-translate-y-1 hover:shadow-2xl transition-all">
              <div className="w-12 h-12 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center text-xl mb-4">📝</div>
              <h3 className="font-bold text-slate-900 dark:text-white mb-1">Lihat Nilai Anak</h3>
              <p className="text-sm text-slate-500 dark:text-slate-400">Nilai lengkap semua mata pelajaran</p>
            </Link>

            <Link to="/rapor-anak" className="border border-slate-200 dark:border-slate-800 rounded-3xl shadow-xl bg-white dark:bg-slate-900 p-6 hover:-translate-y-1 hover:shadow-2xl transition-all">
              <div className="w-12 h-12 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center text-xl mb-4">📄</div>
              <h3 className="font-bold text-slate-900 dark:text-white mb-1">Download Rapor Anak</h3>
              <p className="text-sm text-slate-500 dark:text-slate-400">Rapor resmi semester dalam format PDF</p>
            </Link>

            <Link to="/jadwal-anak" className="border border-slate-200 dark:border-slate-800 rounded-3xl shadow-xl bg-white dark:bg-slate-900 p-6 hover:-translate-y-1 hover:shadow-2xl transition-all">
              <div className="w-12 h-12 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center text-xl mb-4">📅</div>
              <h3 className="font-bold text-slate-900 dark:text-white mb-1">Jadwal Pelajaran</h3>
              <p className="text-sm text-slate-500 dark:text-slate-400">Jadwal mingguan anak Anda</p>
            </Link>
          </div>

          {nilaiData?.nilai?.length > 0 && (
            <div className="card overflow-hidden border border-slate-200 dark:border-slate-800 shadow-xl bg-white dark:bg-slate-900 rounded-3xl">
              <div className="flex items-center justify-between px-6 py-5 border-b border-slate-100 dark:border-slate-800/60">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">📊</div>
                  <h3 className="font-extrabold text-slate-900 dark:text-white">Nilai Terbaru</h3>
                </div>
                <Link to="/nilai-anak" className="text-blue-700 dark:text-blue-400 text-sm font-bold hover:underline">
                  Lihat Semua →
                </Link>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-950/40 border-b border-slate-100 dark:border-slate-800/60">
                      <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Mata Pelajaran</th>
                      <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 text-center">Harian</th>
                      <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 text-center">UTS</th>
                      <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 text-center">UAS</th>
                      <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 text-center">Akhir</th>
                      <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 text-center">Predikat</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                    {nilaiData.nilai.slice(0, 5).map(n => (
                      <tr key={n.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-950/20 transition-colors">
                        <td className="px-6 py-4 font-bold text-slate-900 dark:text-slate-100">{n.mata_pelajaran?.nama || '-'}</td>
                        <td className="px-6 py-4 text-center text-slate-600 dark:text-slate-300">{n.nilai_harian}</td>
                        <td className="px-6 py-4 text-center text-slate-600 dark:text-slate-300">{n.nilai_uts}</td>
                        <td className="px-6 py-4 text-center text-slate-600 dark:text-slate-300">{n.nilai_uas}</td>
                        <td className="px-6 py-4 text-center font-bold text-slate-900 dark:text-slate-100">{Number(n.nilai_akhir || 0).toFixed(2)}</td>
                        <td className="px-6 py-4 text-center">
                          <span className={`px-3 py-1 rounded-xl text-xs font-bold border ${getPredikatColor(n.predikat)}`}>
                            {n.predikat}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

const initials = (nama) =>
  (nama || '')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map(w => w[0].toUpperCase())
    .join('') || '?';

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
