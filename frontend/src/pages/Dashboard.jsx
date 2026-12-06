import { useState, useEffect } from 'react';
import { useAuth, extractRole } from '../context/AuthContext';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { kelasService } from '../services/kelasService';
import { siswaService } from '../services/siswaService';
import { guruService } from '../services/guruService';
import LoadingSpinner from '../components/Common/LoadingSpinner';

export default function Dashboard() {
  const { user } = useAuth();
  const role = extractRole(user);
  const navigate = useNavigate();
  const location = useLocation();
  const [stats, setStats] = useState(null);
  const [schoolStats, setSchoolStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (role === 'orang_tua' && location.pathname === '/dashboard') {
      navigate('/orang-tua', { replace: true });
      return;
    }

    if (role === 'wali_kelas') {
      fetchWaliKelasStats();
    } else if (role === 'kepala_sekolah') {
      fetchKepalaSekolahStats();
    } else {
      setLoading(false);
    }
  }, [role, navigate, location.pathname]);

  async function fetchWaliKelasStats() {
    try {
      const kelasRes = await kelasService.getAll();
      const allKelas = Array.isArray(kelasRes.data) ? kelasRes.data : (kelasRes.data?.data || []);
      const myKelas = allKelas.find(k => k.wali_kelas?.user_id === user?.id);

      if (myKelas) {
        const siswaRes = await kelasService.getSiswaByKelas(myKelas.id);
        const siswaList = Array.isArray(siswaRes.data) ? siswaRes.data : (siswaRes.data?.siswa || []);
        setStats({ kelas: myKelas, jumlahSiswa: siswaList.length });
      }
    } catch {
      setStats(null);
    } finally {
      setLoading(false);
    }
  }

  async function fetchKepalaSekolahStats() {
    try {
      const [siswaRes, guruRes, kelasRes] = await Promise.all([
        siswaService.getAll({ page: 1, limit: 1 }).catch(() => ({ pagination: { total: 0 } })),
        guruService.getAll({ page: 1, limit: 1 }).catch(() => ({ pagination: { total: 0 } })),
        kelasService.getAll().catch(() => ({ data: [] })),
      ]);
      const kelas = Array.isArray(kelasRes.data) ? kelasRes.data : [];
      setSchoolStats({
        totalSiswa: siswaRes.pagination?.total ?? 0,
        totalGuru: guruRes.pagination?.total ?? 0,
        totalKelas: kelas.length,
      });
    } finally {
      setLoading(false);
    }
  }

  const greeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Selamat Pagi';
    if (hour < 15) return 'Selamat Siang';
    if (hour < 18) return 'Selamat Sore';
    return 'Selamat Malam';
  };

  if (loading) {
    return <div className="flex items-center justify-center h-96"><LoadingSpinner size="lg" /></div>;
  }

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 p-8 sm:p-10 text-white shadow-2xl">
        <div className="absolute top-0 right-0 w-96 h-96 bg-white/10 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20" />
        <div className="relative z-10 max-w-2xl">
          <span className="px-3.5 py-1.5 rounded-full bg-white/20 text-white text-xs font-bold tracking-wider uppercase backdrop-blur-md mb-4 inline-block">
            Portal {role.replace(/_/g, ' ').toUpperCase()}
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight mb-2">
            {greeting()}, {user?.nama || 'User'}! 👋
          </h1>
          <p className="text-indigo-100 text-sm sm:text-base leading-relaxed">
            Selamat datang kembali di sistem manajemen sekolah Meurunoe. Pantau aktivitas akademik, absensi, nilai, dan e-learning secara terpusat.
          </p>
        </div>
      </div>

      {role === 'admin' && <DashboardAdmin />}
      {role === 'wali_kelas' && <DashboardWaliKelas stats={stats} />}
      {role === 'guru' && <DashboardGuru />}
      {role === 'kepala_sekolah' && <DashboardKepalaSekolah stats={schoolStats} />}
      {role === 'siswa' && <DashboardSiswa />}
      {role === 'orang_tua' && <DashboardOrangTuaFallback />}
    </div>
  );
}

