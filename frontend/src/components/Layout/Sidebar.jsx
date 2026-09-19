import { Link, useLocation } from 'react-router-dom';
import { useAuth, extractRole } from '../../context/AuthContext';

const ALL_MENU = [
  { title: 'Dashboard',      path: '/dashboard',    icon: '📊',
    roles: ['admin','kepala_sekolah','guru','wali_kelas','siswa','orang_tua'] },
  { title: 'E-Learning',    path: '/elearning',   icon: '📚',
    roles: ['admin','guru','wali_kelas','siswa'] },
  { title: 'Manajemen User', path: '/users',         icon: '👥',  roles: ['admin'] },
  
  // Guru & Wali Kelas — akan tampil sesuai data (kosong jika belum ditugaskan)
  { title: 'Monitoring Kelas', path: '/wali-kelas/monitoring', icon: '📋',
    roles: ['guru','wali_kelas'] },
  
  { title: 'Data Siswa',     path: '/siswa',         icon: '🎓',
    roles: ['admin','kepala_sekolah','guru','wali_kelas'] },
  { title: 'Data Guru',      path: '/guru',          icon: '👨‍🏫',
    roles: ['admin','kepala_sekolah'] },
  { title: 'Data Orang Tua', path: '/orang-tua-list', icon: '👨‍👩‍👧',
    roles: ['admin'] },
  { title: 'Data Kelas',     path: '/kelas',         icon: '🏫',
    roles: ['admin','kepala_sekolah','guru','wali_kelas'] },
  { title: 'Jurusan',       path: '/jurusan',      icon: '🏛️',  roles: ['admin'] },
  { title: 'Mata Pelajaran', path: '/mapel',         icon: '📚',  roles: ['admin'] },
  { title: 'Tahun Ajaran',   path: '/tahun-ajaran',  icon: '🗓️',  roles: ['admin'] },
  { title: 'Jadwal Pelajaran', path: '/jadwal',      icon: '📅',
roles: ['admin','kepala_sekolah','guru','wali_kelas','siswa'] },
  { title: 'Absensi',        path: '/absensi',       icon: '✅',
    roles: ['admin','guru','wali_kelas'] },
  { title: 'Penilaian',      path: '/nilai',         icon: '📝',
    roles: ['admin','guru','wali_kelas'] },
  { title: 'Nilai Anak',     path: '/nilai-anak',    icon: '📊',
    roles: ['orang_tua'] },
  { title: 'Jadwal Anak',    path: '/jadwal-anak',   icon: '📅',
    roles: ['orang_tua'] },
  { title: 'Rapor',          path: '/rapor',         icon: '📄',
roles: ['admin','kepala_sekolah','guru','wali_kelas'] },
  { title: 'Rapor Anak',     path: '/rapor-anak',    icon: '📋',
    roles: ['orang_tua'] },
  { title: 'Laporan',        path: '/laporan',       icon: '📈',
    roles: ['admin','kepala_sekolah'] },
];

export default function Sidebar() {
  const location = useLocation();
  const { user } = useAuth();
  const role = extractRole(user);

  const menu = ALL_MENU.filter(item =>
    item.roles.some(r => role === r || role.includes(r) || r.includes(role))
  );

  const adjustedMenu = menu.map(item => {
    if (item.path === '/nilai' && (role === 'siswa' || role === 'orang_tua')) {
      return { ...item, path: '/nilai-saya', title: 'Nilai Saya' };
    }
    return item;
  });

  const isActive = (path) =>
    location.pathname === path || location.pathname.startsWith(path + '/');

  const roleLabel = (() => {
    const r = user?.role;
    if (!r) return '-';
    return (typeof r === 'string') ? r : (r.nama_role || r.nama || r.name || '-');
  })();

  const nama = user?.nama || user?.email || '-';
  const initials = (nama === '-' ? 'U' : nama)
    .split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();

  return (
    <aside className="w-72 shrink-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 min-h-screen h-screen sticky top-0 flex flex-col transition-colors duration-200 overflow-hidden">
      {/* Brand */}
      <div className="px-5 pt-6 pb-5 flex items-center gap-3">
        <div className="relative shrink-0">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-indigo-600 via-purple-600 to-pink-500 flex items-center justify-center text-white text-xl shadow-lg shadow-indigo-600/30">
            🎓
          </div>
          <span className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-emerald-500 border-2 border-white dark:border-slate-900" />
        </div>
        <div className="min-w-0">
          <h1 className="text-xl font-black bg-gradient-to-r from-indigo-600 to-pink-500 bg-clip-text text-transparent leading-tight">
            Meurunoe
          </h1>
          <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-400 dark:text-slate-500 mt-0.5">
            SIM Sekolah
          </p>
        </div>
      </div>

      {/* User Card */}
      <div className="px-5 pb-5">
        <div className="relative p-4 rounded-2xl bg-gradient-to-br from-indigo-600 to-purple-600 text-white shadow-lg shadow-indigo-600/20 overflow-hidden">
          <div className="absolute -top-8 -right-8 w-24 h-24 bg-white/10 rounded-full" />
          <div className="absolute -bottom-10 -left-6 w-28 h-28 bg-white/5 rounded-full" />
          <div className="relative flex items-center gap-3">
            <div className="relative shrink-0">
              <div className="w-11 h-11 rounded-full bg-white/20 border-2 border-white/40 backdrop-blur flex items-center justify-center text-white font-black">
                {initials}
              </div>
              <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-400 border-2 border-indigo-600" />
            </div>
            <div className="min-w-0">
              <p className="font-bold truncate text-sm">{nama}</p>
              <p className="text-[11px] text-white/80 truncate capitalize">{roleLabel}</p>
            </div>
          </div>
          <div className="relative mt-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/15 text-[11px] font-semibold">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-300 animate-pulse" />
            Online
          </div>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-4 pb-4 overflow-y-auto">
        <p className="px-2 pb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400 dark:text-slate-500">
          Menu Navigasi
        </p>
        <ul className="space-y-1.5">
          {adjustedMenu.map(item => {
            const active = isActive(item.path);
            return (
              <li key={item.path}>
                <Link
                  to={item.path}
                  className={`group relative flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 overflow-hidden ${
                    active
                      ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-md shadow-indigo-600/20'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-indigo-50/60 dark:hover:bg-slate-800 hover:text-indigo-700 dark:hover:text-white'
                  }`}
                >
                  {active && (
                    <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 rounded-r-full bg-white" />
                  )}
                  <span className={`w-8 h-8 shrink-0 rounded-lg flex items-center justify-center text-base transition-colors ${
                    active
                      ? 'bg-white/20'
                      : 'bg-slate-100 dark:bg-slate-800 group-hover:bg-indigo-100 dark:group-hover:bg-slate-700'
                  }`}>
                    {item.icon}
                  </span>
                  <span className="truncate">{item.title}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Footer */}
      <div className="px-5 py-3 border-t border-slate-100 dark:border-slate-800">
        <p className="text-[10px] text-center font-semibold uppercase tracking-widest text-slate-400 dark:text-slate-600">
          Meurunoe v1.0
        </p>
      </div>
    </aside>
  );
}
