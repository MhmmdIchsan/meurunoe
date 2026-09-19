import { useEffect, useState } from "react";
import { semesterService } from "../../services/semesterService";
import { tahunAjaranService } from "../../services/tahunajaranService";
import LoadingSpinner from "../../components/Common/LoadingSpinner";
import Modal from "../../components/Common/Modal";
import Alert from "../../components/Common/Alert";
import PageHeader from "../../components/Common/PageHeader";
import StatCard from "../../components/Common/StatCard";
import EmptyState from "../../components/Common/EmptyState";

const namaArray = (res) => (Array.isArray(res) ? res : (res?.data || []));

const SemesterTahunAjaranPage = () => {
  const [tahunAjaran, setTahunAjaran] = useState([]);
  const [semester, setSemester] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [showModalTA, setShowModalTA] = useState(false);
  const [showModalSemester, setShowModalSemester] = useState(false);

  const [alert, setAlert] = useState({ show: false, type: '', message: '' });
  const [valErr, setValErr] = useState('');

  const [formTA, setFormTA] = useState({
    nama: "",
    tahun_mulai: "",
    tahun_selesai: ""
  });

  const [formSemester, setFormSemester] = useState({
    nama: "",
    tahun_ajaran_id: ""
  });

  useEffect(() => { fetchData(); }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [ta, sem] = await Promise.all([
        tahunAjaranService.getAll(),
        semesterService.getAll()
      ]);

      setTahunAjaran(namaArray(ta.data));
      setSemester(namaArray(sem.data));
    } catch {
      showAlert('error', 'Gagal memuat data');
    } finally {
      setLoading(false);
    }
  };

  const showAlert = (type, message) => {
    setAlert({ show: true, type, message });
    setTimeout(() => setAlert({ show: false, type: '', message: '' }), 4000);
  };

  const handleSubmitTA = async (e) => {
    e.preventDefault();
    setSaving(true);
    setValErr('');
    try {
      await tahunAjaranService.create({
        nama: formTA.nama,
        tahun_mulai: Number(formTA.tahun_mulai),
        tahun_selesai: Number(formTA.tahun_selesai)
      });

      showAlert('success', 'Tahun Ajaran berhasil ditambahkan');
      setShowModalTA(false);
      setFormTA({ nama: "", tahun_mulai: "", tahun_selesai: "" });
      fetchData();
    } catch (e) {
      const msg = e.response?.data?.errors || e.response?.data?.message;
      setValErr(String(msg));
      showAlert('error', String(msg));
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitSemester = async (e) => {
    e.preventDefault();
    setSaving(true);
    setValErr('');
    try {
      await semesterService.create({
        nama: formSemester.nama,
        tahun_ajaran_id: Number(formSemester.tahun_ajaran_id)
      });

      showAlert('success', 'Semester berhasil ditambahkan');
      setShowModalSemester(false);
      setFormSemester({ nama: "", tahun_ajaran_id: "" });
      fetchData();
    } catch (e) {
      const msg = e.response?.data?.errors || e.response?.data?.message;
      setValErr(String(msg));
      showAlert('error', String(msg));
    } finally {
      setSaving(false);
    }
  };

  if (loading)
    return <div className="flex justify-center h-96 items-center">
      <LoadingSpinner size="lg" />
    </div>;

  const semesterPerTA = (taId) =>
    semester.filter(s => String(s.tahun_ajaran_id) === String(taId));

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <PageHeader
        icon="🗓️"
        iconBg="from-violet-600 to-indigo-500 shadow-violet-600/20"
        title="Semester & Tahun Ajaran"
        subtitle={`Kelola periode akademik sekolah • ${tahunAjaran.length} tahun ajaran, ${semester.length} semester`}
      >
        <button onClick={() => setShowModalTA(true)} className="btn-secondary">
          ➕ Tahun Ajaran
        </button>
        <button
          onClick={() => setShowModalSemester(true)}
          className="px-5 py-3 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-500 hover:from-violet-500 hover:to-indigo-400 text-white font-bold text-sm shadow-md shadow-violet-600/20 hover:scale-[1.02] active:scale-[0.98] transition-all duration-200"
        >
          ➕ Semester
        </button>
      </PageHeader>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard label="Total Tahun Ajaran" value={tahunAjaran.length} sub="Periode akademik" color="indigo" icon="🗓️" />
        <StatCard label="Total Semester" value={semester.length} sub="Ganjil & Genap" color="violet" icon="📅" />
        <StatCard label="Semester Ganjil" value={semester.filter(s => s.nama === 'Ganjil').length} color="blue" icon="1️⃣" />
      </div>

      {alert.show && <Alert type={alert.type} message={alert.message} />}

      {/* Grid: Tahun Ajaran Cards + Semester Table */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Tahun Ajaran Cards */}
        <div className="card p-6 border border-slate-200 dark:border-slate-800 shadow-xl bg-white dark:bg-slate-900 rounded-3xl">
          <div className="flex items-center justify-between mb-5">
            <h3 className="text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              🗓️ Tahun Ajaran
            </h3>
            <span className="px-3 py-1 rounded-full bg-violet-50 dark:bg-violet-950/40 text-violet-600 dark:text-violet-400 text-xs font-bold border border-violet-100 dark:border-violet-900/40">
              {tahunAjaran.length} periode
            </span>
          </div>

          <div className="space-y-3">
            {tahunAjaran.length === 0 ? (
              <div className="text-center py-10">
                <div className="text-4xl mb-2">🗓️</div>
                <p className="text-slate-400 dark:text-slate-500 font-semibold">Belum ada tahun ajaran</p>
              </div>
            ) : (
              tahunAjaran.map((ta, i) => (
                <div
                  key={ta.id}
                  className="p-4 rounded-2xl border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/30 hover:border-violet-300 dark:hover:border-violet-700 hover:-translate-y-0.5 transition-all duration-200"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 shrink-0 rounded-xl bg-gradient-to-br from-violet-600 to-indigo-500 flex items-center justify-center text-white text-lg font-black shadow-md shadow-violet-600/20">
                      {i + 1}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-extrabold text-slate-900 dark:text-white truncate">{ta.nama}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                        {ta.tahun_mulai} - {ta.tahun_selesai}
                      </p>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-violet-50 dark:bg-violet-950/40 text-violet-600 dark:text-violet-400 text-xs font-bold border border-violet-100 dark:border-violet-900/40">
                      {semesterPerTA(ta.id).length} semester
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Semester Table */}
        <div className="card p-6 border border-slate-200 dark:border-slate-800 shadow-xl bg-white dark:bg-slate-900 rounded-3xl">
          <div className="flex items-center justify-between mb-5">
            <h3 className="text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              📅 Daftar Semester
            </h3>
            <span className="px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 text-xs font-bold border border-indigo-100 dark:border-indigo-900/40">
              {semester.length} semester
            </span>
          </div>

          <div className="overflow-x-auto -mx-6">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-950/40 border-b border-slate-100 dark:border-slate-800/60">
                  <th className="px-6 py-3 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Semester</th>
                  <th className="px-6 py-3 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Tahun Ajaran</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {semester.length === 0 ? (
                  <EmptyState colSpan={2} icon="📅" title="Belum ada semester" message='Klik "Tambah Semester" untuk membuat semester baru' />
                ) : semester.map(sem => (
                  <tr key={sem.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-950/20 transition-colors">
                    <td className="px-6 py-3">
                      <span className={`px-3 py-1 rounded-xl text-xs font-bold border ${
                        sem.nama === 'Genap'
                          ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border-amber-100 dark:border-amber-900/40'
                          : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border-emerald-100 dark:border-emerald-900/40'
                      }`}>
                        {sem.nama}
                      </span>
                    </td>
                    <td className="px-6 py-3 font-semibold text-slate-700 dark:text-slate-300">{sem.tahun_ajaran?.nama || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* ================= Modal Tahun Ajaran ================= */}
      <Modal isOpen={showModalTA} onClose={() => setShowModalTA(false)}
        title="Tambah Tahun Ajaran" size="md">

        <form onSubmit={handleSubmitTA} className="space-y-4">
          {valErr && <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">{valErr}</div>}

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">Nama Tahun Ajaran *</label>
            <input className="input-field" placeholder="Contoh: 2025/2026"
              value={formTA.nama}
              onChange={e => setFormTA({ ...formTA, nama: e.target.value })}
              required />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">Tahun Mulai *</label>
              <input type="number" className="input-field"
                placeholder="2025"
                value={formTA.tahun_mulai}
                onChange={e => setFormTA({ ...formTA, tahun_mulai: e.target.value })}
                required />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">Tahun Selesai *</label>
              <input type="number" className="input-field"
                placeholder="2026"
                value={formTA.tahun_selesai}
                onChange={e => setFormTA({ ...formTA, tahun_selesai: e.target.value })}
                required />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
            <button type="button" className="btn-secondary" onClick={() => setShowModalTA(false)}>Batal</button>
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? 'Menyimpan...' : 'Simpan'}
            </button>
          </div>
        </form>
      </Modal>

      {/* ================= Modal Semester ================= */}
      <Modal isOpen={showModalSemester} onClose={() => setShowModalSemester(false)}
        title="Tambah Semester" size="md">

        <form onSubmit={handleSubmitSemester} className="space-y-4">
          {valErr && <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">{valErr}</div>}

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">Tahun Ajaran *</label>
            <select className="input-field"
              value={formSemester.tahun_ajaran_id}
              onChange={e => setFormSemester({
                ...formSemester,
                tahun_ajaran_id: e.target.value
              })}
              required>
              <option value="">-- Pilih Tahun Ajaran --</option>
              {tahunAjaran.map(ta => (
                <option key={ta.id} value={ta.id}>{ta.nama}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">Semester *</label>
            <select className="input-field"
              value={formSemester.nama}
              onChange={e => setFormSemester({
                ...formSemester,
                nama: e.target.value
              })}
              required>
              <option value="">-- Pilih Semester --</option>
              <option value="Ganjil">Ganjil</option>
              <option value="Genap">Genap</option>
            </select>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
            <button type="button" className="btn-secondary" onClick={() => setShowModalSemester(false)}>Batal</button>
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? 'Menyimpan...' : 'Simpan'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default SemesterTahunAjaranPage;