function DashboardAdmin() {
  const cards = [
    { title: 'Manajemen User', desc: 'Kelola akun & hak akses', path: '/users', icon: '👥', color: 'from-blue-500/10 to-indigo-500/15 border-blue-500/30 text-blue-500' },
    { title: 'Data Siswa', desc: 'Daftar siswa & mutasi', path: '/siswa', icon: '🎓', color: 'from-emerald-500/10 to-teal-500/15 border-emerald-500/30 text-emerald-500' },
    { title: 'Data Guru', desc: 'Daftar pendidik & staf', path: '/guru', icon: '👨‍🏫', color: 'from-purple-500/10 to-pink-500/15 border-purple-500/30 text-purple-500' },
    { title: 'Data Kelas', desc: 'Struktur kelas & wali kelas', path: '/kelas', icon: '🏫', color: 'from-amber-500/10 to-orange-500/15 border-amber-500/30 text-amber-500' },
    { title: 'Jadwal Pelajaran', desc: 'Atur jadwal KBM sekolah', path: '/jadwal', icon: '📅', color: 'from-rose-500/10 to-pink-500/15 border-rose-500/30 text-rose-500' },
    { title: 'Analytics & Laporan', desc: 'Statistik & export Excel', path: '/analytics', icon: '📊', color: 'from-indigo-500/10 to-blue-500/15 border-indigo-500/30 text-indigo-500' },
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {cards.map((c, idx) => (
        <Link
          key={idx}
          to={c.path}
          className={`card p-6 border hover:-translate-y-1 transition-all duration-300 shadow-sm hover:shadow-xl group relative overflow-hidden bg-gradient-to-br ${c.color}`}
        >
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-white dark:bg-slate-900 border border-border dark:border-slate-800 flex items-center justify-center text-3xl shadow-inner group-hover:scale-110 transition-transform">
              {c.icon}
            </div>
            <div>
              <h3 className="text-lg font-bold text-text dark:text-slate-100 group-hover:text-primary dark:group-hover:text-indigo-400 transition-colors">
                {c.title}
              </h3>
              <p className="text-xs text-text-light dark:text-slate-400 mt-0.5">{c.desc}</p>
            </div>
          </div>
        </Link>
      ))}
    </div>
  );
}

