import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTheme } from '../context/ThemeContext';

export default function LandingPage() {
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();
  const [activeTab, setActiveTab] = useState('admin');

  const roleContent = {
    admin: {
      title: 'Administrator Sekolah',
      desc: 'Kontrol penuh manajemen data master, tahun ajaran, semester, kelas, mata pelajaran, dan hak akses pengguna dalam satu dashboard terpusat.',
      icon: '⚙️',
      badge: 'Full Control',
      features: ['Manajemen Pengguna & Role', 'Pengaturan Tahun Ajaran & Semester', 'Konfigurasi Jurusan & Kelas', 'Analytics & Laporan Komprehensif']
    },
    guru: {
      title: 'Guru & Pendidik',
      desc: 'Mudahkan kegiatan belajar mengajar dengan input nilai cepat, absensi harian siswa, penjadwalan, dan pembuatan tugas online interaktif.',
      icon: '👨‍🏫',
      badge: 'Teaching Excellence',
      features: ['Input Nilai & Komponen Penilaian', 'Presensi Harian & Mata Pelajaran', 'Manajemen Tugas & Ujian Online', 'Rekap Absensi Kelas']
    },
    siswa: {
      title: 'Siswa / Peserta Didik',
      desc: 'Akses mudah ke jadwal pelajaran, materi, pengumpulan tugas online, pengecekan nilai akademik, dan unduh rapor digital.',
      icon: '🎓',
      badge: 'Smart Learning',
      features: ['Portal Jadwal Pelajaran', 'Pengumpulan Tugas Online', 'Transparansi Nilai Akademik', 'Unduh Rapor Digital (PDF)']
    },
    ortu: {
      title: 'Orang Tua / Wali Murid',
      desc: 'Pantau perkembangan belajar anak secara real-time mulai dari kehadiran, nilai ujian, rapor, hingga pengumuman penting sekolah.',
      icon: '👨‍👩‍👧',
      badge: 'Parent Connected',
      features: ['Monitoring Nilai Anak', 'Rekap Kehadiran & Absensi', 'Broadcast Pengumuman Sekolah', 'Pantau Jadwal Belajar Anak']
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 selection:bg-indigo-500 selection:text-white overflow-x-hidden transition-colors duration-300">
      {/* Ambient background glow */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[1000px] h-[500px] bg-gradient-to-tr from-indigo-600/10 via-purple-600/10 to-pink-500/5 dark:from-indigo-600/20 dark:via-purple-600/20 dark:to-pink-500/10 blur-[140px] pointer-events-none -z-10 rounded-full" />

      {/* Navbar */}
      <nav className="sticky top-0 z-50 backdrop-blur-xl bg-white/80 dark:bg-slate-950/80 border-b border-slate-200 dark:border-slate-800/60 transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
          <div className="flex items-center gap-3 cursor-pointer" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-indigo-600 to-pink-500 flex items-center justify-center shadow-lg shadow-indigo-500/30 text-2xl font-black text-white">
              M
            </div>
            <div>
              <span className="text-2xl font-black tracking-tight bg-gradient-to-r from-indigo-600 to-pink-600 dark:from-white dark:via-slate-200 dark:to-indigo-300 bg-clip-text text-transparent">
                Meurunoe
              </span>
              <span className="block text-[10px] tracking-widest text-indigo-600 dark:text-indigo-400 font-bold uppercase">
                SIM Sekolah Modern
              </span>
            </div>
          </div>

          <div className="hidden md:flex items-center gap-8 text-sm font-semibold text-slate-600 dark:text-slate-300">
            <a href="#fitur" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">Fitur Utama</a>
            <a href="#peran" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">Portal Pengguna</a>
            <a href="#mobile" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors flex items-center gap-1.5">
              <span>📱</span> Mobile App
              <span className="bg-indigo-500/10 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-300 text-[10px] px-2 py-0.5 rounded-full border border-indigo-500/30 font-bold">Segera</span>
            </a>
          </div>

          <div className="flex items-center gap-4">
            <button
              onClick={toggleTheme}
              className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-800 dark:text-yellow-400 border border-slate-200 dark:border-slate-800 flex items-center justify-center transition-colors shadow-sm"
              title="Toggle Theme"
            >
              {theme === 'dark' ? '🌞' : '🌙'}
            </button>
            <button
              onClick={() => navigate('/login')}
              className="px-5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-800 font-bold text-sm transition-all shadow-sm hidden sm:block"
            >
              Masuk
            </button>
            <button
              onClick={() => navigate('/login')}
              className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 via-indigo-500 to-pink-600 hover:from-indigo-500 hover:to-pink-500 text-white font-bold text-sm shadow-lg shadow-indigo-600/30 hover:shadow-indigo-600/50 hover:scale-[1.02] active:scale-[0.98] transition-all duration-300"
            >
              Buka Portal 🚀
            </button>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="relative pt-20 pb-32 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto text-center">
        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-600 dark:text-indigo-300 text-xs sm:text-sm font-bold mb-8 animate-pulse shadow-sm">
          <span className="w-2 h-2 rounded-full bg-indigo-500 animate-ping" />
          Transformasi Digital Pendidikan Indonesia &bull; Web & Android Ready
        </div>

        <h1 className="text-4xl sm:text-6xl lg:text-7xl font-extrabold tracking-tight text-slate-900 dark:text-white max-w-5xl mx-auto leading-[1.1] mb-8">
          Manajemen Sekolah Lebih <span className="bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 dark:from-indigo-400 dark:via-purple-400 dark:to-pink-400 bg-clip-text text-transparent">Cerdas, Cepat, & Terintegrasi</span>
        </h1>

        <p className="text-lg sm:text-xl text-slate-600 dark:text-slate-400 max-w-3xl mx-auto mb-12 font-normal leading-relaxed">
          Meurunoe menghadirkan ekosistem digital terpadu untuk administrasi akademik, presensi real-time, penilaian rapor transparan, e-learning tugas online, hingga portal khusus orang tua.
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-20">
          <button
            onClick={() => navigate('/login')}
            className="w-full sm:w-auto px-8 py-4 rounded-2xl bg-gradient-to-r from-indigo-600 via-indigo-500 to-pink-600 hover:from-indigo-500 hover:to-pink-500 text-white font-bold text-base shadow-xl shadow-indigo-600/30 hover:shadow-indigo-600/50 hover:-translate-y-0.5 active:translate-y-0 transition-all duration-300 flex items-center justify-center gap-3"
          >
            <span>Masuk ke Portal Akademik</span>
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M13 7l5 5m0 0l-5 5m5-5H6" />
            </svg>
          </button>
          <a
            href="#fitur"
            className="w-full sm:w-auto px-8 py-4 rounded-2xl bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-800 font-bold text-base transition-all shadow-sm flex items-center justify-center gap-2"
          >
            <span>Jelajahi Fitur Unggulan</span>
            <span>✨</span>
          </a>
        </div>

        {/* Floating Mockup / Dashboard Preview Card */}
        <div className="relative mx-auto max-w-5xl rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl shadow-indigo-500/10 backdrop-blur-xl overflow-hidden text-left transition-colors">
          <div className="px-6 py-3.5 bg-slate-100 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-rose-500 shadow-sm" />
              <div className="w-3 h-3 rounded-full bg-amber-500 shadow-sm" />
              <div className="w-3 h-3 rounded-full bg-emerald-500 shadow-sm" />
              <span className="ml-3 text-xs font-mono text-slate-500 dark:text-slate-400">meurunoe.app / dashboard</span>
            </div>
            <div className="hidden sm:flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-mono">
              <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block animate-pulse"></span>
              Secure Connection
            </div>
          </div>

          <div className="p-6 sm:p-8 bg-slate-50 dark:bg-slate-950">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
              <div className="p-4 rounded-2xl bg-indigo-500/10 border border-indigo-500/20">
                <p className="text-xs text-indigo-600 dark:text-indigo-300 font-bold mb-1">Total Siswa Aktif</p>
                <h4 className="text-2xl font-extrabold text-slate-900 dark:text-white">1,420</h4>
                <span className="text-xs text-emerald-600 dark:text-emerald-400 font-bold">↑ 12% semester ini</span>
              </div>
              <div className="p-4 rounded-2xl bg-purple-500/10 border border-purple-500/20">
                <p className="text-xs text-purple-600 dark:text-purple-300 font-bold mb-1">Kehadiran Hari Ini</p>
                <h4 className="text-2xl font-extrabold text-slate-900 dark:text-white">98.4%</h4>
                <span className="text-xs text-emerald-600 dark:text-emerald-400 font-bold">Sangat Baik</span>
              </div>
              <div className="p-4 rounded-2xl bg-pink-500/10 border border-pink-500/20">
                <p className="text-xs text-pink-600 dark:text-pink-300 font-bold mb-1">Guru & Staf</p>
                <h4 className="text-2xl font-extrabold text-slate-900 dark:text-white">84</h4>
                <span className="text-xs text-indigo-600 dark:text-indigo-300 font-bold">100% Bersertifikasi</span>
              </div>
              <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20">
                <p className="text-xs text-emerald-600 dark:text-emerald-300 font-bold mb-1">Tugas & Ujian Online</p>
                <h4 className="text-2xl font-extrabold text-slate-900 dark:text-white">32 Aktif</h4>
                <span className="text-xs text-emerald-600 dark:text-emerald-400 font-bold">Real-time sync</span>
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-sm">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-xl font-bold text-white shadow-md">
                  📢
                </div>
                <div>
                  <h5 className="font-bold text-slate-900 dark:text-white text-sm sm:text-base">Pengumuman Broadcast Terbaru</h5>
                  <p className="text-xs text-slate-600 dark:text-slate-400">Jadwal Ujian Tengah Semester (UTS) Semester Ganjil 2026/2027 resmi dirilis.</p>
                </div>
              </div>
              <span className="px-3 py-1.5 rounded-xl bg-indigo-500/10 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-300 text-xs font-bold border border-indigo-500/30 whitespace-nowrap">
                Publik &bull; Semua Role
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Section */}
      <section id="fitur" className="py-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <div className="text-center max-w-3xl mx-auto mb-20">
          <h2 className="text-xs uppercase tracking-widest text-indigo-600 dark:text-indigo-400 font-extrabold mb-3">Fitur Unggulan</h2>
          <h3 className="text-3xl sm:text-5xl font-extrabold text-slate-900 dark:text-white tracking-tight mb-6">
            Dirancang untuk Efisiensi Maksimal Sekolah Anda
          </h3>
          <p className="text-slate-600 dark:text-slate-400 text-base sm:text-lg">
            Semua modul esensial sekolah terkumpul dalam satu platform modern yang aman, cepat, dan mudah digunakan.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {[
            {
              icon: '📚',
              title: 'Akademik & Rapor Digital',
              desc: 'Kelola tahun ajaran, semester, mata pelajaran, hingga input nilai dan ekspor rapor instan ke format PDF dan Excel.',
              gradient: 'from-blue-500/10 to-indigo-500/15',
              border: 'border-blue-500/30'
            },
            {
              icon: '📢',
              title: 'Pengumuman & Broadcast',
              desc: 'Sebarkan informasi penting sekolah secara instan kepada guru, siswa, atau orang tua dengan target role yang spesifik.',
              gradient: 'from-purple-500/10 to-pink-500/15',
              border: 'border-purple-500/30'
            },
            {
              icon: '📝',
              title: 'Tugas & Ujian Online',
              desc: 'E-learning modern bagi guru untuk memberikan tugas, menetapkan deadline, dan menilai hasil kerja siswa secara online.',
              gradient: 'from-indigo-500/10 to-purple-500/15',
              border: 'border-indigo-500/30'
            },
            {
              icon: '👨‍👩‍👧',
              title: 'Portal Khusus Orang Tua',
              desc: 'Orang tua dapat memantau kehadiran anak, nilai ujian, rapor, dan jadwal pelajaran secara real-time dari mana saja.',
              gradient: 'from-emerald-500/10 to-teal-500/15',
              border: 'border-emerald-500/30'
            },
            {
              icon: '📊',
              title: 'Monitoring Kelas & Absensi',
              desc: 'Wali kelas dapat memantau rekapitulasi kehadiran siswa dan aktivitas kelas dengan analitik statistik yang akurat.',
              gradient: 'from-amber-500/10 to-orange-500/15',
              border: 'border-amber-500/30'
            },
            {
              icon: '🔒',
              title: 'Keamanan & Multi-Role',
              desc: 'Autentikasi berbasis JWT dengan pembatasan hak akses ketat (Admin, Guru, Siswa, Orang Tua) yang aman dan andal.',
              gradient: 'from-rose-500/10 to-pink-500/15',
              border: 'border-rose-500/30'
            }
          ].map((feat, idx) => (
            <div
              key={idx}
              className={`p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-500/60 hover:-translate-y-1.5 transition-all duration-300 shadow-xl group relative overflow-hidden`}
            >
              <div className={`absolute inset-0 bg-gradient-to-br ${feat.gradient} opacity-50 pointer-events-none`} />
              <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700/80 flex items-center justify-center text-3xl mb-6 shadow-inner group-hover:scale-110 transition-transform duration-300">
                {feat.icon}
              </div>
              <h4 className="text-xl font-bold text-slate-900 dark:text-white mb-3 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                {feat.title}
              </h4>
              <p className="text-slate-600 dark:text-slate-400 text-sm leading-relaxed">
                {feat.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Role Showcase Section */}
      <section id="peran" className="py-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-t border-slate-200 dark:border-slate-800/80">
        <div className="text-center max-w-3xl mx-auto mb-16">
          <h2 className="text-xs uppercase tracking-widest text-indigo-600 dark:text-indigo-400 font-extrabold mb-3">Portal Pengguna</h2>
          <h3 className="text-3xl sm:text-5xl font-extrabold text-slate-900 dark:text-white tracking-tight mb-6">
            Solusi Terpadu untuk Setiap Peran di Sekolah
          </h3>
          <p className="text-slate-600 dark:text-slate-400 text-base">
            Pilih peran di bawah ini untuk melihat bagaimana Meurunoe mempermudah tugas sehari-hari Anda.
          </p>
        </div>

        {/* Tab Buttons */}
        <div className="flex flex-wrap items-center justify-center gap-3 mb-12">
          {[
            { id: 'admin', label: '⚙️ Administrator' },
            { id: 'guru', label: '👨‍🏫 Guru & Wali Kelas' },
            { id: 'siswa', label: '🎓 Siswa' },
            { id: 'ortu', label: '👨‍👩‍👧 Orang Tua' }
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-6 py-3 rounded-2xl font-bold text-sm transition-all duration-300 ${
                activeTab === tab.id
                  ? 'bg-gradient-to-r from-indigo-600 to-pink-600 text-white shadow-lg shadow-indigo-600/30 scale-105'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-800 shadow-sm'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab Content Card */}
        <div className="max-w-4xl mx-auto rounded-3xl bg-white dark:bg-gradient-to-br dark:from-slate-900 dark:to-slate-950 border border-slate-200 dark:border-slate-800 p-8 sm:p-12 shadow-2xl relative overflow-hidden transition-colors">
          <div className="absolute top-0 right-0 w-96 h-96 bg-indigo-500/10 blur-[100px] pointer-events-none rounded-full" />
          
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 mb-8">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-2xl bg-indigo-500/10 dark:bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center text-4xl">
                {roleContent[activeTab].icon}
              </div>
              <div>
                <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-widest px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20">
                  {roleContent[activeTab].badge}
                </span>
                <h4 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white mt-2">
                  {roleContent[activeTab].title}
                </h4>
              </div>
            </div>
            <button
              onClick={() => navigate('/login')}
              className="px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-sm shadow-lg shadow-indigo-600/30 transition-all duration-300"
            >
              Login sebagai {activeTab.toUpperCase()} &rarr;
            </button>
          </div>

          <p className="text-slate-700 dark:text-slate-300 text-base sm:text-lg mb-8 leading-relaxed">
            {roleContent[activeTab].desc}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {roleContent[activeTab].features.map((feat, idx) => (
              <div key={idx} className="flex items-center gap-3 p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800/80">
                <div className="w-6 h-6 rounded-full bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center text-xs font-bold">
                  ✓
                </div>
                <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">{feat}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Mobile App Teaser Section */}
      <section id="mobile" className="py-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <div className="rounded-3xl bg-gradient-to-r from-indigo-900/10 via-purple-900/10 to-pink-900/10 dark:from-indigo-900/40 dark:via-purple-900/40 dark:to-pink-900/40 border border-indigo-500/30 p-8 sm:p-16 text-center relative overflow-hidden shadow-2xl">
          <div className="absolute inset-0 bg-white/60 dark:bg-slate-950/60 backdrop-blur-xl pointer-events-none" />
          <div className="relative z-10 max-w-3xl mx-auto">
            <span className="px-4 py-1.5 rounded-full bg-pink-500/20 border border-pink-500/30 text-pink-600 dark:text-pink-300 text-xs font-bold uppercase tracking-widest mb-6 inline-block">
              📱 Android App Coming Soon
            </span>
            <h3 className="text-3xl sm:text-5xl font-extrabold text-slate-900 dark:text-white tracking-tight mb-6">
              Akses Meurunoe Kapan Saja, Di Mana Saja
            </h3>
            <p className="text-slate-600 dark:text-slate-300 text-base sm:text-lg mb-8 leading-relaxed">
              Selain berbasis web responsif, aplikasi mobile Android resmi Meurunoe sedang dalam tahap pengembangan untuk memberikan notifikasi push instan bagi guru, siswa, dan orang tua.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-4">
              <button
                disabled
                className="px-6 py-3.5 rounded-2xl bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-bold text-sm border border-slate-300 dark:border-slate-700 cursor-not-allowed flex items-center gap-2"
              >
                <span>🤖</span> Google Play (Segera)
              </button>
              <button
                onClick={() => navigate('/login')}
                className="px-6 py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-sm shadow-lg shadow-indigo-600/30 transition-all duration-300"
              >
                Gunakan Versi Web Sekarang 🚀
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800/80 bg-white dark:bg-slate-950 py-12 px-4 sm:px-6 lg:px-8 text-center text-slate-500 text-sm transition-colors">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-indigo-600 flex items-center justify-center font-bold text-white text-sm shadow-md">
              M
            </div>
            <span className="font-extrabold text-slate-800 dark:text-slate-300 text-lg">Meurunoe</span>
          </div>
          <p>&copy; {new Date().getFullYear()} Meurunoe SIM Sekolah. All rights reserved.</p>
          <div className="flex items-center gap-6">
            <button onClick={() => navigate('/login')} className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">Login Portal</button>
            <a href="#fitur" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">Fitur</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
