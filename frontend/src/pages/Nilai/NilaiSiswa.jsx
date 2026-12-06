import { useState, useEffect } from 'react';
import { nilaiService } from '../../services/nilaiService';
import { semesterService } from '../../services/semesterService';
import { useAuth } from '../../context/AuthContext';
import LoadingSpinner from '../../components/Common/LoadingSpinner';
import PageHeader from '../../components/Common/PageHeader';
import EmptyState from '../../components/Common/EmptyState';
import StatCard from '../../components/Common/StatCard';

export default function NilaiSiswa() {
  const { user } = useAuth();
  const [nilaiData, setNilaiData]       = useState(null);
  const [semesterList, setSemesterList] = useState([]);
  const [selectedSemester, setSelectedSemester] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => { init(); }, []);

  async function init() {
    setLoading(true);
    try {
      const [semRes, semAktifRes] = await Promise.all([
        semesterService.getAll(),
        semesterService.getAktif().catch(() => ({ data: null })),
      ]);

      const rawSem = semRes.data;
      setSemesterList(Array.isArray(rawSem) ? rawSem : (rawSem?.data || []));

      const aktif = semAktifRes.data;
      if (aktif) {
        setSelectedSemester(String(aktif.id));
        await fetchNilai(aktif.id);
      }
    } catch (e) {
      console.error('Error:', e);
    } finally {
      setLoading(false);
    }
  }

  async function fetchNilai(semesterId) {
    setLoading(true);
    try {
      const res = await nilaiService.getNilaiSaya({ semester_id: semesterId });
      setNilaiData(res.data);
    } catch (e) {
      console.error('Error:', e);
    } finally {
      setLoading(false);
    }
  }

  function handleSemesterChange(e) {
    const semId = e.target.value;
    setSelectedSemester(semId);
    if (semId) fetchNilai(semId);
    else setNilaiData(null);
  }

  const semesterObj = semesterList.find(s => s.id === Number(selectedSemester));

  if (loading) return (
    <div className="flex items-center justify-center h-96"><LoadingSpinner size="lg" /></div>
  );

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <PageHeader
        icon="📝"
        iconBg="from-blue-600 to-indigo-600 shadow-blue-600/20"
        title="Nilai Saya"
        subtitle="Lihat nilai dan rapor Anda"
      />

      {/* Filter Semester */}
      <div className="card p-5 border border-slate-200 dark:border-slate-800 rounded-2xl">
        <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">Pilih Semester</label>
        <select value={selectedSemester} onChange={handleSemesterChange} className="input-field w-full sm:w-64">
          <option value="">-- Pilih Semester --</option>
          {semesterList.map(s => (
            <option key={s.id} value={s.id}>
              {s.nama} - {s.tahun_ajaran?.nama}
            </option>
          ))}
        </select>
      </div>

      {!nilaiData ? (
        <div className="card p-12 text-center border border-slate-200 dark:border-slate-800 shadow-xl bg-white dark:bg-slate-900 rounded-3xl">
          <div className="text-6xl mb-4">📝</div>
          <h3 className="text-xl font-extrabold text-slate-900 dark:text-white mb-2">Belum Ada Nilai</h3>
          <p className="text-slate-500 dark:text-slate-400">Nilai untuk semester ini belum tersedia.</p>
        </div>
      ) : (
        <>
          {/* Info Siswa */}
          <div className="card p-6 mb-4 bg-gradient-to-r from-blue-600/10 to-indigo-600/10 border-blue-500/20 dark:border-blue-800/40">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white flex items-center justify-center text-2xl shadow-lg shadow-blue-600/20">
                  🎓
                </div>
                <div>
                  <h3 className="text-xl font-extrabold text-blue-700 dark:text-blue-400 mb-1">
                    {nilaiData.siswa?.nama || 'Siswa'}
                  </h3>
                  <p className="text-sm text-slate-500 dark:text-slate-400 font-medium">
                    Kelas {nilaiData.siswa?.kelas?.nama || '-'} • Semester {semesterObj?.nama || '-'}
                  </p>
                </div>
              </div>
              <div className="text-left sm:text-right">
                <div className="text-3xl font-extrabold text-blue-700 dark:text-blue-400">
                  {nilaiData.rata_rata ? nilaiData.rata_rata.toFixed(2) : '-'}
                </div>
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Rata-rata</div>
                {nilaiData.predikat_umum && (
                  <span className={`mt-2 inline-flex px-3 py-1 rounded-xl text-xs font-bold border ${getPredikatColor(nilaiData.predikat_umum)}`}>
                    {nilaiData.predikat_umum}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Tabel Nilai */}
          <div className="card overflow-hidden border border-slate-200 dark:border-slate-800 shadow-xl bg-white dark:bg-slate-900 rounded-3xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-950/40 border-b border-slate-100 dark:border-slate-800/60">
                    <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">No</th>
                    <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Mata Pelajaran</th>
                    <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Harian</th>
                    <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">UTS</th>
                    <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">UAS</th>
                    <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Akhir</th>
                    <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Predikat</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                  {!nilaiData.nilai || nilaiData.nilai.length === 0 ? (
                    <EmptyState colSpan={7} icon="📝" title="Belum ada nilai" message="Nilai belum tersedia untuk semester ini" />
                  ) : nilaiData.nilai.map((n, i) => (
                    <tr key={n.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-950/20 transition-colors group">
                      <td className="px-6 py-4 text-slate-500 dark:text-slate-400 font-bold">{i + 1}</td>
                      <td className="px-6 py-4 font-bold text-slate-900 dark:text-slate-100">{n.mata_pelajaran?.nama || '-'}</td>
                      <td className="px-6 py-4 text-center text-slate-700 dark:text-slate-300">{n.nilai_harian}</td>
                      <td className="px-6 py-4 text-center text-slate-700 dark:text-slate-300">{n.nilai_uts}</td>
                      <td className="px-6 py-4 text-center text-slate-700 dark:text-slate-300">{n.nilai_uas}</td>
                      <td className="px-6 py-4 text-center font-semibold text-slate-900 dark:text-slate-100">{n.nilai_akhir.toFixed(2)}</td>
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

          {/* Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <StatCard label="Total Mata Pelajaran" value={nilaiData.total_mapel || 0} sub="Mata pelajaran dinilai" color="indigo" icon="📚" />
            <StatCard label="Rata-rata Nilai" value={nilaiData.rata_rata ? nilaiData.rata_rata.toFixed(2) : '-'} sub="Semester berjalan" color="emerald" icon="⭐" />
            <StatCard label="Predikat Umum" value={nilaiData.predikat_umum || '-'} sub="Pencapaian akademik" color="amber" icon="🏅" />
          </div>
        </>
      )}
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