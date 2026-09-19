import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { orangTuaService } from '../../services/orangTuaService';
import { nilaiService } from '../../services/nilaiService';
import { absensiService } from '../../services/absensiService';
import { semesterService } from '../../services/semesterService';
import LoadingSpinner from '../../components/Common/LoadingSpinner';
import PageHeader from '../../components/Common/PageHeader';
import StatCard from '../../components/Common/StatCard';

export default function DashboardOrangTua() {
  const { user } = useAuth();
  const [anakList, setAnakList] = useState([]);
  const [selectedAnak, setSelectedAnak] = useState(null);
  const [nilaiData, setNilaiData] = useState(null);
  const [absensiData, setAbsensiData] = useState(null);
  const [semesterAktif, setSemesterAktif] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errMsg, setErrMsg] = useState('');
  const [initialized, setInitialized] = useState(false);

  // First effect: Fetch anak list
  useEffect(() => { 
    if (!initialized) {
      init(); 
    }
  }, [initialized]);

  // Second effect: Select first anak when list is ready
  useEffect(() => {
    if (anakList.length > 0 && semesterAktif && !selectedAnak) {
      console.log('🎯 Auto-selecting first anak from list');
      selectAnak(anakList[0].id, semesterAktif.id);
    }
  }, [anakList, semesterAktif, selectedAnak]);

  async function init() {
    setLoading(true);
    try {
      // Fetch semester aktif
      const semRes = await semesterService.getAktif().catch(() => ({ data: null }));
      const aktif = semRes.data;
      setSemesterAktif(aktif);

      console.log('🔍 Fetching anak data...');
      
      // Fetch anak-anak dari orang tua yang login
      try {
        const anakRes = await orangTuaService.getAnakSaya();
        console.log('📦 Response getAnakSaya:', anakRes);
        
        // Multiple format handling
        let anak = [];
        if (anakRes.data) {
          if (Array.isArray(anakRes.data)) {
            anak = anakRes.data;
          } else if (anakRes.data.siswa && Array.isArray(anakRes.data.siswa)) {
            anak = anakRes.data.siswa;
          } else if (anakRes.data.anak && Array.isArray(anakRes.data.anak)) {
            // Extract siswa from anak relation
            anak = anakRes.data.anak.map(a => a.siswa || a).filter(Boolean);
          } else if (anakRes.data.data) {
            anak = Array.isArray(anakRes.data.data) ? anakRes.data.data : [];
          }
        }
        
        console.log('👶 Parsed anak list:', anak);
        setAnakList(anak);

        if (anak.length > 0) {
          console.log('✅ Anak list set, auto-select will happen in useEffect');
          setInitialized(true);
        } else if (anak.length === 0) {
          console.warn('⚠️ No anak found');
          setErrMsg('Belum ada anak yang terdaftar. Hubungi admin untuk menghubungkan akun Anda dengan siswa.');
          setInitialized(true);
        }
      } catch (backendError) {
        console.error('❌ Backend error:', backendError);
        console.error('Response:', backendError.response?.data);
        
        setErrMsg(
          'Gagal memuat data anak.\n\n' +
          'Error: ' + (backendError.response?.data?.message || backendError.message) + '\n\n' +
          'Pastikan:\n' +
          '1. Anda sudah di-assign sebagai orang tua siswa\n' +
          '2. Backend endpoint /orang-tua/saya/anak sudah berfungsi\n' +
          '3. Hubungi admin jika masalah berlanjut'
        );
        setInitialized(true);
      }
    } catch (e) {
      console.error('💥 Init error:', e);
      setErrMsg('Gagal memuat data. ' + (e.response?.data?.message || e.message));
      setInitialized(true);
    } finally {
      setLoading(false);
    }
  }

  async function selectAnak(siswaId, semesterId) {
    console.log('🎯 selectAnak called with:', { siswaId, semesterId });
    
    const anak = anakList.find(a => a.id === siswaId);
    console.log('👤 Found anak:', anak);
    
    if (!anak) {
      console.error('❌ Anak not found in list!');
      return;
    }
    
    setSelectedAnak(anak);
    console.log('✅ setSelectedAnak called');

    if (!semesterId) {
      console.warn('⚠️ No semesterId, skipping fetch nilai & absensi');
      return;
    }

    try {
      console.log('📊 Fetching nilai...');
      const nilaiRes = await nilaiService.getNilaiSiswa(siswaId, { semester_id: semesterId });
      console.log('📊 Nilai response:', nilaiRes.data);
      setNilaiData(nilaiRes.data);

      console.log('📅 Fetching absensi...');
      const absensiRes = await absensiService.getRekapSiswa(siswaId, { semester_id: semesterId });
      console.log('📅 Absensi response:', absensiRes.data);
      setAbsensiData(absensiRes.data);
      
      console.log('✅ All data loaded successfully');
    } catch (e) {
      console.error('❌ Error fetching nilai/absensi:', e);
    }
  }

  function handleAnakChange(e) {
    const siswaId = Number(e.target.value);
    if (semesterAktif) {
      selectAnak(siswaId, semesterAktif.id);
    }
  }

  if (loading) return (
    <div className="flex items-center justify-center h-96"><LoadingSpinner size="lg" /></div>
  );

  console.log('🎨 Render - State:', { 
    anakList: anakList.length, 
    selectedAnak: selectedAnak?.nama,
    nilaiData: !!nilaiData,
    absensiData: !!absensiData,
    errMsg: !!errMsg 
  });

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <PageHeader
        icon="👨‍👩‍👧"
        iconBg="from-emerald-600 to-teal-600 shadow-emerald-600/20"
        title="Dashboard Orang Tua"
        subtitle="Pantau perkembangan akademik anak Anda"
      />

      {errMsg && (
        <div className="rounded-3xl bg-amber-50/80 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 p-8 text-center animate-in slide-in-from-top-4 duration-300">
          <div className="text-5xl mb-4">⚠️</div>
          <h3 className="text-lg font-bold mb-2 text-amber-900 dark:text-amber-300">Perhatian</h3>
          <p className="whitespace-pre-line">{errMsg}</p>
        </div>
      )}

      {/* Pilih Anak */}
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
        <>
          {/* Info Anak */}
          <div className="p-6 rounded-3xl bg-gradient-to-r from-blue-600/10 to-emerald-600/10 border border-blue-500/20 dark:border-blue-800/40">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 shrink-0 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white text-2xl font-black flex items-center justify-center shadow-lg shadow-blue-600/20">
                  {initials(selectedAnak.nama)}
                </div>
                <div>
                  <h2 className="text-xl sm:text-2xl font-extrabold text-blue-700 dark:text-blue-400 mb-1">{selectedAnak.nama}</h2>
                  <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
                    NISN: {selectedAnak.nisn} • Kelas: {selectedAnak.kelas?.nama || '-'}
                  </p>
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    Semester {semesterAktif?.nama || '-'} • {semesterAktif?.tahun_ajaran?.nama || '-'}
                  </p>
                </div>
              </div>
              {nilaiData && (
                <div className="text-right shrink-0">
                  <div className="text-3xl font-black text-blue-700 dark:text-blue-400">
                    {nilaiData.rata_rata ? nilaiData.rata_rata.toFixed(2) : '-'}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 font-semibold">Rata-rata Nilai</div>
                  {nilaiData.predikat_umum && (
                    <span className={`px-3 py-1 rounded-xl text-xs font-bold border mt-2 inline-block ${getPredikatColor(nilaiData.predikat_umum)}`}>
                      {nilaiData.predikat_umum}
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Stat Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard label="Total Mapel" value={nilaiData?.total_mapel || 0} sub="Mata pelajaran" color="indigo" icon="📚" />
            <StatCard
              label="Kehadiran"
              value={absensiData ? `${((absensiData.hadir / (absensiData.hadir + absensiData.izin + absensiData.sakit + absensiData.alfa)) * 100).toFixed(1)}%` : '-'}
              sub={`${absensiData?.hadir || 0} dari ${(absensiData?.hadir + absensiData?.izin + absensiData?.sakit + absensiData?.alfa) || 0} hari`}
              color="emerald"
              icon="✅"
            />
            <StatCard label="Izin + Sakit" value={(absensiData?.izin || 0) + (absensiData?.sakit || 0)} sub="hari" color="amber" icon="🩹" />
            <StatCard label="Alfa" value={absensiData?.alfa || 0} sub="Tanpa keterangan" color="rose" icon="🚫" />
          </div>

          {/* Quick Actions */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Link to="/nilai-saya" className="border border-slate-200 dark:border-slate-800 rounded-3xl shadow-xl bg-white dark:bg-slate-900 p-6 hover:-translate-y-1 hover:shadow-2xl transition-all">
              <div className="w-12 h-12 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center text-xl mb-4">📝</div>
              <h3 className="font-bold text-slate-900 dark:text-white mb-1">Lihat Nilai</h3>
              <p className="text-sm text-slate-500 dark:text-slate-400">Nilai lengkap semua mata pelajaran</p>
            </Link>

            <Link to="/rapor" className="border border-slate-200 dark:border-slate-800 rounded-3xl shadow-xl bg-white dark:bg-slate-900 p-6 hover:-translate-y-1 hover:shadow-2xl transition-all">
              <div className="w-12 h-12 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center text-xl mb-4">📄</div>
              <h3 className="font-bold text-slate-900 dark:text-white mb-1">Download Rapor</h3>
              <p className="text-sm text-slate-500 dark:text-slate-400">Rapor semester dalam format PDF</p>
            </Link>

            <Link to="/jadwal-anak" className="border border-slate-200 dark:border-slate-800 rounded-3xl shadow-xl bg-white dark:bg-slate-900 p-6 hover:-translate-y-1 hover:shadow-2xl transition-all">
              <div className="w-12 h-12 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center text-xl mb-4">📅</div>
              <h3 className="font-bold text-slate-900 dark:text-white mb-1">Jadwal Pelajaran</h3>
              <p className="text-sm text-slate-500 dark:text-slate-400">Jadwal mingguan anak Anda</p>
            </Link>
          </div>

          {/* Recent Nilai */}
          {nilaiData && nilaiData.nilai && nilaiData.nilai.length > 0 && (
            <div className="card overflow-hidden border border-slate-200 dark:border-slate-800 shadow-xl bg-white dark:bg-slate-900 rounded-3xl">
              <div className="flex items-center justify-between px-6 py-5 border-b border-slate-100 dark:border-slate-800/60">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">📊</div>
                  <h3 className="font-extrabold text-slate-900 dark:text-white">Nilai Terbaru</h3>
                </div>
                <Link to="/nilai-saya" className="text-blue-700 dark:text-blue-400 text-sm font-bold hover:underline">
                  Lihat Semua →
                </Link>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-950/40 border-b border-slate-100 dark:border-slate-800/60">
                      <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Mata Pelajaran</th>
                      <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 text-center">Harian</th>
                      <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 text-center">UTS</th>
                      <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 text-center">UAS</th>
                      <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 text-center">Akhir</th>
                      <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 text-center">Predikat</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                    {nilaiData.nilai.slice(0, 5).map(n => (
                      <tr key={n.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-950/20 transition-colors">
                        <td className="px-6 py-4 font-bold text-slate-900 dark:text-slate-100">{n.mata_pelajaran?.nama || '-'}</td>
                        <td className="px-6 py-4 text-center text-slate-600 dark:text-slate-300">{n.nilai_harian}</td>
                        <td className="px-6 py-4 text-center text-slate-600 dark:text-slate-300">{n.nilai_uts}</td>
                        <td className="px-6 py-4 text-center text-slate-600 dark:text-slate-300">{n.nilai_uas}</td>
                        <td className="px-6 py-4 text-center font-bold text-slate-900 dark:text-slate-100">{n.nilai_akhir.toFixed(2)}</td>
                        <td className="px-6 py-4 text-center">
                          <span className={`px-3 py-1 rounded-xl text-xs font-bold border ${getPredikatColor(n.predikat)}`}>
                            {n.predikat}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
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

function getPredikatColor(predikat) {
  switch (predikat) {
    case 'A': return 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border-emerald-100 dark:border-emerald-900/40';
    case 'B': return 'bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border-blue-100 dark:border-blue-900/40';
    case 'C': return 'bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border-amber-100 dark:border-amber-900/40';
    case 'D': return 'bg-orange-50 dark:bg-orange-950/40 text-orange-600 dark:text-orange-400 border-orange-100 dark:border-orange-900/40';
    case 'E': return 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border-rose-100 dark:border-rose-900/40';
    default: return 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700';
  }
}