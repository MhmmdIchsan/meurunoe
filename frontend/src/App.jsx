import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import PrivateRoute from './routes/PrivateRoute';
import MainLayout from './components/Layout/MainLayout';

import LandingPage       from './pages/LandingPage';
import Login             from './pages/Login';
import Dashboard         from './pages/Dashboard';
import UserList          from './pages/Users/UserList';
import SiswaList         from './pages/Siswa/SiswaList';
import GuruList          from './pages/Guru/GuruList';
import KelasList         from './pages/Kelas/KelasList';
import JadwalList        from './pages/Jadwal/JadwalList';
import AbsensiInput      from './pages/Absensi/AbsensiInput';
import RaporList         from './pages/Rapor/RaporList';
import ElearningPage     from './pages/Elearning/ElearningPage';
import ProfilePage       from './pages/Profile/ProfilePage';
import JurusanList       from './pages/Jurusan/JurusanList';
import MataPelajaranList from './pages/MataPelajaran/MataPelajaranList';
import TahunAjaranList   from './pages/TahunAjaran/TahunAjaranList';
import NilaiInput        from './pages/Nilai/NilaiInput';
import NilaiSiswa        from './pages/Nilai/NilaiSiswa';
import MonitoringKelas   from './pages/WaliKelas/MonitoringKelas';
import DashboardAnalytics from './pages/Analytics/DashboardAnalytics';
import LaporanList       from './pages/Laporan/LaporanList';
import DashboardOrangTua from './pages/OrangTua/DashboardOrangTua';
import OrangTuaList      from './pages/OrangTua/OrangTuaList';
import NilaiAnak         from './pages/OrangTua/NilaiAnak';
import JadwalAnak        from './pages/OrangTua/JadwalAnak';
import RaporAnak         from './pages/OrangTua/RaporAnak';
import AuditLogList      from './pages/AuditLog/AuditLogList';

const Guard = ({ roles, children }) => (
  <PrivateRoute allowedRoles={roles}>{children}</PrivateRoute>
);

function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<Login />} />

            <Route
              element={
                <PrivateRoute>
                  <MainLayout />
                </PrivateRoute>
              }
            >
              <Route path="dashboard"      element={<Dashboard />} />
              <Route path="profile"        element={<ProfilePage />} />
              <Route path="users"          element={<Guard roles={['admin']}><UserList /></Guard>} />
              <Route path="audit-log"      element={<Guard roles={['admin']}><AuditLogList /></Guard>} />
              <Route path="siswa"          element={<Guard roles={['admin', 'kepala_sekolah', 'guru', 'wali_kelas']}><SiswaList /></Guard>} />
              <Route path="guru"           element={<Guard roles={['admin', 'kepala_sekolah']}><GuruList /></Guard>} />
              <Route path="kelas"          element={<Guard roles={['admin', 'kepala_sekolah', 'guru', 'wali_kelas']}><KelasList /></Guard>} />
              <Route path="jurusan"        element={<Guard roles={['admin']}><JurusanList /></Guard>} />
              <Route path="mapel"          element={<Guard roles={['admin']}><MataPelajaranList /></Guard>} />
              <Route path="tahun-ajaran"   element={<Guard roles={['admin']}><TahunAjaranList /></Guard>} />
              <Route path="jadwal"         element={<Guard roles={['admin', 'kepala_sekolah', 'guru', 'wali_kelas', 'siswa']}><JadwalList /></Guard>} />
              <Route path="absensi"        element={<Guard roles={['admin', 'guru', 'wali_kelas']}><AbsensiInput /></Guard>} />
              <Route path="nilai"          element={<Guard roles={['admin', 'guru', 'wali_kelas']}><NilaiInput /></Guard>} />
              <Route path="nilai-saya"     element={<Guard roles={['siswa']}><NilaiSiswa /></Guard>} />
              <Route path="rapor"          element={<Guard roles={['admin', 'kepala_sekolah', 'wali_kelas', 'guru', 'siswa']}><RaporList /></Guard>} />
              <Route path="analytics"      element={<Guard roles={['admin', 'kepala_sekolah']}><DashboardAnalytics /></Guard>} />
              <Route path="laporan"        element={<Guard roles={['admin', 'kepala_sekolah']}><LaporanList /></Guard>} />
              <Route path="elearning"      element={<Guard roles={['admin', 'guru', 'wali_kelas', 'siswa']}><ElearningPage /></Guard>} />
              <Route path="orang-tua"      element={<Guard roles={['orang_tua']}><DashboardOrangTua /></Guard>} />
              <Route path="orang-tua-list" element={<Guard roles={['admin']}><OrangTuaList /></Guard>} />
              <Route path="nilai-anak"     element={<Guard roles={['orang_tua']}><NilaiAnak /></Guard>} />
              <Route path="jadwal-anak"    element={<Guard roles={['orang_tua']}><JadwalAnak /></Guard>} />
              <Route path="rapor-anak"     element={<Guard roles={['orang_tua']}><RaporAnak /></Guard>} />
              <Route path="wali-kelas/monitoring" element={<Guard roles={['guru', 'wali_kelas']}><MonitoringKelas /></Guard>} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
