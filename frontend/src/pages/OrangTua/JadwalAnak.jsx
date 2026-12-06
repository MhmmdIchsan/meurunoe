import { useState, useEffect } from 'react';
import { orangTuaService } from '../../services/orangTuaService';
import { jadwalService } from '../../services/jadwalService';
import { semesterService } from '../../services/semesterService';
import LoadingSpinner from '../../components/Common/LoadingSpinner';
import PageHeader from '../../components/Common/PageHeader';

const HARI = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

const DAY_COLORS = {
  1: 'from-rose-500 to-pink-500',
  2: 'from-orange-500 to-amber-500',
  3: 'from-emerald-500 to-teal-500',
  4: 'from-sky-500 to-blue-500',
  5: 'from-purple-500 to-fuchsia-500',
  6: 'from-slate-500 to-slate-600',
};

function flattenJadwal(raw) {
  if (Array.isArray(raw)) return raw;
  if (raw?.jadwal_per_hari && typeof raw.jadwal_per_hari === 'object') {
    return Object.values(raw.jadwal_per_hari).flat();
  }
  if (Array.isArray(raw?.data)) return raw.data;
  return [];
}

export default function JadwalAnak() {
  const [anakList, setAnakList] = useState([]);
  const [selectedAnak, setSelectedAnak] = useState(null);
  const [semesterAktif, setSemesterAktif] = useState(null);
  const [jadwalData, setJadwalData] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { init(); }, []);

  async function init() {
    setLoading(true);
    try {
      const [anakRes, semRes] = await Promise.all([
        orangTuaService.getAnakSaya(),
        semesterService.getAktif().catch(() => ({ data: null })),
      ]);

      const aktif = semRes.data;
      setSemesterAktif(aktif);

      let anak = [];
      if (anakRes.data?.siswa) anak = anakRes.data.siswa;
      else if (anakRes.data?.anak) anak = anakRes.data.anak.map(a => a.siswa).filter(Boolean);

      setAnakList(anak);

      if (anak.length > 0) {
        setSelectedAnak(anak[0]);
        if (anak[0].kelas?.id && aktif) {
          await fetchJadwal(anak[0].kelas.id, aktif.id);
        }
      }
    } catch {
      setJadwalData([]);
    } finally {
      setLoading(false);
    }
  }

  async function fetchJadwal(kelasId, semesterId) {
    try {
      const res = await jadwalService.getJadwalKelas(kelasId, { semester_id: semesterId });
      setJadwalData(flattenJadwal(res.data));
    } catch {
      setJadwalData([]);
    }
  }

  async function handleAnakChange(e) {
    const anakId = Number(e.target.value);
    const anak = anakList.find(a => a.id === anakId);
    setSelectedAnak(anak || null);

    if (anak?.kelas?.id && semesterAktif) {
      await fetchJadwal(anak.kelas.id, semesterAktif.id);
    } else {
      setJadwalData([]);
    }
  }

  if (loading) return <div className="flex items-center justify-center h-96"><LoadingSpinner size="lg" /></div>;

  if (anakList.length === 0) {
    return (
      <div className="space-y-6 animate-in fade-in duration-300">
        <PageHeader
          icon="📅"
          iconBg="from-violet-600 to-purple-600 shadow-violet-600/20"
          title="Jadwal Pelajaran Anak"
          subtitle="Jadwal mingguan pelajaran anak Anda"
        />
        <div className="max-w-lg mx-auto rounded-3xl shadow-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center">
          <div className="text-6xl mb-4">👨‍👩‍👧</div>
          <h3 className="text-xl font-extrabold text-slate-900 dark:text-white mb-2">Belum Ada Anak Terdaftar</h3>
          <p className="text-slate-500 dark:text-slate-400">Hubungi admin untuk menghubungkan akun Anda dengan siswa.</p>
        </div>
      </div>
    );
  }

  const jadwalByHari = HARI.map((hari, idx) => {
    const jadwalHari = jadwalData.filter(j => j.hari_ke === idx + 1);
    return {
      hari,
      jadwal: jadwalHari.sort((a, b) => (a.jam_mulai || '').localeCompare(b.jam_mulai || '')),
    };
  });

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <PageHeader
        icon="📅"
        iconBg="from-violet-600 to-purple-600 shadow-violet-600/20"
        title="Jadwal Pelajaran Anak"
        subtitle={semesterAktif ? `Semester ${semesterAktif.nama} • ${semesterAktif.tahun_ajaran?.nama || ''}` : 'Jadwal mingguan pelajaran anak Anda'}
      />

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
        <div className="p-6 rounded-3xl bg-gradient-to-r from-blue-600/10 to-emerald-600/10 border border-blue-500/20 dark:border-blue-800/40">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 shrink-0 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white text-2xl font-black flex items-center justify-center shadow-lg shadow-blue-600/20">
              {initials(selectedAnak.nama)}
            </div>
            <div>
              <h2 className="text-xl font-extrabold text-blue-700 dark:text-blue-400 mb-1">{selectedAnak.nama}</h2>
              <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
                Kelas: {selectedAnak.kelas?.nama || 'Belum ditempatkan'} • NISN: {selectedAnak.nisn}
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {jadwalByHari.map(({ hari, jadwal }, idx) => {
          const grad = DAY_COLORS[idx + 1] || DAY_COLORS[1];
          return (
            <div key={hari} className="card overflow-hidden border border-slate-200 dark:border-slate-800 rounded-3xl shadow-xl">
              <div className={`p-4 bg-gradient-to-r ${grad} text-white flex items-center justify-between`}>
                <h3 className="font-extrabold">{hari}</h3>
                <span className="text-xs font-bold bg-white/20 px-2.5 py-1 rounded-full backdrop-blur-sm">
                  {jadwal.length} sesi
                </span>
              </div>
              <div className="p-4 space-y-3 bg-slate-50/50 dark:bg-slate-950/20">
                {jadwal.length === 0 ? (
                  <div className="text-center py-8 text-slate-400 dark:text-slate-500 text-sm">
                    Tidak ada jadwal
                  </div>
                ) : (
                  jadwal.map((j) => (
                    <div
                      key={j.id}
                      className="p-3 rounded-2xl border border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900"
                    >
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <p className="font-extrabold text-slate-900 dark:text-white text-sm">
                          {j.mata_pelajaran?.nama || '-'}
                        </p>
                        <span className="shrink-0 px-2.5 py-1 rounded-xl font-mono text-xs bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400">
                          {j.jam_mulai} - {j.jam_selesai}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        👨‍🏫 {j.guru?.nama || '-'}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>

      {jadwalData.length === 0 && (
        <div className="max-w-lg mx-auto rounded-3xl shadow-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center">
          <div className="text-6xl mb-4">📅</div>
          <h3 className="text-xl font-extrabold text-slate-900 dark:text-white mb-2">Belum Ada Jadwal</h3>
          <p className="text-slate-500 dark:text-slate-400">
            {!semesterAktif
              ? 'Belum ada semester aktif saat ini.'
              : `Jadwal pelajaran untuk kelas ${selectedAnak?.kelas?.nama || '-'} belum tersedia.`}
          </p>
        </div>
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
