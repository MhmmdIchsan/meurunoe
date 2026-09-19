import { useState, useEffect } from 'react';
import { useAuth, extractRole } from '../../context/AuthContext';
import { kelasService } from '../../services/kelasService';
import { guruService } from '../../services/guruService';
import { jurusanService } from "../../services/jurusanService";
import { tahunAjaranService } from "../../services/tahunAjaranService";
import LoadingSpinner from '../../components/Common/LoadingSpinner';
import Modal from '../../components/Common/Modal';
import Alert from '../../components/Common/Alert';
import PageHeader from '../../components/Common/PageHeader';
import StatCard from '../../components/Common/StatCard';
import ConfirmDialog from '../../components/Common/ConfirmDialog';

const TINGKAT_COLORS = {
  X: 'from-indigo-500 to-purple-500 shadow-indigo-500/30',
  XI: 'from-emerald-500 to-teal-500 shadow-emerald-500/30',
  XII: 'from-amber-500 to-orange-500 shadow-amber-500/30',
};

const namaArray = (res) =>
  Array.isArray(res) ? res : (res?.data || res?.kelas || res?.rows || []);

const KelasList = () => {
  const { user } = useAuth();
  const role = extractRole(user);
  const isAdmin = role === 'admin';
  const [kelas, setKelas] = useState([]);
  const [guru, setGuru] = useState([]);
  const [jurusanList, setJurusanList] = useState([]);
  const [taList, setTaList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [selectedKelas, setSelectedKelas] = useState(null);
  const [alert, setAlert] = useState({ show: false, type: '', message: '' });
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [formData, setFormData] = useState({
    nama: "",
    tingkat: "",
    jurusan_id: "",
    tahun_ajaran_id: "",
    wali_kelas_id: null
  });

  useEffect(() => {
    fetchData();
  }, []);

const fetchData = async () => {
    try {
      const [kelasRes, guruRes, jurusanRes, taRes] = await Promise.all([
        kelasService.getAll(),
        guruService.getAll({ page: 1, limit: 1000 }),
        jurusanService.getAll(),
        tahunAjaranService.getAll(),
      ]);

      setKelas(namaArray(kelasRes.data));
      setGuru(namaArray(guruRes.data));
      setJurusanList(namaArray(jurusanRes.data));
      setTaList(namaArray(taRes.data));
    } catch (error) {
      showAlert('error', 'Gagal memuat data');
    } finally {
      setLoading(false);
    }
  };

  const showAlert = (type, message) => {
    setAlert({ show: true, type, message });
    setTimeout(() => setAlert({ show: false, type: '', message: '' }), 3000);
  };

  const handleAdd = () => {
    setEditMode(false);
    setFormData({
      nama: '',
      tingkat: '',
      jurusan_id: '',
      tahun_ajaran_id: '',
      wali_kelas_id: ''
    });
    setShowModal(true);
  };

  const handleEdit = (item) => {
    setEditMode(true);
    setSelectedKelas(item);
    setFormData({
      nama: item.nama,
      tingkat: item.tingkat,
      jurusan_id: item.jurusan_id,
      tahun_ajaran_id: item.tahun_ajaran_id,
      wali_kelas_id: item.wali_kelas_id || null
    });
    setShowModal(true);
  };

  const handleDelete = async (id) => {
    setDeleting(true);
    try {
      await kelasService.delete(id);
      setDeleteTarget(null);
      showAlert('success', 'Kelas berhasil dihapus');
      fetchData();
    } catch (error) {
      setDeleteTarget(null);
      showAlert('error', error.response?.data?.message || 'Gagal menghapus kelas');
    } finally {
      setDeleting(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      const payload = {
        ...formData,
        jurusan_id: formData.jurusan_id ? Number(formData.jurusan_id) : null,
        tahun_ajaran_id: formData.tahun_ajaran_id ? Number(formData.tahun_ajaran_id) : null,
        wali_kelas_id: formData.wali_kelas_id ? Number(formData.wali_kelas_id) : null,
      };

      if (editMode) {
        await kelasService.update(selectedKelas.id, payload);
        showAlert('success', 'Kelas berhasil diupdate');
      } else {
        await kelasService.create(payload);
        showAlert('success', 'Kelas berhasil ditambahkan');
      }
      setShowModal(false);
      fetchData();
    } catch (error) {
      showAlert('error', error.response?.data?.message || 'Gagal menyimpan kelas');
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData(prev => ({
      ...prev,
      [name]:
        name === "jurusan_id" ||
        name === "tahun_ajaran_id" ||
        name === "wali_kelas_id"
          ? (value === "" ? "" : Number(value))
          : value
    }));
  };

  const tingkatStyle = (tingkat) =>
    TINGKAT_COLORS[tingkat] || TINGKAT_COLORS.X;

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
<div className="space-y-6 animate-in fade-in duration-300">
      <PageHeader
        icon="🏫"
        iconBg="from-indigo-600 to-violet-500 shadow-indigo-600/20"
        title="Data Kelas"
        subtitle={`Kelola struktur kelas, jurusan, dan wali kelas • ${kelas.length} kelas aktif`}
      >
        {isAdmin && (
          <button
            onClick={handleAdd}
            className="px-5 py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-500 hover:from-indigo-500 hover:to-violet-400 text-white font-bold text-sm shadow-md shadow-indigo-600/20 hover:scale-[1.02] active:scale-[0.98] transition-all duration-200"
          >
            ➕ Tambah Kelas
          </button>
        )}
      </PageHeader>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Kelas" value={kelas.length} sub="Rombongan belajar" color="indigo" icon="🏫" />
        <StatCard label="Tingkat X" value={kelas.filter(k => k.tingkat === 'X').length} color="blue" icon="1️⃣" />
        <StatCard label="Tingkat XI" value={kelas.filter(k => k.tingkat === 'XI').length} color="emerald" icon="2️⃣" />
        <StatCard label="Tingkat XII" value={kelas.filter(k => k.tingkat === 'XII').length} color="amber" icon="3️⃣" />
      </div>

      {alert.show && <Alert type={alert.type} message={alert.message} />}

      {/* Kelas Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {kelas.length === 0 ? (
          <div className="col-span-full card p-16 rounded-3xl text-center">
            <div className="text-6xl mb-3">🏫</div>
            <p className="text-slate-500 dark:text-slate-400 font-bold text-lg">Belum ada data kelas</p>
            <p className="text-slate-400 dark:text-slate-500 text-sm mt-1">Klik "Tambah Kelas" untuk membuat kelas pertama</p>
          </div>
        ) : (
          kelas.map((item) => {
            const noWali = !item.wali_kelas_id && !item.wali_kelas?.nama;
            return (
              <div
                key={item.id}
                className="card p-6 border border-slate-200 dark:border-slate-800 hover:-translate-y-1 hover:shadow-xl transition-all duration-300 group relative overflow-hidden rounded-2xl"
              >
                <div className="absolute top-0 right-0 w-40 h-40 bg-gradient-to-br from-indigo-500/5 to-transparent rounded-full blur-2xl pointer-events-none" />

                <div className="flex items-start justify-between mb-4 relative z-10">
                  <div className={`w-16 h-16 rounded-2xl bg-gradient-to-br ${tingkatStyle(item.tingkat)} flex items-center justify-center text-3xl shadow-lg group-hover:scale-110 transition-transform`}>
                    🏫
                  </div>
                  <div className="flex flex-col items-end gap-1.5">
                    <span className="px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 text-xs font-bold border border-indigo-100 dark:border-indigo-900/40">
                      {item.tahun_ajaran?.nama || '-'}
                    </span>
                    <span className={`px-3 py-1 rounded-full text-xs font-bold border ${
                      item.tingkat === 'X' ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border-blue-100 dark:border-blue-900/40'
                      : item.tingkat === 'XI' ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border-emerald-100 dark:border-emerald-900/40'
                      : 'bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border-amber-100 dark:border-amber-900/40'
                    }`}>
                      Tingkat {item.tingkat}
                    </span>
                  </div>
                </div>

                <h3 className="text-2xl font-extrabold text-slate-900 dark:text-white mb-1 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                  {item.nama}
                </h3>
                {item.jurusan && (
                  <p className="text-sm text-slate-500 dark:text-slate-400 font-medium mb-4">
                    {item.jurusan?.nama || '-'}
                  </p>
                )}

                <div className="space-y-2.5 mb-5 text-sm">
                  <div className="flex items-center gap-2.5">
                    <span className="w-7 h-7 shrink-0 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-xs">📚</span>
                    <span className="text-slate-400 dark:text-slate-500 font-semibold">Tingkat:</span>
                    <span className="font-bold text-slate-700 dark:text-slate-300">{item.tingkat}</span>
                  </div>
                  {item.jurusan && (
                    <div className="flex items-center gap-2.5">
                      <span className="w-7 h-7 shrink-0 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-xs">🧭</span>
                      <span className="text-slate-400 dark:text-slate-500 font-semibold">Jurusan:</span>
                      <span className="font-bold text-slate-700 dark:text-slate-300">{item.jurusan?.nama || '-'}</span>
                    </div>
                  )}
                  <div className="flex items-center gap-2.5">
                    <span className="w-7 h-7 shrink-0 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-xs">🧑‍🏫</span>
                    <span className="text-slate-400 dark:text-slate-500 font-semibold">Wali Kelas:</span>
                    {noWali ? (
                      <span className="px-2 py-0.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 text-xs font-bold">Belum ditentukan</span>
                    ) : (
                      <span className="font-bold text-slate-700 dark:text-slate-300">{item.wali_kelas?.nama || '-'}</span>
                    )}
                  </div>
                </div>

                {isAdmin && (
                  <div className="flex gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                    <button
                      onClick={() => handleEdit(item)}
                      className="flex-1 px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-indigo-500 hover:from-indigo-500 hover:to-indigo-400 text-white font-bold text-sm shadow-md shadow-indigo-600/20 hover:scale-[1.02] active:scale-[0.98] transition-all duration-200"
                    >
                      ✏️ Edit
                    </button>
                    <button
                      onClick={() => setDeleteTarget(item)}
                      className="flex-1 px-4 py-2.5 rounded-xl bg-gradient-to-r from-rose-600 to-red-500 hover:from-rose-500 hover:to-red-400 text-white font-bold text-sm shadow-md shadow-rose-600/20 hover:scale-[1.02] active:scale-[0.98] transition-all duration-200"
                    >
                      🗑️ Hapus
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Modal Form */}
      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title={editMode ? 'Edit Kelas' : 'Tambah Kelas'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">Nama Kelas *</label>
            <input
              type="text"
              name="nama"
              value={formData.nama}
              onChange={handleChange}
              className="input-field"
              placeholder="Contoh: X IPA 1"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">Tingkat *</label>
              <select
                name="tingkat"
                value={formData.tingkat}
                onChange={handleChange}
                className="input-field"
                required
              >
                <option value="">Pilih Tingkat</option>
                <option value="X">X</option>
                <option value="XI">XI</option>
                <option value="XII">XII</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">Jurusan *</label>
              <select
                name="jurusan_id"
                value={formData.jurusan_id}
                onChange={handleChange}
                className="input-field"
                required
              >
                <option value="">Pilih Jurusan</option>
                {jurusanList.map(j => (
                  <option key={j.id} value={j.id}>
                    {j.nama}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">Tahun Ajaran *</label>
            <select
              name="tahun_ajaran_id"
              value={formData.tahun_ajaran_id}
              onChange={handleChange}
              className="input-field"
              required
            >
              <option value="">Pilih Tahun Ajaran</option>
              {taList.map(t => (
                <option key={t.id} value={t.id}>
                  {t.nama}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">Wali Kelas</label>
            <select
              name="wali_kelas_id"
              value={formData.wali_kelas_id}
              onChange={handleChange}
              className="input-field"
            >
              <option value="">Pilih Wali Kelas</option>
              {guru.map((g) => (
                <option key={g.id} value={g.id}>{g.nama}</option>
              ))}
            </select>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setShowModal(false)}
              className="btn-secondary"
            >
              Batal
            </button>
            <button type="submit" className="btn-primary">
              {editMode ? 'Update' : 'Simpan'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={!!deleteTarget}
        title="Hapus Kelas"
        message={`Yakin ingin menghapus kelas "${deleteTarget?.nama}"?\\nSeluruh data yang terkait dengan kelas ini akan terpengaruh.`}
        loading={deleting}
        onConfirm={() => handleDelete(deleteTarget.id)}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

export default KelasList;