function DashboardWaliKelas({ stats }) {
  return (
    <div className="space-y-6">
      {stats?.kelas ? (
        <div className="card p-8 bg-gradient-to-r from-indigo-600/10 via-purple-600/10 to-pink-600/10 border-indigo-500/20">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">Kelas Binaan</span>
              <h2 className="text-3xl font-extrabold text-text dark:text-slate-100 mt-1">Kelas {stats.kelas.nama}</h2>
              <p className="text-text-light dark:text-slate-400 mt-1">
                {stats.kelas.jurusan?.nama} &bull; Tingkat {stats.kelas.tingkat}
              </p>
            </div>
            <div className="px-6 py-4 rounded-2xl bg-white dark:bg-slate-900 border border-border dark:border-slate-800 text-center shadow-sm">
              <div className="text-3xl font-black text-indigo-600 dark:text-indigo-400">{stats.jumlahSiswa}</div>
              <div className="text-xs font-bold text-text-light dark:text-slate-400 uppercase tracking-wider">Total Siswa</div>
            </div>
          </div>
        </div>
      ) : (
        <div className="card p-8 text-center">
          <div className="text-4xl mb-2">📋</div>
          <p className="text-sm text-slate-500 dark:text-slate-400">Belum ada kelas binaan yang terhubung pada periode ini.</p>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          { title: 'Monitoring Kelas', path: '/wali-kelas/monitoring', icon: '📋', desc: 'Kehadiran & rekap' },
          { title: 'Input Absensi', path: '/absensi', icon: '✅', desc: 'Presensi harian' },
          { title: 'Input Nilai', path: '/nilai', icon: '📝', desc: 'Penilaian akademik' },
          { title: 'Rapor Kelas', path: '/rapor', icon: '📄', desc: 'Generate rapor PDF' },
          { title: 'E-Learning', path: '/elearning', icon: '📚', desc: 'Materi, quiz & tugas' },
        ].map((item, idx) => (
          <Link key={idx} to={item.path} className="card p-5 hover:-translate-y-1 transition-all shadow-sm hover:shadow-xl">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center text-2xl">
                {item.icon}
              </div>
              <div>
                <h4 className="font-bold text-text dark:text-slate-100 text-sm">{item.title}</h4>
                <p className="text-xs text-text-light dark:text-slate-400">{item.desc}</p>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}

function DashboardGuru() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
      {[
        { title: 'Jadwal Mengajar', path: '/jadwal', icon: '📅', desc: 'Agenda KBM kelas' },
        { title: 'Input Absensi', path: '/absensi', icon: '✅', desc: 'Catat kehadiran siswa' },
        { title: 'Input Nilai', path: '/nilai', icon: '📝', desc: 'Nilai harian, UTS & UAS' },
        { title: 'E-Learning', path: '/elearning', icon: '📚', desc: 'Pertemuan, materi, quiz & tugas' },
      ].map((item, idx) => (
        <Link key={idx} to={item.path} className="card p-6 hover:-translate-y-1 transition-all shadow-sm hover:shadow-xl">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center text-3xl">
              {item.icon}
            </div>
            <div>
              <h3 className="text-lg font-bold text-text dark:text-slate-100">{item.title}</h3>
              <p className="text-xs text-text-light dark:text-slate-400 mt-0.5">{item.desc}</p>
            </div>
          </div>
        </Link>
      ))}
    </div>
  );
}

function DashboardKepalaSekolah({ stats }) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="card p-6 bg-gradient-to-br from-blue-500 to-indigo-600 text-white">
          <p className="text-xs font-bold uppercase opacity-80">Total Siswa</p>
          <p className="text-4xl font-black mt-2">{stats?.totalSiswa ?? 0}</p>
        </div>
        <div className="card p-6 bg-gradient-to-br from-purple-500 to-pink-600 text-white">
          <p className="text-xs font-bold uppercase opacity-80">Total Guru</p>
          <p className="text-4xl font-black mt-2">{stats?.totalGuru ?? 0}</p>
        </div>
        <div className="card p-6 bg-gradient-to-br from-emerald-500 to-teal-600 text-white">
          <p className="text-xs font-bold uppercase opacity-80">Total Kelas</p>
          <p className="text-4xl font-black mt-2">{stats?.totalKelas ?? 0}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { title: 'Dashboard Analytics', path: '/analytics', icon: '📊', desc: 'Statistik kehadiran & nilai' },
          { title: 'Laporan Akademik', path: '/laporan', icon: '📈', desc: 'Export laporan Excel' },
          { title: 'Rapor Siswa', path: '/rapor', icon: '📄', desc: 'Pantau rapor diterbitkan' },
          { title: 'Jadwal Sekolah', path: '/jadwal', icon: '📅', desc: 'Pantau jadwal semua kelas' },
        ].map((item, idx) => (
          <Link key={idx} to={item.path} className="card p-6 hover:-translate-y-1 transition-all shadow-sm hover:shadow-xl">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center text-2xl">
                {item.icon}
              </div>
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white">{item.title}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{item.desc}</p>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}

function DashboardSiswa() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
      {[
        { title: 'Jadwal Pelajaran', path: '/jadwal', icon: '📅', desc: 'Lihat jadwal mingguan' },
        { title: 'Nilai Saya', path: '/nilai-saya', icon: '📊', desc: 'Transparansi nilai semester' },
        { title: 'E-Learning', path: '/elearning', icon: '📚', desc: 'Materi, quiz & tugas' },
        { title: 'Rapor Saya', path: '/rapor', icon: '📄', desc: 'Unduh rapor resmi PDF' },
      ].map((item, idx) => (
        <Link key={idx} to={item.path} className="card p-6 hover:-translate-y-1 transition-all shadow-sm hover:shadow-xl">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center text-3xl">
              {item.icon}
            </div>
            <div>
              <h3 className="text-lg font-bold text-text dark:text-slate-100">{item.title}</h3>
              <p className="text-xs text-text-light dark:text-slate-400 mt-0.5">{item.desc}</p>
            </div>
          </div>
        </Link>
      ))}
    </div>
  );
}

function DashboardOrangTuaFallback() {
  return (
    <div className="card p-12 text-center">
      <div className="text-5xl mb-4">👨‍👩‍👧</div>
      <h2 className="text-xl font-bold text-text dark:text-slate-100 mb-2">Portal Orang Tua</h2>
      <p className="text-text-light dark:text-slate-400 mb-4">Pantau nilai, kehadiran, jadwal, dan rapor anak Anda.</p>
      <Link to="/orang-tua" className="btn-primary inline-block">Buka Dashboard Orang Tua →</Link>
    </div>
  );
}
