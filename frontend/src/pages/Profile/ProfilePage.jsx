import { useState, useRef, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth, extractRole } from '../../context/AuthContext';
import { profileService } from '../../services/profileService';
import LoadingSpinner from '../../components/Common/LoadingSpinner';

const ROLE_LABEL = {
  admin: 'Admin Sekolah',
  'kepala_sekolah': 'Kepala Sekolah',
  kepala_sekolah: 'Kepala Sekolah',
  guru: 'Guru',
  'wali_kelas': 'Wali Kelas',
  wali_kelas: 'Wali Kelas',
  siswa: 'Siswa',
  'orang_tua': 'Orang Tua',
  orang_tua: 'Orang Tua',
};

export default function ProfilePage() {
  const { user, updateUser } = useAuth();
  const location  = useLocation();
  const fileInputRef = useRef(null);

  // Buka tab tertentu via location.state (misal dari Header dropdown "Ganti Password")
  const [activeTab, setActiveTab] = useState(location.state?.tab || 'profile');
  const [loading, setLoading]     = useState(false);
  const [fetching, setFetching]   = useState(true);
  const [message, setMessage]     = useState({ type: '', text: '' });

  // Data profil dari backend
  const [profile, setProfile] = useState(null);

  // Form states
  const [profileForm, setProfileForm] = useState({ nama: '', telepon: '' });
  const [passwordForm, setPasswordForm] = useState({
    password_lama: '',
    password_baru: '',
    konfirmasi_password: '',
  });

  // Foto states
  const [fotoPreview, setFotoPreview]     = useState(null);
  const [fotoFile, setFotoFile]           = useState(null);
  const [uploadingFoto, setUploadingFoto] = useState(false);

  // ─── Fetch profil dari backend ────────────────────────────────────────────
  useEffect(() => {
    async function loadProfile() {
      try {
        const res  = await profileService.getProfile();
        const data = res.data || res;
        setProfile(data);
        setProfileForm({ nama: data.nama || '', telepon: data.telepon || '' });
      } catch {
        showMessage('error', 'Gagal memuat data profil');
      } finally {
        setFetching(false);
      }
    }
    loadProfile();
  }, []);

  function showMessage(type, text) {
    setMessage({ type, text });
    setTimeout(() => setMessage({ type: '', text: '' }), 4000);
  }

  const role      = extractRole(user);
  const roleLabel = ROLE_LABEL[role] || role || '-';
  const initials  = (profile?.nama || user?.nama || 'U')
    .split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();

  // Foto yang ditampilkan: preview lokal > foto dari backend
  const displayFoto = fotoPreview || profile?.foto_profil || null;

  // ─── Edit Profil ──────────────────────────────────────────────────────────
  async function handleSaveProfile(e) {
    e.preventDefault();
    if (!profileForm.nama.trim()) {
      showMessage('error', 'Nama tidak boleh kosong');
      return;
    }
    setLoading(true);
    try {
      const res     = await profileService.updateProfile({
        nama:    profileForm.nama.trim(),
        telepon: profileForm.telepon.trim(),
      });
      const updated = res.data || res;

      // Update local state
      setProfile(prev => ({ ...prev, ...updated }));

      // ✅ Update AuthContext → Header langsung re-render
      updateUser({ nama: updated.nama || profileForm.nama.trim() });

      showMessage('success', 'Profil berhasil diperbarui!');
    } catch (err) {
      showMessage('error', err?.response?.data?.message || 'Gagal memperbarui profil');
    } finally {
      setLoading(false);
    }
  }

  // ─── Ganti Password ───────────────────────────────────────────────────────
  async function handleChangePassword(e) {
    e.preventDefault();
    const { password_lama, password_baru, konfirmasi_password } = passwordForm;

    if (!password_lama || !password_baru || !konfirmasi_password) {
      showMessage('error', 'Semua field password harus diisi');
      return;
    }
    if (password_baru.length < 8) {
      showMessage('error', 'Password baru minimal 8 karakter');
      return;
    }
    if (password_baru !== konfirmasi_password) {
      showMessage('error', 'Konfirmasi password tidak cocok');
      return;
    }

    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const res   = await fetch('/api/v1/auth/change-password', {
        method:  'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization:  `Bearer ${token}`,
        },
        body: JSON.stringify({ password_lama, password_baru }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Gagal mengubah password');

      setPasswordForm({ password_lama: '', password_baru: '', konfirmasi_password: '' });
      showMessage('success', 'Password berhasil diubah!');
    } catch (err) {
      showMessage('error', err.message || 'Gagal mengubah password');
    } finally {
      setLoading(false);
    }
  }

  // ─── Foto Profil ──────────────────────────────────────────────────────────
  function handleFotoChange(e) {
    const file = e.target.files[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      showMessage('error', 'File harus berupa gambar (JPG, PNG, WebP)');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      showMessage('error', 'Ukuran foto maksimal 2MB');
      return;
    }

    setFotoFile(file);
    const reader = new FileReader();
    reader.onload = ev => setFotoPreview(ev.target.result);
    reader.readAsDataURL(file);
  }

  async function handleSaveFoto() {
    if (!fotoFile) return;
    setUploadingFoto(true);
    try {
      const res  = await profileService.uploadFoto(fotoFile);
      const data = res.data || res;
      const fotoUrl = data.foto_profil;

      // Update local state
      setProfile(prev => ({ ...prev, foto_profil: fotoUrl }));

      // ✅ Update AuthContext → Header langsung tampilkan foto baru
      updateUser({ foto_profil: fotoUrl });

      // Bersihkan preview
      setFotoPreview(null);
      setFotoFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';

      showMessage('success', 'Foto profil berhasil diperbarui!');
    } catch (err) {
      showMessage('error', err?.response?.data?.message || 'Gagal mengupload foto');
    } finally {
      setUploadingFoto(false);
    }
  }

  function handleCancelFoto() {
    setFotoPreview(null);
    setFotoFile(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  async function handleRemoveFoto() {
    if (!window.confirm('Hapus foto profil?')) return;
    setUploadingFoto(true);
    try {
      await profileService.deleteFoto();

      // Update local state
      setProfile(prev => ({ ...prev, foto_profil: '' }));

      // ✅ Update AuthContext → Header kembali ke inisial
      updateUser({ foto_profil: '' });

      showMessage('success', 'Foto profil dihapus');
    } catch {
      showMessage('error', 'Gagal menghapus foto');
    } finally {
      setUploadingFoto(false);
    }
  }

  // ─── Loading ──────────────────────────────────────────────────────────────
  if (fetching) {
    return (
      <div className="flex items-center justify-center h-96">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  // ─── Render ───────────────────────────────────────────────────────────────
  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-in fade-in duration-300">
      <div>
        <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">Profil Saya</h1>
        <p className="text-slate-500 dark:text-slate-400 mt-1 font-medium">Kelola informasi akun, foto profil, dan keamanan password Anda.</p>
      </div>

      {/* Alert */}
      {message.text && (
        <div className={`p-4 rounded-2xl text-sm font-semibold border ${
          message.type === 'success'
            ? 'bg-green-50/80 border-green-200 text-green-800 dark:bg-green-950/40 dark:border-green-800/60 dark:text-green-300'
            : 'bg-red-50/80 border-red-200 text-red-800 dark:bg-red-950/40 dark:border-red-800/60 dark:text-red-300'
        }`}>
          {message.type === 'success' ? '✅ ' : '❌ '}{message.text}
        </div>
      )}

      {/* Summary Card */}
      <div className="card p-6 flex flex-col sm:flex-row items-center gap-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-lg">
        <div className="relative flex-shrink-0">
          {displayFoto ? (
            <img
              src={displayFoto}
              alt="Foto Profil"
              className="w-24 h-20 sm:w-20 sm:h-20 rounded-full object-cover border-4 border-indigo-500 shadow-md"
            />
          ) : (
            <div className="w-20 h-20 rounded-full bg-gradient-to-tr from-indigo-600 to-pink-500 flex items-center justify-center text-white text-2xl font-black border-4 border-indigo-500 shadow-md">
              {initials}
            </div>
          )}
          {fotoPreview && (
            <span className="absolute -bottom-1 -right-1 bg-amber-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full shadow">
              Pratinjau
            </span>
          )}
        </div>
        <div className="flex-1 text-center sm:text-left">
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">{profile?.nama || '-'}</h2>
          <p className="text-slate-500 dark:text-slate-400 text-sm font-semibold mt-0.5">{profile?.email || '-'}</p>
          {profile?.telepon && (
            <p className="text-slate-500 dark:text-slate-400 text-sm font-medium mt-1">📞 {profile.telepon}</p>
          )}
          <span className="inline-block mt-3 px-3 py-1 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 text-xs font-bold rounded-xl border border-indigo-100 dark:border-indigo-900/40 uppercase">
            {roleLabel}
          </span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1.5 bg-slate-100 dark:bg-slate-950/80 p-1.5 rounded-2xl w-fit border border-slate-200/60 dark:border-slate-800/60 shadow-inner">
        {[
          { id: 'profile',  label: '👤 Edit Profil' },
          { id: 'foto',     label: '🖼️ Foto Profil' },
          { id: 'password', label: '🔒 Ganti Password' },
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-5 py-2.5 rounded-xl text-sm font-bold transition-all ${
              activeTab === tab.id
                ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* ── Tab: Edit Profil ── */}
      {activeTab === 'profile' && (
        <div className="card p-6 sm:p-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-xl">
          <h3 className="text-lg font-extrabold text-slate-900 dark:text-white mb-6">Informasi Profil</h3>
          <form onSubmit={handleSaveProfile} className="space-y-5">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">
                Nama Lengkap <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={profileForm.nama}
                onChange={e => setProfileForm(p => ({ ...p, nama: e.target.value }))}
                className="input w-full"
                placeholder="Masukkan nama lengkap"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">Email</label>
              <input
                type="text"
                value={profile?.email || '-'}
                disabled
                className="input w-full bg-slate-100 dark:bg-slate-900/40 text-slate-500 dark:text-slate-400 cursor-not-allowed"
              />
              <p className="text-xs text-slate-400 mt-1.5 font-medium">Email tidak dapat diubah</p>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">Nomor Telepon</label>
              <input
                type="tel"
                value={profileForm.telepon}
                onChange={e => setProfileForm(p => ({ ...p, telepon: e.target.value }))}
                className="input w-full"
                placeholder="Contoh: 08123456789"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">Role</label>
              <input
                type="text"
                value={roleLabel}
                disabled
                className="input w-full bg-slate-100 dark:bg-slate-900/40 text-slate-500 dark:text-slate-400 cursor-not-allowed"
              />
            </div>

            <div className="flex justify-end pt-2">
              <button type="submit" disabled={loading} className="px-6 py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-indigo-500 hover:from-indigo-500 hover:to-indigo-400 text-white font-bold text-sm shadow-md shadow-indigo-600/20 hover:scale-[1.02] active:scale-[0.98] transition-all duration-200 disabled:opacity-50 disabled:pointer-events-none">
                {loading ? 'Menyimpan...' : 'Simpan Perubahan'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ── Tab: Foto Profil ── */}
      {activeTab === 'foto' && (
        <div className="card p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-xl">
          <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-6">Foto Profil</h3>
          <div className="flex flex-col items-center gap-6">
            <div className="relative">
              {displayFoto ? (
                <img
                  src={displayFoto}
                  alt="Foto Profil"
                  className="w-36 h-36 rounded-full object-cover border-4 border-indigo-500 shadow-xl"
                />
              ) : (
                <div className="w-36 h-36 rounded-full bg-gradient-to-tr from-indigo-600 to-pink-500 flex items-center justify-center text-white text-4xl font-black border-4 border-indigo-500 shadow-xl">
                  {initials}
                </div>
              )}
              {fotoPreview && (
                <div className="absolute inset-0 rounded-full ring-4 ring-amber-500 ring-offset-2 dark:ring-offset-slate-900 pointer-events-none" />
              )}
            </div>

            <div
              className="w-full border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center cursor-pointer hover:border-indigo-500 hover:bg-indigo-50/50 dark:hover:bg-indigo-950/20 transition-all"
              onClick={() => fileInputRef.current?.click()}
            >
              <div className="text-5xl mb-3">📁</div>
              <p className="text-slate-800 dark:text-slate-200 font-bold text-base">Klik untuk pilih foto</p>
              <p className="text-slate-400 text-xs mt-1.5 font-semibold">JPG, PNG, WebP — Maksimal 2MB</p>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={handleFotoChange}
              />
            </div>

            {fotoPreview ? (
              <div className="flex gap-3">
                <button onClick={handleSaveFoto} disabled={uploadingFoto} className="px-6 py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-green-500 hover:from-emerald-500 hover:to-green-400 text-white font-bold text-sm shadow-md shadow-emerald-600/20 hover:scale-[1.02] active:scale-[0.98] transition-all duration-200 disabled:opacity-50 disabled:pointer-events-none">
                  {uploadingFoto ? 'Mengupload...' : '✅ Simpan Foto'}
                </button>
                <button onClick={handleCancelFoto} className="btn-secondary px-6 font-bold">Batal</button>
              </div>
            ) : profile?.foto_profil ? (
              <button onClick={handleRemoveFoto} disabled={uploadingFoto} className="text-sm font-bold text-rose-600 dark:text-rose-400 hover:underline">
                🗑️ Hapus foto profil
              </button>
            ) : null}

            <p className="text-xs text-slate-400 dark:text-slate-500 font-semibold mt-2">
              Foto disimpan di server dan dapat diakses dari perangkat manapun
            </p>
          </div>
        </div>
      )}

      {/* ── Tab: Ganti Password ── */}
      {activeTab === 'password' && (
        <div className="card p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-xl">
          <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-6">Ganti Password</h3>
          <form onSubmit={handleChangePassword} className="space-y-5">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">
                Password Lama <span className="text-rose-500">*</span>
              </label>
              <PasswordInput
                value={passwordForm.password_lama}
                onChange={v => setPasswordForm(p => ({ ...p, password_lama: v }))}
                placeholder="Masukkan password lama"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">
                Password Baru <span className="text-rose-500">*</span>
              </label>
              <PasswordInput
                value={passwordForm.password_baru}
                onChange={v => setPasswordForm(p => ({ ...p, password_baru: v }))}
                placeholder="Minimal 8 karakter"
              />
              {passwordForm.password_baru && (
                <PasswordStrength password={passwordForm.password_baru} />
              )}
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">
                Konfirmasi Password Baru <span className="text-rose-500">*</span>
              </label>
              <PasswordInput
                value={passwordForm.konfirmasi_password}
                onChange={v => setPasswordForm(p => ({ ...p, konfirmasi_password: v }))}
                placeholder="Ulangi password baru"
              />
              {passwordForm.konfirmasi_password && (
                <p className={`text-xs font-bold mt-2 ${
                  passwordForm.password_baru === passwordForm.konfirmasi_password
                    ? 'text-emerald-500' : 'text-rose-500'
                }`}>
                  {passwordForm.password_baru === passwordForm.konfirmasi_password
                    ? '✅ Password cocok' : '❌ Password tidak cocok'}
                </p>
              )}
            </div>

            <div className="bg-indigo-500/10 border border-indigo-500/20 dark:border-indigo-500/30 rounded-2xl p-5 text-sm text-slate-600 dark:text-slate-300">
              <p className="font-bold text-slate-800 dark:text-slate-100 mb-1.5">Tips keamanan password:</p>
              <ul className="list-disc list-inside space-y-1 font-semibold text-xs">
                <li>Minimal 8 karakter</li>
                <li>Kombinasi huruf besar, kecil, dan angka</li>
                <li>Jangan gunakan informasi pribadi</li>
              </ul>
            </div>

            <div className="flex justify-end pt-2">
              <button type="submit" disabled={loading} className="px-6 py-3 rounded-xl bg-gradient-to-r from-rose-600 to-red-500 hover:from-rose-500 hover:to-red-400 text-white font-bold text-sm shadow-md shadow-rose-600/20 hover:scale-[1.02] active:scale-[0.98] transition-all duration-200 disabled:opacity-50 disabled:pointer-events-none">
                {loading ? 'Menyimpan...' : 'Ubah Password'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

// ─── Sub-components ────────────────────────────────────────────────────────

function PasswordInput({ value, onChange, placeholder }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input
        type={show ? 'text' : 'password'}
        value={value}
        onChange={e => onChange(e.target.value)}
        className="input w-full pr-10"
        placeholder={placeholder}
      />
      <button
        type="button"
        onClick={() => setShow(!show)}
        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
      >
        {show ? '🙈' : '👁️'}
      </button>
    </div>
  );
}

function PasswordStrength({ password }) {
  let strength = 0;
  if (password.length >= 8)          strength++;
  if (password.length >= 12)         strength++;
  if (/[A-Z]/.test(password))        strength++;
  if (/[0-9]/.test(password))        strength++;
  if (/[^A-Za-z0-9]/.test(password)) strength++;

  const levels = [
    { label: 'Sangat Lemah', color: 'bg-red-500',   text: 'text-red-500' },
    { label: 'Lemah',        color: 'bg-orange-400', text: 'text-orange-400' },
    { label: 'Cukup',        color: 'bg-yellow-400', text: 'text-yellow-400' },
    { label: 'Kuat',         color: 'bg-blue-500',   text: 'text-blue-500' },
    { label: 'Sangat Kuat',  color: 'bg-green-500',  text: 'text-green-500' },
  ];
  const lvl = levels[Math.min(strength, 4)];

  return (
    <div className="mt-2">
      <div className="flex gap-1 mb-1">
        {[0,1,2,3,4].map(i => (
          <div key={i} className={`h-1 flex-1 rounded-full transition-all ${i < strength ? lvl.color : 'bg-gray-200'}`} />
        ))}
      </div>
      <p className={`text-xs ${lvl.text}`}>{lvl.label}</p>
    </div>
  );
}