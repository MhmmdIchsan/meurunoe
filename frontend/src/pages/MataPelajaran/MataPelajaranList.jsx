import { useEffect, useState } from "react";
import { mataPelajaranService } from "../../services/mataPelajaranService";
import Modal from "../../components/Common/Modal";
import Alert from "../../components/Common/Alert";
import LoadingSpinner from "../../components/Common/LoadingSpinner";
import PageHeader from "../../components/Common/PageHeader";
import StatCard from "../../components/Common/StatCard";
import ConfirmDialog from "../../components/Common/ConfirmDialog";

const MAPEL_GRADIENTS = [
  { bg: 'from-indigo-500 to-purple-500', soft: 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 border-indigo-100 dark:border-indigo-900/40' },
  { bg: 'from-emerald-500 to-teal-500', soft: 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border-emerald-100 dark:border-emerald-900/40' },
  { bg: 'from-rose-500 to-pink-500', soft: 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border-rose-100 dark:border-rose-900/40' },
  { bg: 'from-amber-500 to-orange-500', soft: 'bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border-amber-100 dark:border-amber-900/40' },
  { bg: 'from-blue-500 to-cyan-500', soft: 'bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border-blue-100 dark:border-blue-900/40' },
  { bg: 'from-fuchsia-500 to-purple-500', soft: 'bg-fuchsia-50 dark:bg-fuchsia-950/40 text-fuchsia-600 dark:text-fuchsia-400 border-fuchsia-100 dark:border-fuchsia-900/40' },
];

const namaArray = (res) => (Array.isArray(res) ? res : (res?.data || res?.mapel || []));

const MataPelajaranList = () => {
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [selected, setSelected] = useState(null);
  const [alert, setAlert] = useState({ show: false, type: "", message: "" });
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [search, setSearch] = useState("");

  const [formData, setFormData] = useState({
    kode: "",
    nama: "",
    kkm: 75
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const res = await mataPelajaranService.getAll();
      setList(namaArray(res.data));
    } catch {
      showAlert("error", "Gagal memuat data");
    } finally {
      setLoading(false);
    }
  };

  const showAlert = (type, message) => {
    setAlert({ show: true, type, message });
    setTimeout(() => setAlert({ show: false }), 3000);
  };

  const handleAdd = () => {
    setEditMode(false);
    setFormData({ kode: "", nama: "", kkm: 75 });
    setShowModal(true);
  };

  const handleEdit = (item) => {
    setEditMode(true);
    setSelected(item);
    setFormData({
      kode: item.kode || "",
      nama: item.nama || "",
      kkm: item.kkm ?? 75
    });
    setShowModal(true);
  };

  const handleDelete = async (id) => {
    setDeleting(true);
    try {
      await mataPelajaranService.delete(id);
      setDeleteTarget(null);
      showAlert("success", "Mata pelajaran berhasil dihapus");
      fetchData();
    } catch (err) {
      setDeleteTarget(null);
      showAlert("error", err.response?.data?.message || "Gagal menghapus");
    } finally {
      setDeleting(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        kode: formData.kode,
        nama: formData.nama,
        kkm: Number(formData.kkm),
      };

      if (editMode) {
        await mataPelajaranService.update(selected.id, payload);
        showAlert("success", "Mata pelajaran berhasil diupdate");
      } else {
        await mataPelajaranService.create(payload);
        showAlert("success", "Mata pelajaran berhasil ditambahkan");
      }
      setShowModal(false);
      fetchData();
    } catch (err) {
      showAlert("error", err.response?.data?.message || "Gagal menyimpan");
    }
  };

  const gradientFor = (id) => MAPEL_GRADIENTS[Number(id) % MAPEL_GRADIENTS.length];

  const filtered = list.filter(mp =>
    !search ||
    mp.nama?.toLowerCase().includes(search.toLowerCase()) ||
    mp.kode?.toLowerCase().includes(search.toLowerCase())
  );

  const avgKkm = list.length > 0
    ? Math.round(list.reduce((acc, mp) => acc + (Number(mp.kkm) || 0), 0) / list.length)
    : 0;

  const kkmColor = (kkm) => {
    const v = Number(kkm) || 0;
    if (v >= 85) return 'bg-emerald-500';
    if (v >= 75) return 'bg-blue-500';
    if (v >= 65) return 'bg-amber-500';
    return 'bg-rose-500';
  };

  if (loading) {
    return (
      <div className="flex justify-center h-96 items-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <PageHeader
        icon="📚"
        iconBg="from-blue-500 to-cyan-500 shadow-blue-500/20"
        title="Mata Pelajaran"
        subtitle={`Kelola kurikulum dan KKM mata pelajaran • ${list.length} mapel terdaftar`}
      >
        <button
          onClick={handleAdd}
          className="px-5 py-3 rounded-xl bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-400 hover:to-cyan-400 text-white font-bold text-sm shadow-md shadow-blue-500/20 hover:scale-[1.02] active:scale-[0.98] transition-all duration-200"
        >
          ➕ Tambah Mapel
        </button>
      </PageHeader>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard label="Total Mapel" value={list.length} sub="Mata pelajaran aktif" color="blue" icon="📚" />
        <StatCard label="Rata-rata KKM" value={avgKkm} sub="Nilai ketuntasan minimal" color="emerald" icon="🎯" />
        <StatCard label="Mapel Ber-KKM ≥ 75" value={list.filter(mp => (Number(mp.kkm) || 0) >= 75).length} sub="Standar nasional" color="amber" icon="✔️" />
      </div>

      {alert.show && <Alert type={alert.type} message={alert.message} />}

      {/* Search Bar */}
      <div className="card p-4 flex flex-col md:flex-row gap-3 rounded-2xl border border-slate-200 dark:border-slate-800">
        <div className="relative flex-1">
          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">🔍</span>
          <input
            type="text"
            placeholder="Cari nama atau kode mata pelajaran..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="input-field pl-11"
          />
        </div>
        {search && (
          <button
            onClick={() => setSearch("")}
            className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            Reset
          </button>
        )}
      </div>

      {/* Cards Grid */}
      {filtered.length === 0 ? (
        <div className="card p-16 rounded-3xl text-center">
          <div className="text-6xl mb-3">📚</div>
          <p className="text-slate-500 dark:text-slate-400 font-bold text-lg">
            {search ? "Tidak ada mata pelajaran yang cocok" : "Belum ada mata pelajaran"}
          </p>
          <p className="text-slate-400 dark:text-slate-500 text-sm mt-1">
            {search ? "Coba ubah kata kunci pencarian" : 'Klik "Tambah Mapel" untuk menambahkan data pertama'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((mp) => {
            const g = gradientFor(mp.id);
            const kkm = Number(mp.kkm) || 0;
            return (
              <div
                key={mp.id}
                className="card p-6 border border-slate-200 dark:border-slate-800 hover:-translate-y-1 hover:shadow-xl transition-all duration-300 group relative overflow-hidden rounded-2xl"
              >
                <div className="absolute -top-10 -right-10 w-36 h-36 bg-gradient-to-br from-blue-500/5 to-transparent rounded-full blur-2xl pointer-events-none" />

                <div className="flex items-center justify-between mb-4 relative z-10">
                  <div className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${g.bg} flex items-center justify-center text-2xl shadow-lg group-hover:scale-110 transition-transform`}>
                    📖
                  </div>
                  <span className={`px-3 py-1 rounded-full text-xs font-black border ${g.soft}`}>
                    {mp.kode}
                  </span>
                </div>

                <h3 className="text-lg font-extrabold text-slate-900 dark:text-white mb-4 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                  {mp.nama}
                </h3>

                <div className="mb-4">
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">KKM</span>
                    <span className="font-black text-slate-700 dark:text-slate-300">{kkm}</span>
                  </div>
                  <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${kkmColor(kkm)} transition-all duration-500 group-hover:scale-x-105`}
                      style={{ width: `${Math.min(100, kkm)}%` }}
                    />
                  </div>
                </div>

                <div className="flex gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                  <button
                    onClick={() => handleEdit(mp)}
                    className="flex-1 px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-500 hover:from-blue-500 hover:to-indigo-400 text-white font-bold text-sm shadow-md shadow-blue-600/20 hover:scale-[1.02] active:scale-[0.98] transition-all duration-200"
                  >
                    ✏️ Edit
                  </button>
                  <button
                    onClick={() => setDeleteTarget(mp)}
                    className="flex-1 px-4 py-2 rounded-xl bg-gradient-to-r from-rose-600 to-red-500 hover:from-rose-500 hover:to-red-400 text-white font-bold text-sm shadow-md shadow-rose-600/20 hover:scale-[1.02] active:scale-[0.98] transition-all duration-200"
                  >
                    🗑️ Hapus
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title={editMode ? "Edit Mata Pelajaran" : "Tambah Mata Pelajaran"}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">Kode Mapel *</label>
            <input
              type="text"
              placeholder="Contoh: MTK"
              className="input-field"
              value={formData.kode}
              onChange={(e) => setFormData({ ...formData, kode: e.target.value })}
              required
              maxLength={10}
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">Nama Mata Pelajaran *</label>
            <input
              type="text"
              placeholder="Contoh: Matematika"
              className="input-field"
              value={formData.nama}
              onChange={(e) => setFormData({ ...formData, nama: e.target.value })}
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">KKM <span className="font-normal normal-case text-slate-400">(0 - 100)</span></label>
            <input
              type="number"
              placeholder="75"
              min={0}
              max={100}
              className="input-field"
              value={formData.kkm}
              onChange={(e) => setFormData({ ...formData, kkm: e.target.value })}
            />
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
            <button type="button" onClick={() => setShowModal(false)} className="btn-secondary">
              Batal
            </button>
            <button type="submit" className="btn-primary">
              {editMode ? "Update" : "Simpan"}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={!!deleteTarget}
        title="Hapus Mata Pelajaran"
        message={`Yakin ingin menghapus mata pelajaran "${deleteTarget?.nama}"?\\nTindakan ini tidak dapat dibatalkan.`}
        loading={deleting}
        onConfirm={() => handleDelete(deleteTarget.id)}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

export default MataPelajaranList;