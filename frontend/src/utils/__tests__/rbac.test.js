import test from 'node:test';
import assert from 'node:assert/strict';
import { extractRole, filterMenuByRole } from '../rbac.js';

test('extractRole handles string, nama_role, nama, name, and empty', () => {
  assert.equal(extractRole(null), '');
  assert.equal(extractRole({}), '');
  assert.equal(extractRole({ role: 'ADMIN' }), 'admin');
  assert.equal(extractRole({ role: { nama_role: 'Wali_Kelas' } }), 'wali_kelas');
  assert.equal(extractRole({ role: { nama: 'kepala_sekolah' } }), 'kepala_sekolah');
  assert.equal(extractRole({ role: { name: 'siswa' } }), 'siswa');
});

test('filterMenuByRole never leaks menu when role is empty', () => {
  assert.deepEqual(filterMenuByRole(''), []);
  assert.deepEqual(filterMenuByRole(null), []);
  assert.deepEqual(filterMenuByRole('unknown_role'), []);
});

test('siswa sees Nilai Saya, Rapor, Jadwal, E-Learning and not Users/Audit Log', () => {
  const paths = filterMenuByRole('siswa').map(m => m.path);
  assert.ok(paths.includes('/nilai-saya'));
  assert.ok(paths.includes('/rapor'));
  assert.ok(paths.includes('/jadwal'));
  assert.ok(paths.includes('/elearning'));
  assert.ok(!paths.includes('/users'));
  assert.ok(!paths.includes('/audit-log'));
  assert.ok(!paths.includes('/nilai'));
});

test('admin sees Analytics and Audit Log; kepala_sekolah sees Analytics but not Audit Log', () => {
  const adminPaths = filterMenuByRole('admin').map(m => m.path);
  assert.ok(adminPaths.includes('/analytics'));
  assert.ok(adminPaths.includes('/audit-log'));

  const kepsekPaths = filterMenuByRole('kepala_sekolah').map(m => m.path);
  assert.ok(kepsekPaths.includes('/analytics'));
  assert.ok(!kepsekPaths.includes('/audit-log'));
  assert.ok(!kepsekPaths.includes('/users'));
});
