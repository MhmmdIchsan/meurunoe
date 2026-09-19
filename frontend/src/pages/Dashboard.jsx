import { useState, useEffect } from 'react';
import { useAuth, extractRole } from '../context/AuthContext';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { kelasService } from '../services/kelasService';
import LoadingSpinner from '../components/Common/LoadingSpinner';

export default function Dashboard() {
  const { user } = useAuth();
  const role = extractRole(user);
  const navigate = useNavigate();
  const location = useLocation();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
// Redirect orang tua ke dashboard khusus mereka
    // CRITICAL: Check current path untuk avoid infinite loop
    if (role === 'orang_tua' && location.pathname === '/dashboard') {
      navigate('/orang-tua', { replace: true });
      return;
    }

    if (role === 'guru' || role === 'wali_kelas') {
      fetchWaliKelasStats();
    } else {
      setLoading(false);
    }
  }, [role, navigate, location.pathname]);

  async function fetchWaliKelasStats() {
    try {
      const kelasRes = await kelasService.getAll();
      const allKelas = Array.isArray(kelasRes.data) ? kelasRes.data : (kelasRes.data?.data || []);
      const myKelas = allKelas.find(k => k.wali_kelas?.user_id === user.id);
      
      if (myKelas) {
        const siswaRes = await kelasService.getSiswaByKelas(myKelas.id);
        const rawSiswa = siswaRes.data;
        const siswaList = Array.isArray(rawSiswa) ? rawSiswa : (rawSiswa?.siswa || []);
        
        setStats({
          kelas: myKelas,
          jumlahSiswa: siswaList.length,
        });
      }
    } catch (e) {
      console.error('Error:', e);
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
      {/* Welcome Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 p-8 sm:p-10 text-white shadow-2xl">
        <div className="absolute top-0 right-0 w-96 h-96 bg-white/10 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20" />
        <div className="relative z-10 max-w-2xl">
          <span className="px-3.5 py-1.5 rounded-full bg-white/20 text-white text-xs font-bold tracking-wider uppercase backdrop-blur-md mb-4 inline-block">
            Portal {role.toUpperCase()}
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight mb-2">
            {greeting()}, {user?.nama || 'User'}! 👋
          </h1>
          <p className="text-indigo-100 text-sm sm:text-base leading-relaxed">
            Selamat datang kembali di sistem manajemen sekolah Meurunoe. Pantau aktivitas akademik, absensi, dan penugasan secara real-time.
          </p>
        </div>
      </div>

      {/* Role-specific Dashboard */}
      {role === 'admin' && <DashboardAdmin />}
      {(role === 'guru' || role === 'wali_kelas') && <DashboardWaliKelas stats={stats} />}
      {role === 'kepala_sekolah' && <DashboardKepalaSekolah />}
      {role === 'siswa' && <DashboardSiswa />}
      {role === 'orang_tua' && <DashboardOrangTua />}

{/* Default untuk role lain */}
      {!['admin','wali_kelas','guru','kepala_sekolah','siswa','orang_tua'].includes(role) && (
        <div className="card p-12 text-center">
          <div className="text-5xl mb-4">📊</div>
          <h2 className="text-xl font-bold text-text dark:text-slate-100 mb-2">Dashboard</h2>
          <p className="text-text-light dark:text-slate-400">Selamat datang di Sistem Informasi Manajemen Sekolah</p>
        </div>
      )}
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
    { title: 'Laporan Akademik', desc: 'Analitik & rekap laporan', path: '/laporan', icon: '📈', color: 'from-indigo-500/10 to-blue-500/15 border-indigo-500/30 text-indigo-500' },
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
  if (!stats || !stats.kelas) {
    return (
      <div className="card p-12 text-center">
        <div className="text-5xl mb-4">📋</div>
        <h2 className="text-xl font-bold text-text dark:text-slate-100 mb-2">Belum Menjadi Wali Kelas</h2>
        <p className="text-text-light dark:text-slate-400">Anda belum ditugaskan sebagai wali kelas pada periode ini.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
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

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {[
          { title: 'Monitoring Kelas', path: '/wali-kelas/monitoring', icon: '📋', desc: 'Kehadiran & rekap' },
          { title: 'Input Absensi', path: '/absensi', icon: '✅', desc: 'Presensi harian' },
          { title: 'Input Nilai', path: '/nilai', icon: '📝', desc: 'Penilaian akademik' },
          { title: 'Jadwal Pelajaran', path: '/jadwal', icon: '📅', desc: 'Lihat jadwal KBM' },
        ].map((item, idx) => (
          <Link key={idx} to={item.path} className="card p-6 hover:-translate-y-1 transition-all shadow-sm hover:shadow-xl">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center text-2xl font-bold">
                {item.icon}
              </div>
              <div>
                <h4 className="font-bold text-text dark:text-slate-100 text-base">{item.title}</h4>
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
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      {[
        { title: 'Jadwal Mengajar', path: '/jadwal', icon: '📅', desc: 'Agenda KBM kelas' },
        { title: 'Input Absensi', path: '/absensi', icon: '✅', desc: 'Catat kehadiran siswa' },
        { title: 'Input Nilai', path: '/nilai', icon: '📝', desc: 'Nilai tugas & ujian' },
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

function DashboardKepalaSekolah() {
  return (
    <div className="card p-12 text-center">
      <div className="text-5xl mb-4">🏫</div>
      <h2 className="text-xl font-bold text-text dark:text-slate-100 mb-2">Dashboard Kepala Sekolah</h2>
      <p className="text-text-light dark:text-slate-400">Monitoring laporan dan analitik institusi sekolah</p>
    </div>
  );
}

function DashboardSiswa() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      {[
        { title: 'Jadwal Pelajaran', path: '/jadwal', icon: '📅', desc: 'Lihat jadwal mingguan' },
        { title: 'Nilai Saya', path: '/nilai-saya', icon: '📝', desc: 'Transparansi nilai' },
        { title: 'Unduh Rapor', path: '/rapor', icon: '📄', desc: 'Rapor digital semester' },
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

function DashboardOrangTua() {
  return (
    <div className="card p-12 text-center">
      <div className="text-5xl mb-4">👨‍👩‍👧</div>
      <h2 className="text-xl font-bold text-text dark:text-slate-100 mb-2">Portal Orang Tua</h2>
      <p className="text-text-light dark:text-slate-400">Silakan akses menu Orang Tua untuk monitoring anak</p>
    </div>
  );
}
