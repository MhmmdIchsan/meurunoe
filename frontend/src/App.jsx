import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import PrivateRoute from './routes/PrivateRoute';
import MainLayout from './components/Layout/MainLayout';

import LandingPage  from './pages/LandingPage';
import Login        from './pages/Login';
import Dashboard    from './pages/Dashboard';
import UserList     from './pages/Users/UserList';
import SiswaList    from './pages/Siswa/SiswaList';
import GuruList     from './pages/Guru/GuruList';
import KelasList    from './pages/Kelas/KelasList';
import JadwalList   from './pages/Jadwal/JadwalList';
import AbsensiInput from './pages/Absensi/AbsensiInput';
import RaporList    from './pages/Rapor/RaporList';

// E-Learning
import ElearningPage from './pages/Elearning/ElearningPage';

// Profile
import ProfilePage from './pages/Profile/ProfilePage';

// Jurusan
import JurusanList from './pages/Jurusan/JurusanList';

// Mata Pelajaran
import MataPelajaranList from './pages/MataPelajaran/MataPelajaranList';

// Tahun Ajaran
import TahunAjaranList from './pages/TahunAjaran/TahunAjaranList';

// Nilai
import NilaiInput from './pages/Nilai/NilaiInput';
import NilaiSiswa from './pages/Nilai/NilaiSiswa';

// Wali Kelas
import MonitoringKelas from './pages/WaliKelas/MonitoringKelas';

// Analytics & Reports
import DashboardAnalytics from './pages/Analytics/DashboardAnalytics';
import LaporanList from './pages/Laporan/LaporanList';

// Orang Tua
import DashboardOrangTua from './pages/OrangTua/DashboardOrangTua';
import OrangTuaList from './pages/OrangTua/OrangTuaList';
import NilaiAnak from './pages/OrangTua/NilaiAnak';
import JadwalAnak from './pages/OrangTua/JadwalAnak';
import RaporAnak from './pages/OrangTua/RaporAnak';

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
              <Route path="dashboard"    element={<Dashboard />} />
              <Route path="profile"      element={<ProfilePage />} />
              <Route path="users"        element={<UserList />} />
              <Route path="siswa"        element={<SiswaList />} />
              <Route path="guru"         element={<GuruList />} />
              <Route path="kelas"        element={<KelasList />} />
              <Route path="jurusan"      element={<JurusanList />} />
              <Route path="mapel"        element={<MataPelajaranList />} />
              <Route path="tahun-ajaran" element={<TahunAjaranList />} />
              <Route path="jadwal"       element={<JadwalList />} />
              <Route path="absensi"      element={<AbsensiInput />} />
              <Route path="nilai"        element={<NilaiInput />} />
              <Route path="nilai-saya"   element={<NilaiSiswa />} />
              <Route path="rapor"        element={<RaporList />} />
              <Route path="analytics"    element={<DashboardAnalytics />} />
              <Route path="laporan"      element={<LaporanList />} />
              <Route path="elearning"    element={<ElearningPage />} />
              <Route path="orang-tua"    element={<DashboardOrangTua />} />
              <Route path="orang-tua-list" element={<OrangTuaList />} />
              <Route path="nilai-anak"   element={<NilaiAnak />} />
              <Route path="jadwal-anak"  element={<JadwalAnak />} />
              <Route path="rapor-anak"   element={<RaporAnak />} />

              {/* Wali Kelas Routes */}
              <Route path="wali-kelas/monitoring" element={<MonitoringKelas />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
