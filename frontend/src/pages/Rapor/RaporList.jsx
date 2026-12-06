import { useState, useEffect } from 'react';
import { useAuth, extractRole } from '../../context/AuthContext';
import { kelasService } from '../../services/kelasService';
import { semesterService } from '../../services/semesterService';
import { raporService } from '../../services/raporService';
import LoadingSpinner from '../../components/Common/LoadingSpinner';
import Alert from '../../components/Common/Alert';
import EmptyState from '../../components/Common/EmptyState';
import PageHeader from '../../components/Common/PageHeader';
import ConfirmDialog from '../../components/Common/ConfirmDialog';

function downloadPdfBlob(response, filename) {
  const url = window.URL.createObjectURL(new Blob([response.data], { type: 'application/pdf' }));
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

export default function RaporList() {
  const { user } = useAuth();
  const role = extractRole(user);
  const isSiswa = role === 'siswa';
  const canGenerate = role === 'admin' || role === 'wali_kelas';

  if (isSiswa) {
    return <RaporSiswaView />;
  }

  return <RaporStaffView user={user} role={role} canGenerate={canGenerate} />;
}

function RaporSiswaView() {
  const [raporList, setRaporList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [downloadingId, setDownloadingId] = useState(null);
  const [errMsg, setErrMsg] = useState('');

  useEffect(() => {
    raporService.getSaya()
      .then(res => setRaporList(Array.isArray(res.data) ? res.data : []))
      .catch(e => setErrMsg(e.response?.data?.message || 'Gagal memuat daftar rapor'))
      .finally(() => setLoading(false));
  }, []);

  async function handleDownload(r) {
    setDownloadingId(r.id);
    setErrMsg('');
    try {
      const res = await raporService.download(r.id);
      downloadPdfBlob(res, `Rapor_${r.semester?.nama || r.semester_id}.pdf`);
    } catch (e) {
      setErrMsg(e.response?.data?.message || 'Gagal mengunduh PDF rapor');
    } finally {
      setDownloadingId(null);
    }
  }

  if (loading) return <div className="flex items-center justify-center h-96"><LoadingSpinner size="lg" /></div>;

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <PageHeader
        icon="📄"
        iconBg="from-blue-600 to-indigo-600 shadow-blue-600/20"
        title="Rapor Saya"
        subtitle="Unduh rapor resmi yang telah diterbitkan oleh wali kelas"
      />
      {errMsg && <Alert type="error" message={errMsg} onClose={() => setErrMsg('')} />}

      {raporList.length === 0 ? (
        <div className="card p-12 text-center text-slate-500 dark:text-slate-400">
          <div className="text-5xl mb-3">📭</div>
          <p className="font-semibold text-slate-800 dark:text-white">Belum ada rapor diterbitkan</p>
          <p className="text-sm mt-1">Rapor akan tersedia setelah wali kelas menerbitkannya.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {raporList.map(r => (
            <div key={r.id} className="card p-5 dark:bg-slate-900 flex flex-col justify-between gap-4">
              <div>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                  Diterbitkan
                </span>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white mt-2">
                  Semester {r.semester?.nama || '-'}
                </h3>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Tahun Ajaran {r.semester?.tahun_ajaran?.nama || '-'}
                </p>
                <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
                  Tanggal terbit: {r.created_at ? new Date(r.created_at).toLocaleDateString('id-ID') : '-'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleDownload(r)}
                disabled={downloadingId === r.id}
                className="btn-primary text-sm w-full"
              >
                {downloadingId === r.id ? 'Mengunduh...' : '⬇️ Download PDF'}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function RaporStaffView({ user, role, canGenerate }) {
  const [step, setStep] = useState(1);
  const [kelasList, setKelasList] = useState([]);
  const [semesterList, setSemesterList] = useState([]);
  const [siswaList, setSiswaList] = useState([]);
  const [raporMap, setRaporMap] = useState({}); // siswa_id -> latest published/draft rapor

  const [selectedKelas, setSelectedKelas] = useState('');
  const [selectedSemester, setSelectedSemester] = useState('');

  const [loading, setLoading] = useState(true);
  const [busySiswaId, setBusySiswaId] = useState(null);
  const [archiveTarget, setArchiveTarget] = useState(null);
  const [success, setSuccess] = useState('');
  const [errMsg, setErrMsg] = useState('');

  useEffect(() => { init(); }, [role, user?.id]);

  async function init() {
    setLoading(true);
    try {
      const [semRes, semAktifRes, kelasRes] = await Promise.all([
        semesterService.getAll(),
        semesterService.getAktif().catch(() => ({ data: null })),
        kelasService.getAll(),
      ]);

      const sems = Array.isArray(semRes.data) ? semRes.data : (semRes.data?.data || []);
      setSemesterList(sems);

      if (semAktifRes.data) setSelectedSemester(String(semAktifRes.data.id));
      else if (sems.length > 0) setSelectedSemester(String(sems[0].id));

      let allKelas = Array.isArray(kelasRes.data) ? kelasRes.data : (kelasRes.data?.data || []);
      // Wali kelas otomatis fokus pada kelas bimbingannya
      if (role === 'wali_kelas' && user?.id) {
        const myKelas = allKelas.filter(k => k.wali_kelas?.user_id === user.id);
        if (myKelas.length > 0) {
          allKelas = myKelas;
          setSelectedKelas(String(myKelas[0].id));
        }
      }
      setKelasList(allKelas);
    } catch {
      setErrMsg('Gagal memuat data kelas dan semester');
    } finally {
      setLoading(false);
    }
  }

  async function loadKelasData(kelasId, semesterId) {
    setLoading(true);
    setErrMsg('');
    try {
      const [siswaRes, raporRes] = await Promise.all([
        kelasService.getSiswaByKelas(kelasId),
        raporService.getAll({ kelas_id: kelasId, semester_id: semesterId }).catch(() => ({ data: [] })),
      ]);

      const siswa = Array.isArray(siswaRes.data) ? siswaRes.data : (siswaRes.data?.siswa || []);
      setSiswaList(siswa);

      const map = {};
      (Array.isArray(raporRes.data) ? raporRes.data : []).forEach(r => {
        // Prioritaskan rapor terbaru per siswa (query backend sudah order created_at DESC)
        if (!map[r.siswa_id]) map[r.siswa_id] = r;
      });
      setRaporMap(map);
      setStep(2);
    } catch (e) {
      setErrMsg(e.response?.data?.message || 'Gagal memuat daftar siswa & rapor');
    } finally {
      setLoading(false);
    }
  }

  async function handleSelectKelas() {
    if (!selectedKelas || !selectedSemester) {
      setErrMsg('Pilih kelas dan semester terlebih dahulu');
      return;
    }
    await loadKelasData(selectedKelas, selectedSemester);
  }

  async function handleGenerateRapor(siswa) {
    setBusySiswaId(siswa.id);
    setErrMsg('');
    setSuccess('');
    try {
      const res = await raporService.generate({
        siswa_id: siswa.id,
        semester_id: Number(selectedSemester),
      });
      const rapor = res.data?.rapor;
      if (rapor) {
        setRaporMap(prev => ({ ...prev, [siswa.id]: rapor }));
        const pdfRes = await raporService.download(rapor.id);
        downloadPdfBlob(pdfRes, `Rapor_${siswa.nama.replace(/\s+/g, '_')}.pdf`);
      }
      setSuccess(`Rapor resmi ${siswa.nama} berhasil digenerate dan diterbitkan!`);
      setTimeout(() => setSuccess(''), 4000);
    } catch (e) {
      setErrMsg(e.response?.data?.message || 'Gagal generate rapor (pastikan siswa sudah memiliki nilai di semester ini)');
    } finally {
      setBusySiswaId(null);
    }
  }

  async function handleDownload(siswa, rapor) {
    setBusySiswaId(siswa.id);
    setErrMsg('');
    try {
      const res = await raporService.download(rapor.id);
      downloadPdfBlob(res, `Rapor_${siswa.nama.replace(/\s+/g, '_')}.pdf`);
    } catch (e) {
      setErrMsg(e.response?.data?.message || 'Gagal mengunduh file rapor');
    } finally {
      setBusySiswaId(null);
    }
  }

  async function handleArchive() {
    if (!archiveTarget) return;
    try {
      await raporService.archive(archiveTarget.id);
      setRaporMap(prev => ({
        ...prev,
        [archiveTarget.siswa_id]: { ...archiveTarget, status: 'draft' },
      }));
      setSuccess('Rapor berhasil diarsipkan (status: draft)');
    } catch (e) {
      setErrMsg(e.response?.data?.message || 'Gagal mengarsipkan rapor');
    } finally {
      setArchiveTarget(null);
    }
  }

  const kelasObj = kelasList.find(k => k.id === Number(selectedKelas));
  const semesterObj = semesterList.find(s => s.id === Number(selectedSemester));

  if (loading && step === 1) {
    return <div className="flex items-center justify-center h-96"><LoadingSpinner size="lg" /></div>;
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <PageHeader
        icon="📄"
        iconBg="from-blue-600 to-indigo-600 shadow-blue-600/20"
        title="Rapor Siswa"
        subtitle={canGenerate ? 'Generate, publikasikan, dan arsipkan rapor resmi PDF' : 'Lihat dan unduh rapor siswa yang telah diterbitkan'}
      />

      {success && <Alert type="success" message={success} onClose={() => setSuccess('')} />}
      {errMsg && <Alert type="error" message={errMsg} onClose={() => setErrMsg('')} />}

      {step === 1 && (
        <div className="card p-6 sm:p-8 border border-slate-200 dark:border-slate-800 shadow-xl bg-white dark:bg-slate-900 rounded-3xl">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">Kelas *</label>
              <select value={selectedKelas} onChange={(e) => setSelectedKelas(e.target.value)} className="input-field">
                <option value="">-- Pilih Kelas --</option>
                {kelasList.map(k => (
                  <option key={k.id} value={k.id}>{k.nama}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">Semester *</label>
              <select value={selectedSemester} onChange={(e) => setSelectedSemester(e.target.value)} className="input-field">
                <option value="">-- Pilih Semester --</option>
                {semesterList.map(s => (
                  <option key={s.id} value={s.id}>{s.nama} - {s.tahun_ajaran?.nama}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex justify-end mt-6">
            <button
              type="button"
              onClick={handleSelectKelas}
              disabled={!selectedKelas || !selectedSemester}
              className="btn-primary disabled:opacity-50"
            >
              Lanjutkan →
            </button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div>
          <div className="card p-6 mb-4 bg-gradient-to-r from-blue-600/10 to-indigo-600/10 border-blue-500/20 dark:border-blue-800/40">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-xl font-extrabold text-blue-700 dark:text-blue-400">Kelas {kelasObj?.nama || '-'}</h3>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Semester {semesterObj?.nama || '-'} • {semesterObj?.tahun_ajaran?.nama || '-'} ({siswaList.length} siswa)
                </p>
              </div>
              <button type="button" onClick={() => { setStep(1); setSiswaList([]); }} className="btn-secondary">
                ← Ganti Kelas
              </button>
            </div>
          </div>

          <div className="card overflow-hidden border border-slate-200 dark:border-slate-800 shadow-xl bg-white dark:bg-slate-900 rounded-3xl">
            {loading ? (
              <div className="flex justify-center py-12"><LoadingSpinner /></div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-950/40 border-b border-slate-100 dark:border-slate-800/60">
                      <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">No</th>
                      <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">NISN</th>
                      <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Nama Siswa</th>
                      <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Status Rapor</th>
                      <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                    {siswaList.length === 0 ? (
                      <EmptyState colSpan={5} icon="🎓" title="Belum ada siswa di kelas ini" message="Pastikan kelas memiliki data siswa" />
                    ) : siswaList.map((s, i) => {
                      const rapor = raporMap[s.id];
                      const isBusy = busySiswaId === s.id;
                      return (
                        <tr key={s.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-950/20">
                          <td className="px-6 py-4 text-slate-500 dark:text-slate-400 font-bold">{i + 1}</td>
                          <td className="px-6 py-4 font-mono text-sm text-slate-700 dark:text-slate-300">{s.nisn}</td>
                          <td className="px-6 py-4 font-bold text-slate-900 dark:text-slate-100">{s.nama}</td>
                          <td className="px-6 py-4">
                            {rapor ? (
                              <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                                rapor.status === 'published'
                                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                                  : 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                              }`}>
                                {rapor.status === 'published' ? 'Published' : 'Diarsipkan (Draft)'}
                              </span>
                            ) : (
                              <span className="text-xs text-slate-400 dark:text-slate-500">Belum digenerate</span>
                            )}
                          </td>
                          <td className="px-6 py-4 text-right">
                            <div className="inline-flex items-center gap-2">
                              {rapor && (
                                <button
                                  type="button"
                                  onClick={() => handleDownload(s, rapor)}
                                  disabled={isBusy}
                                  className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs disabled:opacity-50"
                                >
                                  ⬇️ Unduh PDF
                                </button>
                              )}
                              {canGenerate && (
                                <button
                                  type="button"
                                  onClick={() => handleGenerateRapor(s)}
                                  disabled={isBusy}
                                  className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs disabled:opacity-50"
                                >
                                  {isBusy ? '⏳ Proses...' : (rapor ? '🔄 Generate Ulang' : '📄 Generate Rapor')}
                                </button>
                              )}
                              {canGenerate && rapor && rapor.status === 'published' && (
                                <button
                                  type="button"
                                  onClick={() => setArchiveTarget(rapor)}
                                  className="px-3 py-1.5 rounded-xl bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 font-semibold text-xs hover:bg-amber-200"
                                >
                                  Arsipkan
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={!!archiveTarget}
        title="Arsipkan Rapor"
        message="Rapor ini akan diubah ke status draft sehingga tidak lagi tampil di portal siswa/orang tua. Lanjutkan?"
        confirmText="Arsipkan"
        onConfirm={handleArchive}
        onCancel={() => setArchiveTarget(null)}
      />
    </div>
  );
}
