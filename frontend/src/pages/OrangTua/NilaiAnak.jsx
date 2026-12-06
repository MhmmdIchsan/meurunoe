import { useState, useEffect } from 'react';
import { orangTuaService } from '../../services/orangTuaService';
import { nilaiService } from '../../services/nilaiService';
import { semesterService } from '../../services/semesterService';
import LoadingSpinner from '../../components/Common/LoadingSpinner';
import PageHeader from '../../components/Common/PageHeader';
import EmptyState from '../../components/Common/EmptyState';

export default function NilaiAnak() {
  const [anakList, setAnakList] = useState([]);
  const [selectedAnak, setSelectedAnak] = useState(null);
  const [semesterList, setSemesterList] = useState([]);
  const [selectedSemester, setSelectedSemester] = useState('');
  const [nilaiData, setNilaiData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => { init(); }, []);

  async function init() {
    setLoading(true);
    try {
      const [anakRes, semRes, semAktifRes] = await Promise.all([
        orangTuaService.getAnakSaya(),
        semesterService.getAll(),
        semesterService.getAktif().catch(() => ({ data: null })),
      ]);

      // Parse anak
      let anak = [];
      if (anakRes.data?.siswa) anak = anakRes.data.siswa;
      else if (anakRes.data?.anak) anak = anakRes.data.anak.map(a => a.siswa).filter(Boolean);
      setAnakList(anak);

      // Parse semester
      const rawSem = semRes.data;
      setSemesterList(Array.isArray(rawSem) ? rawSem : (rawSem?.data || []));

      const aktif = semAktifRes.data;
      if (aktif) setSelectedSemester(String(aktif.id));

      if (anak.length > 0) {
        setSelectedAnak(anak[0]);
        if (aktif) {
          await fetchNilai(anak[0].id, aktif.id);
        }
      }
    } catch (e) {
      console.error('Error:', e);
    } finally {
      setLoading(false);
    }
  }

  async function fetchNilai(siswaId, semesterId) {
    try {
      const res = await nilaiService.getNilaiSiswa(siswaId, { semester_id: semesterId });
      setNilaiData(res.data);
    } catch (e) {
      console.error('Error:', e);
      setNilaiData(null);
    }
  }

  async function handleChange(anakId, semesterId) {
    const numericAnakId = Number(anakId);
    const numericSemId = Number(semesterId);
    const anak = anakList.find(a => a.id === numericAnakId) || selectedAnak;
    setSelectedAnak(anak || null);
    if (numericAnakId && numericSemId) {
      await fetchNilai(numericAnakId, numericSemId);
    } else {
      setNilaiData(null);
    }
  }

  if (loading) return <div className="flex items-center justify-center h-96"><LoadingSpinner size="lg" /></div>;

  if (anakList.length === 0) {
    return (
      <div className="space-y-6 animate-in fade-in duration-300">
        <PageHeader
          icon="📝"
          iconBg="from-blue-600 to-indigo-600 shadow-blue-600/20"
          title="Nilai Anak"
          subtitle="Pantau nilai akademik anak Anda"
        />
        <div className="max-w-lg mx-auto rounded-3xl shadow-xl border border-slate-200 bg-white dark:bg-slate-900 p-10 text-center">
          <div className="text-6xl mb-4">👨‍👩‍👧</div>
          <h3 className="text-xl font-extrabold text-slate-900 dark:text-white mb-2">Belum Ada Anak Terdaftar</h3>
          <p className="text-slate-500 dark:text-slate-400">Hubungi admin untuk menghubungkan akun Anda dengan siswa.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <PageHeader
        icon="📝"
        iconBg="from-blue-600 to-indigo-600 shadow-blue-600/20"
        title="Nilai Anak"
        subtitle="Pantau nilai akademik anak Anda"
      />

      {/* Filter */}
      <div className="card p-4 border border-slate-200 dark:border-slate-800 rounded-2xl">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">Pilih Anak</label>
            <select
              value={selectedAnak?.id || ''}
              onChange={(e) => handleChange(e.target.value, selectedSemester)}
              className="input-field"
            >
              {anakList.map(a => (
                <option key={a.id} value={a.id}>{a.nama}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">Semester</label>
            <select
              value={selectedSemester}
              onChange={(e) => { setSelectedSemester(e.target.value); handleChange(selectedAnak?.id, e.target.value); }}
              className="input-field"
            >
              {semesterList.map(s => (
                <option key={s.id} value={s.id}>{s.nama} - {s.tahun_ajaran?.nama}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Header Card */}
      {selectedAnak && (
        <div className="p-6 rounded-3xl bg-gradient-to-r from-blue-600/10 to-emerald-600/10 border border-blue-500/20 dark:border-blue-800/40">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 shrink-0 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white text-2xl font-black flex items-center justify-center shadow-lg shadow-blue-600/20">
                {initials(selectedAnak.nama)}
              </div>
              <div>
                <h2 className="text-xl font-extrabold text-blue-700 dark:text-blue-400 mb-1">{selectedAnak.nama}</h2>
                <p className="text-sm font-medium text-slate-500 dark:text-slate-400">NISN: {selectedAnak.nisn} • Kelas: {selectedAnak.kelas?.nama || '-'}</p>
              </div>
            </div>
            {nilaiData && (
              <div className="text-right shrink-0">
                <div className="text-4xl font-black text-blue-700 dark:text-blue-400">{nilaiData.rata_rata?.toFixed(2) || '-'}</div>
                <div className="text-sm text-slate-500 dark:text-slate-400 font-semibold">Rata-rata</div>
                {nilaiData.predikat_umum && (
                  <span className={`px-3 py-1 rounded-xl text-xs font-bold border mt-2 inline-block ${getPredikatColor(nilaiData.predikat_umum)}`}>
                    {nilaiData.predikat_umum}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Table Nilai */}
      <div className="card overflow-hidden border border-slate-200 dark:border-slate-800 shadow-xl bg-white dark:bg-slate-900 rounded-3xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-950/40 border-b border-slate-100 dark:border-slate-800/60">
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">No</th>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Mata Pelajaran</th>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 text-center">Harian</th>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 text-center">UTS</th>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 text-center">UAS</th>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 text-center">Akhir</th>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 text-center">Predikat</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {!nilaiData || nilaiData.nilai?.length === 0 ? (
                <EmptyState colSpan={7} icon="📭" title="Belum ada nilai" message="Belum ada nilai untuk semester ini" />
              ) : nilaiData.nilai.map((n, i) => (
                <tr key={n.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-950/20 transition-colors">
                  <td className="px-6 py-4 font-bold text-slate-500 dark:text-slate-400">{i + 1}</td>
                  <td className="px-6 py-4 font-bold text-slate-900 dark:text-slate-100">{n.mata_pelajaran?.nama || '-'}</td>
                  <td className="px-6 py-4 text-center text-slate-600 dark:text-slate-300">{n.nilai_harian}</td>
                  <td className="px-6 py-4 text-center text-slate-600 dark:text-slate-300">{n.nilai_uts}</td>
                  <td className="px-6 py-4 text-center text-slate-600 dark:text-slate-300">{n.nilai_uas}</td>
                  <td className="px-6 py-4 text-center font-bold text-slate-900 dark:text-slate-100">{n.nilai_akhir.toFixed(2)}</td>
                  <td className="px-6 py-4 text-center">
                    <span className={`px-3 py-1 rounded-xl text-xs font-bold border ${getPredikatColor(n.predikat)}`}>{n.predikat}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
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