import { useState, useEffect } from 'react';
import { kelasService } from '../../services/kelasService';
import { absensiService } from '../../services/absensiService';
import { semesterService } from '../../services/semesterService';
import { useAuth } from '../../context/AuthContext';
import LoadingSpinner from '../../components/Common/LoadingSpinner';
import PageHeader from '../../components/Common/PageHeader';
import EmptyState from '../../components/Common/EmptyState';
import { Link } from 'react-router-dom';

import { exportAbsensiToPDF } from '../../utils/pdfExport';

export default function MonitoringKelas() {
  const { user } = useAuth();
  const [kelas, setKelas]             = useState(null);
  const [siswa, setSiswa]             = useState([]);
  const [semester, setSemester]       = useState(null);
  const [rekapAbsensi, setRekapAbsensi] = useState([]);
  const [loading, setLoading]         = useState(true);
  const [activeTab, setActiveTab]     = useState('overview');

  useEffect(() => { fetchData(); }, []);

  async function fetchData() {
    setLoading(true);
    try {
      // 1. Ambil semester aktif (jangan gagal kalau belum ada)
      let activeSem = null;
      try {
        const semRes = await semesterService.getAktif();
        activeSem = semRes.data;
      } catch { /* no active semester yet */ }
      setSemester(activeSem);

      // 2. Ambil semua kelas
      const kelasRes = await kelasService.getAll();
      const allKelas = Array.isArray(kelasRes.data) ? kelasRes.data : (kelasRes.data?.data || []);

      // 3. Cari kelas yang wali_kelas.user_id === current user
      const myKelas = allKelas.find(k => k.wali_kelas?.user_id === user.id);

      if (!myKelas) {
        setLoading(false);
        return;
      }
      setKelas(myKelas);

      // 4. Ambil siswa di kelas
      const siswaRes = await kelasService.getSiswaByKelas(myKelas.id);
      const rawSiswa = siswaRes.data;
      setSiswa(Array.isArray(rawSiswa) ? rawSiswa : (rawSiswa?.siswa || []));

      // 5. Ambil rekap absensi kelas
      if (activeSem) {
        try {
          const rekapRes = await absensiService.getRekapKelas(myKelas.id, {
            semester_id: activeSem.id,
          });
          setRekapAbsensi(rekapRes.data?.rekap || []);
        } catch { /* no absensi data yet */ }
      }
    } catch (e) {
      console.error('Error:', e);
    } finally {
      setLoading(false);
    }
  }

  if (loading) return (
    <div className="flex items-center justify-center h-96"><LoadingSpinner size="lg" /></div>
  );

  if (!kelas) return (
    <div className="card p-12 text-center border border-slate-200 dark:border-slate-800 shadow-xl bg-white dark:bg-slate-900 rounded-3xl">
      <div className="text-6xl mb-4">📋</div>
      <h2 className="text-xl font-extrabold text-slate-900 dark:text-white mb-2">Belum Menjadi Wali Kelas</h2>
      <p className="text-slate-500 dark:text-slate-400 mb-2">Anda belum ditugaskan sebagai wali kelas untuk kelas manapun.</p>
      <p className="text-sm text-slate-400 dark:text-slate-500 mt-2">Hubungi admin untuk ditugaskan sebagai wali kelas.</p>
    </div>
  );

  const lk = siswa.filter(s => s.jenis_kelamin === 'L').length;
  const pr = siswa.filter(s => s.jenis_kelamin === 'P').length;

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <PageHeader
        icon="📋"
        iconBg="from-violet-600 to-purple-600 shadow-violet-600/20"
        title="Monitoring Kelas Saya"
        subtitle="Pantau perkembangan kelas yang Anda bimbing"
      />

      {/* Info Kelas */}
      <div className="card p-6 bg-gradient-to-r from-violet-600/10 to-purple-600/10 border-violet-500/20 dark:border-violet-800/40">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-violet-600 to-purple-600 text-white flex items-center justify-center text-2xl shadow-lg shadow-violet-600/20">
              🏫
            </div>
            <div>
              <h2 className="text-xl font-extrabold text-violet-700 dark:text-violet-400 mb-1">{kelas.nama}</h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 font-medium">
                {kelas.jurusan?.nama} • Tingkat {kelas.tingkat} • TA {kelas.tahun_ajaran?.nama}
              </p>
              {semester && (
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                  Semester Aktif: <span className="font-bold text-violet-600 dark:text-violet-400">{semester.nama}</span>
                </p>
              )}
            </div>
          </div>
          <div className="text-left sm:text-right">
            <div className="text-3xl font-extrabold text-violet-700 dark:text-violet-400">{siswa.length}</div>
            <div className="text-sm text-slate-500 dark:text-slate-400 font-medium">Siswa</div>
            <div className="flex gap-2 mt-2 justify-start sm:justify-end">
              <span className="px-3 py-1 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 text-xs font-bold border border-blue-100 dark:border-blue-900/40">👨 {lk} L</span>
              <span className="px-3 py-1 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 text-xs font-bold border border-rose-100 dark:border-rose-900/40">👩 {pr} P</span>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="card p-2 border border-slate-200 dark:border-slate-800 rounded-2xl flex w-full sm:w-auto flex-wrap gap-1">
        {[
          { id: 'overview', label: '📊 Ringkasan' },
          { id: 'siswa', label: '👥 Daftar Siswa' },
          { id: 'absensi', label: '✅ Rekap Absensi' },
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2.5 rounded-xl text-sm font-bold transition-all whitespace-nowrap flex-1 sm:flex-none ${
              activeTab === tab.id
                ? 'bg-gradient-to-r from-violet-600 to-purple-600 text-white shadow-md shadow-violet-600/20'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content */}
      {activeTab === 'overview' && (
        <TabOverview kelas={kelas} siswa={siswa} lk={lk} pr={pr} semester={semester} />
      )}
      {activeTab === 'siswa' && <TabSiswa siswa={siswa} />}
      {activeTab === 'absensi' && (
        <TabAbsensi kelasId={kelas.id} kelas={kelas} semester={semester} rekapAbsensi={rekapAbsensi} />
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// TAB: OVERVIEW
// ═══════════════════════════════════════════════════════════════
function TabOverview({ kelas, siswa, lk, pr, semester }) {
  return (
    <div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
        <div className="card p-6 border border-slate-200 dark:border-slate-800 shadow-xl bg-white dark:bg-slate-900 rounded-3xl">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white flex items-center justify-center text-2xl shadow-lg shadow-blue-600/20">👥</div>
            <div>
              <div className="text-3xl font-black text-slate-900 dark:text-white">{siswa.length}</div>
              <div className="text-sm text-slate-500 dark:text-slate-400 font-medium">Total Siswa</div>
            </div>
          </div>
          <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-slate-400">Laki-laki</span>
              <span className="font-bold text-slate-900 dark:text-slate-100">{lk}</span>
            </div>
            <div className="flex justify-between mt-1">
              <span className="text-slate-500 dark:text-slate-400">Perempuan</span>
              <span className="font-bold text-slate-900 dark:text-slate-100">{pr}</span>
            </div>
          </div>
        </div>

        <div className="card p-6 flex flex-col border border-slate-200 dark:border-slate-800 shadow-xl bg-white dark:bg-slate-900 rounded-3xl">
          <div className="flex items-center gap-4 mb-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center text-2xl shadow-lg shadow-emerald-600/20">✅</div>
            <div>
              <div className="font-extrabold text-slate-900 dark:text-white">Input Absensi</div>
              <div className="text-sm text-slate-500 dark:text-slate-400">Catat kehadiran harian</div>
            </div>
          </div>
          <Link to="/absensi" className="mt-auto px-5 py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white font-bold text-sm shadow-md shadow-emerald-600/20 hover:scale-[1.02] active:scale-[0.98] transition-all duration-200 text-center block">
            Input Absensi →
          </Link>
        </div>

        <div className="card p-6 flex flex-col border border-slate-200 dark:border-slate-800 shadow-xl bg-white dark:bg-slate-900 rounded-3xl">
          <div className="flex items-center gap-4 mb-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-violet-500 to-purple-600 text-white flex items-center justify-center text-2xl shadow-lg shadow-violet-600/20">📅</div>
            <div>
              <div className="font-extrabold text-slate-900 dark:text-white">Jadwal Mengajar</div>
              <div className="text-sm text-slate-500 dark:text-slate-400">Lihat jadwal kelas</div>
            </div>
          </div>
          <Link to="/jadwal" className="mt-auto px-5 py-3 rounded-xl bg-gradient-to-r from-violet-600 to-purple-500 hover:from-violet-500 hover:to-purple-400 text-white font-bold text-sm shadow-md shadow-violet-600/20 hover:scale-[1.02] active:scale-[0.98] transition-all duration-200 text-center block">
            Lihat Jadwal →
          </Link>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="card p-6 border border-slate-200 dark:border-slate-800 shadow-xl bg-white dark:bg-slate-900 rounded-3xl">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-violet-500/10 text-violet-600 dark:text-violet-400 flex items-center justify-center text-xl">⚡</div>
          <h3 className="font-extrabold text-slate-900 dark:text-white">Aksi Cepat</h3>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Link to="/absensi" className="btn-secondary text-center rounded-xl">✅ Input Absensi</Link>
          <Link to="/jadwal" className="btn-secondary text-center rounded-xl">📅 Jadwal Kelas</Link>
          <Link to="/siswa" className="btn-secondary text-center rounded-xl">👥 Kelola Siswa</Link>
          <Link to="/nilai" className="btn-secondary text-center rounded-xl">📝 Input Nilai</Link>
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// TAB: DAFTAR SISWA
// ═══════════════════════════════════════════════════════════════
function TabSiswa({ siswa }) {
  const [search, setSearch] = useState('');

  const filtered = siswa.filter(s =>
    s.nama?.toLowerCase().includes(search.toLowerCase()) ||
    s.nisn?.includes(search)
  );

  return (
    <div>
      <div className="card p-4 mb-4 rounded-2xl border border-slate-200 dark:border-slate-800">
        <div className="relative">
          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">🔍</span>
          <input
            type="text"
            placeholder="Cari nama atau NISN..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="input-field pl-11"
          />
        </div>
      </div>

      <div className="card overflow-hidden border border-slate-200 dark:border-slate-800 shadow-xl bg-white dark:bg-slate-900 rounded-3xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-950/40 border-b border-slate-100 dark:border-slate-800/60">
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">No</th>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">NISN</th>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Nama</th>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">L/P</th>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Email</th>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {filtered.length === 0 ? (
                <EmptyState colSpan={6} icon={search ? '🔍' : '🎓'} title={search ? 'Siswa tidak ditemukan' : 'Belum ada siswa'} message={search ? 'Coba ubah kata kunci pencarian' : 'Belum ada siswa di kelas ini'} />
              ) : filtered.map((s, i) => (
                <tr key={s.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-950/20 transition-colors group">
                  <td className="px-6 py-4 text-slate-500 dark:text-slate-400 font-bold">{i + 1}</td>
                  <td className="px-6 py-4 font-mono text-sm text-slate-700 dark:text-slate-300">{s.nisn}</td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className={`w-9 h-9 shrink-0 rounded-full bg-gradient-to-br ${s.jenis_kelamin === 'L' ? 'from-blue-500 to-cyan-500' : 'from-rose-500 to-pink-500'} text-white text-xs font-black flex items-center justify-center shadow-md`}>
                        {String(s.nama || '?').split(' ').filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('') || '?'}
                      </div>
                      <span className="font-bold text-slate-900 dark:text-slate-100">{s.nama}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`px-3 py-1 rounded-xl text-xs font-bold border ${s.jenis_kelamin === 'L' ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border-blue-100 dark:border-blue-900/40' : 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border-rose-100 dark:border-rose-900/40'}`}>
                      {s.jenis_kelamin === 'L' ? '👨 L' : '👩 P'}
                    </span>
                  </td>
                  <td className="px-6 py-4 font-semibold text-slate-600 dark:text-slate-300">{s.user?.email || '-'}</td>
                  <td className="px-6 py-4">
                    {s.user?.is_active ? (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 text-xs font-bold border border-emerald-100 dark:border-emerald-900/40">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" /> Aktif
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 text-xs font-bold border border-rose-100 dark:border-rose-900/40">
                        <span className="w-1.5 h-1.5 rounded-full bg-rose-500" /> Nonaktif
                      </span>
                    )}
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

// ═══════════════════════════════════════════════════════════════
// TAB: REKAP ABSENSI
// ═══════════════════════════════════════════════════════════════
function TabAbsensi({ kelasId, kelas, semester, rekapAbsensi }) {
  if (!semester) {
    return (
      <div className="card p-12 text-center border border-slate-200 dark:border-slate-800 shadow-xl bg-white dark:bg-slate-900 rounded-3xl">
        <div className="text-6xl mb-4">⚠️</div>
        <h3 className="text-xl font-extrabold text-slate-900 dark:text-white mb-2">Semester Aktif Tidak Ditemukan</h3>
        <p className="text-slate-500 dark:text-slate-400">Hubungi admin untuk mengaktifkan semester.</p>
      </div>
    );
  }

  if (rekapAbsensi.length === 0) {
    return (
      <div className="card p-12 text-center border border-slate-200 dark:border-slate-800 shadow-xl bg-white dark:bg-slate-900 rounded-3xl">
        <div className="text-6xl mb-4">📊</div>
        <h3 className="text-xl font-extrabold text-slate-900 dark:text-white mb-2">Belum Ada Data Absensi</h3>
        <p className="text-slate-500 dark:text-slate-400 mb-6">
          Mulai input absensi untuk melihat rekap di sini.
        </p>
        <Link to="/absensi" className="px-5 py-3 rounded-xl bg-gradient-to-r from-violet-600 to-purple-500 hover:from-violet-500 hover:to-purple-400 text-white font-bold text-sm shadow-md shadow-violet-600/20 hover:scale-[1.02] active:scale-[0.98] transition-all duration-200 inline-block">
          Input Absensi Sekarang
        </Link>
      </div>
    );
  }

  // Sort by persentase kehadiran
  const sorted = [...rekapAbsensi].sort((a, b) => b.persentase_hadir - a.persentase_hadir);

  return (
    <div>
      <div className="card p-4 mb-4 bg-gradient-to-r from-blue-600/10 to-indigo-600/10 border-blue-500/20 dark:border-blue-800/40 rounded-2xl">
        <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
          📊 Rekap absensi semester <strong className="text-blue-700 dark:text-blue-400">{semester.nama}</strong> — Tahun Ajaran <strong className="text-blue-700 dark:text-blue-400">{semester.tahun_ajaran?.nama}</strong>
        </p>
      </div>

      <div className="card overflow-hidden border border-slate-200 dark:border-slate-800 shadow-xl bg-white dark:bg-slate-900 rounded-3xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-950/40 border-b border-slate-100 dark:border-slate-800/60">
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">No</th>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Nama Siswa</th>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Pertemuan</th>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Hadir</th>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Izin</th>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Sakit</th>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Alfa</th>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 text-right">Kehadiran</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {sorted.map((r, i) => {
                const persen = r.persentase_hadir || 0;
                const color = persen >= 80 ? 'text-emerald-600 dark:text-emerald-400' : persen >= 60 ? 'text-amber-600 dark:text-amber-400' : 'text-rose-600 dark:text-rose-400';
                return (
                  <tr key={r.siswa_id} className="hover:bg-slate-50/50 dark:hover:bg-slate-950/20 transition-colors group">
                    <td className="px-6 py-4 text-slate-500 dark:text-slate-400 font-bold">{i + 1}</td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 shrink-0 rounded-full bg-gradient-to-br from-violet-500 to-purple-600 text-white text-xs font-black flex items-center justify-center shadow-md">
                          {String(r.nama || '?').split(' ').filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('') || '?'}
                        </div>
                        <span className="font-bold text-slate-900 dark:text-slate-100">{r.nama}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 font-semibold text-slate-700 dark:text-slate-300">{r.total_pertemuan}</td>
                    <td className="px-6 py-4 text-emerald-600 dark:text-emerald-400 font-semibold">{r.hadir}</td>
                    <td className="px-6 py-4 text-amber-600 dark:text-amber-400">{r.izin}</td>
                    <td className="px-6 py-4 text-blue-600 dark:text-blue-400">{r.sakit}</td>
                    <td className="px-6 py-4 text-rose-600 dark:text-rose-400 font-semibold">{r.alfa}</td>
                    <td className={`px-6 py-4 text-right font-bold ${color}`}>
                      {persen.toFixed(1)}%
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="mt-4 flex justify-end gap-3">
        <button
          onClick={() => exportAbsensiToPDF({ kelas, semester, rekapAbsensi: sorted })}
          className="px-5 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-200 font-bold text-sm shadow-sm transition-colors"
        >
          📄 Export PDF
        </button>
        <Link to="/absensi" className="px-5 py-3 rounded-xl bg-gradient-to-r from-violet-600 to-purple-500 hover:from-violet-500 hover:to-purple-400 text-white font-bold text-sm shadow-md shadow-violet-600/20 hover:scale-[1.02] active:scale-[0.98] transition-all duration-200">
          Input Absensi Baru
        </Link>
      </div>
    </div>
  );
}