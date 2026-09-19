import { useState, useEffect } from 'react';
import { Chart as ChartJS, ArcElement, CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend, LineElement, PointElement } from 'chart.js';
import { Pie, Bar, Line } from 'react-chartjs-2';
import { kelasService } from '../../services/kelasService';
import { siswaService } from '../../services/siswaService';
import { absensiService } from '../../services/absensiService';
import { nilaiService } from '../../services/nilaiService';
import { semesterService } from '../../services/semesterService';
import LoadingSpinner from '../../components/Common/LoadingSpinner';
import PageHeader from '../../components/Common/PageHeader';
import EmptyState from '../../components/Common/EmptyState';

// Register Chart.js components
ChartJS.register(ArcElement, CategoryScale, LinearScale, BarElement, LineElement, PointElement, Title, Tooltip, Legend);

export default function DashboardAnalytics() {
  const [stats, setStats] = useState({
    totalSiswa: 0,
    totalGuru: 0,
    totalKelas: 0,
    siswaAktif: 0,
  });

  const [kehadiranData, setKehadiranData] = useState(null);
  const [nilaiDistribusi, setNilaiDistribusi] = useState(null);
  const [kelasList, setKelasList] = useState([]);
  const [selectedKelas, setSelectedKelas] = useState('');
  const [semesterAktif, setSemesterAktif] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => { init(); }, []);

  async function init() {
    setLoading(true);
    try {
      const [semRes, kelasRes, siswaRes] = await Promise.all([
        semesterService.getAktif().catch(() => ({ data: null })),
        kelasService.getAll(),
        siswaService.getAll(),
      ]);

      const aktif = semRes.data;
      setSemesterAktif(aktif);

      const rawKelas = kelasRes.data;
      const kelas = Array.isArray(rawKelas) ? rawKelas : (rawKelas?.data || []);
      setKelasList(kelas);

      const rawSiswa = siswaRes.data;
      const siswa = Array.isArray(rawSiswa) ? rawSiswa : (rawSiswa?.data || []);

      setStats({
        totalSiswa: siswa.length,
        totalKelas: kelas.length,
        siswaAktif: siswa.filter(s => s.is_active).length,
      });

      if (kelas.length > 0) {
        setSelectedKelas(String(kelas[0].id));
        await fetchKehadiranData(kelas[0].id, aktif?.id);
        await fetchNilaiData(kelas[0].id, aktif?.id);
      }
    } catch (e) {
      console.error('Error:', e);
    } finally {
      setLoading(false);
    }
  }

  async function fetchKehadiranData(kelasId, semesterId) {
    if (!semesterId) return;
    try {
      const res = await absensiService.getRekapKelas(kelasId, { semester_id: semesterId });
      const rekap = Array.isArray(res.data) ? res.data : (res.data?.data || []);

      // Hitung total
      const totals = rekap.reduce((acc, r) => ({
        hadir: acc.hadir + (r.hadir || 0),
        izin: acc.izin + (r.izin || 0),
        sakit: acc.sakit + (r.sakit || 0),
        alfa: acc.alfa + (r.alfa || 0),
      }), { hadir: 0, izin: 0, sakit: 0, alfa: 0 });

      setKehadiranData({
        labels: ['Hadir', 'Izin', 'Sakit', 'Alfa'],
        datasets: [{
          label: 'Kehadiran',
          data: [totals.hadir, totals.izin, totals.sakit, totals.alfa],
          backgroundColor: ['#22C55E', '#FACC15', '#3B82F6', '#EF4444'],
          borderColor: ['#16A34A', '#EAB308', '#2563EB', '#DC2626'],
          borderWidth: 2,
        }],
      });
    } catch (e) {
      console.error('Error fetch kehadiran:', e);
    }
  }

  async function fetchNilaiData(kelasId, semesterId) {
    if (!semesterId) return;
    try {
      // Fetch siswa di kelas
      const siswaRes = await kelasService.getSiswaByKelas(kelasId);
      const rawSiswa = siswaRes.data;
      const siswa = Array.isArray(rawSiswa) ? rawSiswa : (rawSiswa?.siswa || []);

      // Fetch nilai semua siswa
      const nilaiPromises = siswa.map(s => 
        nilaiService.getNilaiSiswa(s.id, { semester_id: semesterId }).catch(() => ({ data: null }))
      );
      const nilaiResults = await Promise.all(nilaiPromises);

      // Hitung distribusi predikat
      const distribusi = { A: 0, B: 0, C: 0, D: 0, E: 0 };
      nilaiResults.forEach(res => {
        const predikat = res.data?.predikat_umum;
        if (predikat && distribusi.hasOwnProperty(predikat)) {
          distribusi[predikat]++;
        }
      });

      setNilaiDistribusi({
        labels: ['A', 'B', 'C', 'D', 'E'],
        datasets: [{
          label: 'Jumlah Siswa',
          data: [distribusi.A, distribusi.B, distribusi.C, distribusi.D, distribusi.E],
          backgroundColor: ['#22C55E', '#3B82F6', '#FACC15', '#F59E0B', '#EF4444'],
          borderColor: ['#16A34A', '#2563EB', '#EAB308', '#D97706', '#DC2626'],
          borderWidth: 2,
        }],
      });
    } catch (e) {
      console.error('Error fetch nilai:', e);
    }
  }

  async function handleKelasChange(e) {
    const kelasId = e.target.value;
    setSelectedKelas(kelasId);
    if (kelasId && semesterAktif) {
      await fetchKehadiranData(kelasId, semesterAktif.id);
      await fetchNilaiData(kelasId, semesterAktif.id);
    }
  }

  if (loading) return (
    <div className="flex items-center justify-center h-96"><LoadingSpinner size="lg" /></div>
  );

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <PageHeader
        icon="📊"
        iconBg="from-indigo-600 to-purple-600 shadow-indigo-600/20"
        title="Dashboard Analytics"
        subtitle={semesterAktif
          ? `Statistik & laporan akademik • Semester ${semesterAktif.nama}`
          : 'Statistik & laporan akademik • Semester belum diset'}
      />

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="card p-6 bg-gradient-to-br from-blue-500 to-blue-600 text-white relative overflow-hidden">
          <div className="absolute -right-4 -top-4 w-20 h-20 rounded-full bg-white/10" />
          <div className="text-sm opacity-90 mb-2 flex items-center gap-2"><span className="text-lg">👨‍🎓</span> Total Siswa</div>
          <div className="text-3xl font-black">{stats.totalSiswa}</div>
          <div className="text-xs opacity-75 mt-2">Aktif: {stats.siswaAktif}</div>
        </div>

        <div className="card p-6 bg-gradient-to-br from-green-500 to-green-600 text-white relative overflow-hidden">
          <div className="absolute -right-4 -top-4 w-20 h-20 rounded-full bg-white/10" />
          <div className="text-sm opacity-90 mb-2 flex items-center gap-2"><span className="text-lg">🏫</span> Total Kelas</div>
          <div className="text-3xl font-black">{stats.totalKelas}</div>
          <div className="text-xs opacity-75 mt-2">Tersedia di tahun ajaran ini</div>
        </div>

        <div className="card p-6 bg-gradient-to-br from-purple-500 to-purple-600 text-white relative overflow-hidden">
          <div className="absolute -right-4 -top-4 w-20 h-20 rounded-full bg-white/10" />
          <div className="text-sm opacity-90 mb-2 flex items-center gap-2"><span className="text-lg">🗓️</span> Semester Aktif</div>
          <div className="text-2xl font-black">{semesterAktif?.nama || '-'}</div>
          <div className="text-xs opacity-75 mt-2">{semesterAktif?.tahun_ajaran?.nama || '-'}</div>
        </div>

        <div className="card p-6 bg-gradient-to-br from-orange-500 to-orange-600 text-white relative overflow-hidden">
          <div className="absolute -right-4 -top-4 w-20 h-20 rounded-full bg-white/10" />
          <div className="text-sm opacity-90 mb-2 flex items-center gap-2"><span className="text-lg">📈</span> Rata-rata Kehadiran</div>
          <div className="text-3xl font-black">
            {kehadiranData ?
              ((kehadiranData.datasets[0].data[0] / kehadiranData.datasets[0].data.reduce((a,b) => a+b, 0)) * 100).toFixed(1)
              : '-'}%
          </div>
          <div className="text-xs opacity-75 mt-2">Berdasarkan rekap absensi</div>
        </div>
      </div>

      {/* Filter Kelas */}
      <div className="card p-5 border border-slate-200 dark:border-slate-800 rounded-2xl">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center text-lg shrink-0">🔎
          </div>
          <div className="flex-1">
            <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-1">Pilih Kelas untuk Analisis</label>
            <select
              value={selectedKelas}
              onChange={handleKelasChange}
              className="input-field w-full sm:w-72"
            >
              <option value="">-- Pilih Kelas --</option>
              {kelasList.map(k => (
                <option key={k.id} value={k.id}>{k.nama}</option>
              ))}
            </select>
          </div>
          <p className="hidden lg:block text-xs text-slate-400 dark:text-slate-500 shrink-0">Kehadiran & nilai dihitung real-time</p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Kehadiran Chart */}
        <div className="card p-6 rounded-3xl shadow-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="flex items-center gap-2.5 mb-1">
            <span className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center text-lg">📊</span>
            <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">Distribusi Kehadiran</h3>
          </div>
          <p className="text-xs text-slate-400 dark:text-slate-500 mb-4">Rekap presensi siswa di kelas terpilih</p>
          {kehadiranData ? (
            <div className="h-80 flex items-center justify-center">
              <Pie data={kehadiranData} options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                  legend: {
                    position: 'bottom',
                  },
                  tooltip: {
                    callbacks: {
                      label: function(context) {
                        const label = context.label || '';
                        const value = context.parsed;
                        const total = context.dataset.data.reduce((a, b) => a + b, 0);
                        const percentage = ((value / total) * 100).toFixed(1);
                        return `${label}: ${value} (${percentage}%)`;
                      }
                    }
                  }
                },
              }} />
            </div>
          ) : (
            <EmptyState icon="📊" title="Belum ada data kehadiran" message="Pilih kelas di atas untuk melihat statistik kehadiran" />
          )}
        </div>

        {/* Nilai Distribusi Chart */}
        <div className="card p-6 rounded-3xl shadow-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="flex items-center gap-2.5 mb-1">
            <span className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center text-lg">📈</span>
            <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">Distribusi Predikat Nilai</h3>
          </div>
          <p className="text-xs text-slate-400 dark:text-slate-500 mb-4">Sebaran predikat A–E di kelas terpilih</p>
          {nilaiDistribusi ? (
            <div className="h-80">
              <Bar data={nilaiDistribusi} options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                  legend: {
                    display: false,
                  },
                },
                scales: {
                  y: {
                    beginAtZero: true,
                    ticks: {
                      stepSize: 1,
                    },
                  },
                },
              }} />
            </div>
          ) : (
            <EmptyState icon="📈" title="Belum ada data nilai" message="Pilih kelas di atas untuk melihat distribusi predikat" />
          )}
        </div>
      </div>

      {/* Info Box */}
      <div className="card p-6 border border-blue-200 dark:border-blue-900/40 bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-950/40 dark:to-indigo-950/40 rounded-2xl">
        <h3 className="font-bold text-blue-900 dark:text-blue-300 mb-3">💡 Informasi</h3>
        <ul className="text-sm text-blue-800 dark:text-blue-200 space-y-2">
          <li className="flex items-center gap-2">• Data ditampilkan untuk semester aktif: <strong>{semesterAktif?.nama || '-'}</strong></li>
          <li className="flex items-center gap-2">• Pilih kelas berbeda untuk melihat statistik per kelas</li>
          <li className="flex items-center gap-2">• Kehadiran dan nilai dihitung real-time dari database</li>
        </ul>
      </div>
    </div>
  );
}