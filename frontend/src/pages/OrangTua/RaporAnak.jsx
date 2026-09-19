import { useState, useEffect } from 'react';
import { orangTuaService } from '../../services/orangTuaService';
import { nilaiService } from '../../services/nilaiService';
import { absensiService } from '../../services/absensiService';
import { semesterService } from '../../services/semesterService';
import { exportRaporToPDF } from '../../utils/pdfExport';
import LoadingSpinner from '../../components/Common/LoadingSpinner';
import PageHeader from '../../components/Common/PageHeader';

export default function RaporAnak() {
  const [anakList, setAnakList] = useState([]);
  const [semesterList, setSemesterList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);

  useEffect(() => { init(); }, []);

  async function init() {
    setLoading(true);
    try {
      const [anakRes, semRes] = await Promise.all([
        orangTuaService.getAnakSaya(),
        semesterService.getAll(),
      ]);

      let anak = [];
      if (anakRes.data?.siswa) anak = anakRes.data.siswa;
      else if (anakRes.data?.anak) anak = anakRes.data.anak.map(a => a.siswa).filter(Boolean);
      setAnakList(anak);

      const rawSem = semRes.data;
      setSemesterList(Array.isArray(rawSem) ? rawSem : (rawSem?.data || []));
    } catch (e) {
      console.error('Error:', e);
    } finally {
      setLoading(false);
    }
  }

  async function handleGenerate(siswa, semester) {
    setGenerating(true);
    try {
      const [nilaiRes, absensiRes] = await Promise.all([
        nilaiService.getNilaiSiswa(siswa.id, { semester_id: semester.id }),
        absensiService.getRekapSiswa(siswa.id, { semester_id: semester.id }),
      ]);

      console.log('📊 Nilai data:', nilaiRes.data);
      console.log('📅 Absensi data:', absensiRes.data);

      // Format data untuk PDF
      const nilaiData = nilaiRes.data || {};
      const absensiData = absensiRes.data || {};

      // Ensure siswa has complete data
      const siswaComplete = {
        ...siswa,
        kelas: siswa.kelas || { nama: '-' },
      };

      exportRaporToPDF({
        siswa: siswaComplete,
        semester: semester,
        nilai: nilaiData.nilai || [], // ← Match parameter name
        rataRata: nilaiData.rata_rata || 0,
        predikat: nilaiData.predikat_umum || '-', // ← Match parameter name
        absensi: { // ← Match parameter name
          hadir: absensiData.hadir || 0,
          izin: absensiData.izin || 0,
          sakit: absensiData.sakit || 0,
          alfa: absensiData.alfa || 0,
        },
      });

      alert(`Rapor ${siswa.nama} berhasil di-generate!`);
    } catch (e) {
      console.error('Error:', e);
      alert('Gagal generate rapor: ' + (e.response?.data?.message || e.message));
    } finally {
      setGenerating(false);
    }
  }

  if (loading) return <div className="flex items-center justify-center h-96"><LoadingSpinner size="lg" /></div>;

  if (anakList.length === 0) {
    return (
      <div className="space-y-6 animate-in fade-in duration-300">
        <PageHeader
          icon="📄"
          iconBg="from-orange-500 to-amber-500 shadow-orange-500/20"
          title="Rapor Anak"
          subtitle="Download rapor semester anak Anda"
        />
        <div className="max-w-lg mx-auto rounded-3xl shadow-xl border border-slate-200 bg-white dark:bg-slate-900 p-10 text-center">
          <div className="text-6xl mb-4">👨‍👩‍👧</div>
          <h3 className="text-xl font-extrabold text-slate-900 dark:text-white mb-2">Belum Ada Anak Terdaftar</h3>
          <p className="text-slate-500 dark:text-slate-400">Hubungi admin untuk menghubungkan akun Anda dengan siswa.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <PageHeader
        icon="📄"
        iconBg="from-orange-500 to-amber-500 shadow-orange-500/20"
        title="Rapor Anak"
        subtitle="Download rapor semester anak Anda"
      />

      {anakList.map(anak => (
        <div key={anak.id} className="card overflow-hidden rounded-3xl shadow-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <div className="flex items-center gap-4 mb-5 pb-5 border-b border-slate-100 dark:border-slate-800/60">
            <div className="w-14 h-14 shrink-0 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white text-xl font-black flex items-center justify-center shadow-lg shadow-blue-600/20">
              {initials(anak.nama)}
            </div>
            <div>
              <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">{anak.nama}</h3>
              <p className="text-sm text-slate-500 dark:text-slate-400 font-medium">Kelas: {anak.kelas?.nama || '-'}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {semesterList.map(semester => (
              <button
                key={semester.id}
                onClick={() => handleGenerate(anak, semester)}
                disabled={generating}
                className="rounded-2xl border-2 border-blue-200 dark:border-blue-800 bg-blue-50/50 dark:bg-blue-950/20 hover:border-blue-400 hover:shadow-lg transition-all p-4 text-left disabled:opacity-50 disabled:pointer-events-none"
              >
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 shrink-0 rounded-xl bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-800 flex items-center justify-center text-lg">📄</div>
                  <div>
                    <div className="text-sm font-bold text-slate-900 dark:text-white">{semester.nama}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{semester.tahun_ajaran?.nama}</div>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      ))}

      {generating && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="rounded-3xl bg-white dark:bg-slate-900 p-8 shadow-2xl text-center">
            <LoadingSpinner size="lg" />
            <p className="mt-4 text-slate-900 dark:text-white font-bold">Generating rapor...</p>
          </div>
        </div>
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