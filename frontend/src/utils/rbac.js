export const extractRole = (user) => {
  if (!user) return '';
  const r = user.role;
  if (!r) return '';
  const raw = typeof r === 'string' ? r : (r.nama_role || r.nama || r.name || '');
  return raw.toLowerCase().trim();
};

export const ALL_MENU = [
  { title: 'Dashboard',        path: '/dashboard',             icon: '📊', roles: ['admin', 'kepala_sekolah', 'guru', 'wali_kelas', 'siswa', 'orang_tua'] },
  { title: 'Analytics',        path: '/analytics',             icon: '📉', roles: ['admin', 'kepala_sekolah'] },
  { title: 'E-Learning',       path: '/elearning',             icon: '📚', roles: ['admin', 'guru', 'wali_kelas', 'siswa'] },
  { title: 'Manajemen User',   path: '/users',                 icon: '👥', roles: ['admin'] },
  { title: 'Monitoring Kelas', path: '/wali-kelas/monitoring', icon: '📋', roles: ['guru', 'wali_kelas'] },
  { title: 'Data Siswa',       path: '/siswa',                 icon: '🎓', roles: ['admin', 'kepala_sekolah', 'guru', 'wali_kelas'] },
  { title: 'Data Guru',        path: '/guru',                  icon: '👨‍🏫', roles: ['admin', 'kepala_sekolah'] },
  { title: 'Data Orang Tua',   path: '/orang-tua-list',        icon: '👨‍👩‍👧', roles: ['admin'] },
  { title: 'Data Kelas',       path: '/kelas',                 icon: '🏫', roles: ['admin', 'kepala_sekolah', 'guru', 'wali_kelas'] },
  { title: 'Jurusan',          path: '/jurusan',               icon: '🏛️', roles: ['admin'] },
  { title: 'Mata Pelajaran',   path: '/mapel',                 icon: '📖', roles: ['admin'] },
  { title: 'Tahun Ajaran',     path: '/tahun-ajaran',          icon: '🗓️', roles: ['admin'] },
  { title: 'Jadwal Pelajaran', path: '/jadwal',                icon: '📅', roles: ['admin', 'kepala_sekolah', 'guru', 'wali_kelas', 'siswa'] },
  { title: 'Absensi',          path: '/absensi',               icon: '✅', roles: ['admin', 'guru', 'wali_kelas'] },
  { title: 'Penilaian',        path: '/nilai',                 icon: '📝', roles: ['admin', 'guru', 'wali_kelas'] },
  { title: 'Nilai Saya',       path: '/nilai-saya',            icon: '📊', roles: ['siswa'] },
  { title: 'Rapor',            path: '/rapor',                 icon: '📄', roles: ['admin', 'kepala_sekolah', 'wali_kelas', 'siswa'] },
  { title: 'Nilai Anak',       path: '/nilai-anak',            icon: '📊', roles: ['orang_tua'] },
  { title: 'Jadwal Anak',      path: '/jadwal-anak',           icon: '📅', roles: ['orang_tua'] },
  { title: 'Rapor Anak',       path: '/rapor-anak',            icon: '📋', roles: ['orang_tua'] },
  { title: 'Laporan',          path: '/laporan',               icon: '📈', roles: ['admin', 'kepala_sekolah'] },
  { title: 'Audit Log',        path: '/audit-log',             icon: '🛡️', roles: ['admin'] },
];

export function filterMenuByRole(role) {
  if (!role) return [];
  const normalized = String(role).toLowerCase().trim();
  return ALL_MENU.filter(item => item.roles.includes(normalized));
}
