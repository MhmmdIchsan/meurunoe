import { useState, useEffect } from 'react';
import { orangTuaService } from '../../services/orangTuaService';
import { raporService } from '../../services/raporService';
import LoadingSpinner from '../../components/Common/LoadingSpinner';
import PageHeader from '../../components/Common/PageHeader';
import Alert from '../../components/Common/Alert';

export default function RaporAnak() {
  const [anakList, setAnakList] = useState([]);
  const [selectedAnak, setSelectedAnak] = useState(null);
  const [raporList, setRaporList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingRapor, setLoadingRapor] = useState(false);
  const [downloadingId, setDownloadingId] = useState(null);
  const [alert, setAlert] = useState({ show: false, type: '', message: '' });

  useEffect(() => { init(); }, []);

  async function init() {
    setLoading(true);
    try {
      const anakRes = await orangTuaService.getAnakSaya();
      let anak = [];
      if (anakRes.data?.siswa) anak = anakRes.data.siswa;
      else if (anakRes.data?.anak) anak = anakRes.data.anak.map(a => a.siswa).filter(Boolean);
      setAnakList(anak);

      if (anak.length > 0) {
        setSelectedAnak(anak[0]);
        await fetchRaporAnak(anak[0].id);
      }
    } catch (e) {
      setAlert({ show: true, type: 'error', message: e.response?.data?.message || 'Gagal memuat data anak' });
    } finally {
      setLoading(false);
    }
  }

  async function fetchRaporAnak(siswaId) {
    setLoadingRapor(true);
    try {
      const res = await raporService.getSaya({ siswa_id: siswaId });
      setRaporList(Array.isArray(res.data) ? res.data : []);
    } catch (e) {
      setRaporList([]);
      setAlert({ show: true, type: 'error', message: e.response?.data?.message || 'Gagal memuat daftar rapor anak' });
    } finally {
      setLoadingRapor(false);
    }
  }

  async function handleAnakChange(e) {
    const id = Number(e.target.value);
    const anak = anakList.find(a => a.id === id);
    setSelectedAnak(anak || null);
    if (anak) {
      await fetchRaporAnak(anak.id);
    }
  }

  async function handleDownload(rapor) {
    setDownloadingId(rapor.id);
    setAlert({ show: false, type: '', message: '' });
    try {
      const res = await raporService.download(rapor.id);
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      const semName = rapor.semester?.nama || rapor.semester_id;
      link.setAttribute('download', `Rapor_${(selectedAnak?.nama || 'Siswa').replace(/\s+/g, '_')}_${semName}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (e) {
      setAlert({ show: true, type: 'error', message: e.response?.data?.message || 'Gagal mengunduh PDF rapor' });
    } finally {
      setDownloadingId(null);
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
          subtitle="Unduh rapor resmi semester anak Anda"
        />
        <div className="max-w-lg mx-auto rounded-3xl shadow-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center">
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
        subtitle="Unduh rapor resmi yang telah diterbitkan oleh wali kelas"
      />

      {alert.show && <Alert type={alert.type} message={alert.message} onClose={() => setAlert({ show: false, type: '', message: '' })} />}

      {anakList.length > 1 && (
        <div className="card p-4 border border-slate-200 dark:border-slate-800 rounded-2xl">
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">Pilih Anak</label>
          <select value={selectedAnak?.id || ''} onChange={handleAnakChange} className="input-field w-64">
            {anakList.map(a => (
              <option key={a.id} value={a.id}>{a.nama}</option>
            ))}
          </select>
        </div>
      )}

      {selectedAnak && (
        <div className="card overflow-hidden rounded-3xl shadow-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <div className="flex items-center gap-4 mb-5 pb-5 border-b border-slate-100 dark:border-slate-800/60">
            <div className="w-14 h-14 shrink-0 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white text-xl font-black flex items-center justify-center shadow-lg shadow-blue-600/20">
              {initials(selectedAnak.nama)}
            </div>
            <div>
              <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">{selectedAnak.nama}</h3>
              <p className="text-sm text-slate-500 dark:text-slate-400 font-medium">
                NISN: {selectedAnak.nisn} • Kelas: {selectedAnak.kelas?.nama || '-'}
              </p>
            </div>
          </div>

          {loadingRapor ? (
            <div className="py-10"><LoadingSpinner /></div>
          ) : raporList.length === 0 ? (
            <div className="py-12 text-center text-slate-500 dark:text-slate-400">
              <div className="text-5xl mb-3">📭</div>
              <p className="font-semibold text-slate-700 dark:text-slate-300">Belum ada rapor yang diterbitkan</p>
              <p className="text-sm mt-1">Rapor akan muncul di sini setelah wali kelas menerbitkannya.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {raporList.map(r => (
                <div
                  key={r.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/30 p-4 flex flex-col justify-between gap-4"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 shrink-0 rounded-xl bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-800 flex items-center justify-center text-lg">📄</div>
                    <div>
                      <div className="text-sm font-bold text-slate-900 dark:text-white">
                        Semester {r.semester?.nama || '-'}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        TA {r.semester?.tahun_ajaran?.nama || '-'}
                      </div>
                      <div className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">
                        Diterbitkan: {r.created_at ? new Date(r.created_at).toLocaleDateString('id-ID') : '-'}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDownload(r)}
                    disabled={downloadingId === r.id}
                    className="btn-primary text-xs w-full"
                  >
                    {downloadingId === r.id ? 'Mengunduh...' : '⬇️ Download PDF Rapor'}
                  </button>
                </div>
              ))}
            </div>
          )}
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
