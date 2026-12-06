import api from '../utils/api';

export const orangTuaService = {
  getAll: async (params) => {
    const response = await api.get('/orang-tua', { params });
    return response.data;
  },

  getById: async (id) => {
    const response = await api.get(`/orang-tua/${id}`);
    return response.data;
  },

  getAnak: async (orangTuaId) => {
    const response = await api.get(`/orang-tua/${orangTuaId}/siswa`);
    return response.data;
  },

  getAnakSaya: async () => {
    const response = await api.get('/orang-tua/saya/anak');
    return response.data;
  },

  create: async (data) => {
    const response = await api.post('/orang-tua', data);
    return response.data;
  },

  update: async (id, data) => {
    const response = await api.put(`/orang-tua/${id}`, data);
    return response.data;
  },

  delete: async (id) => {
    const response = await api.delete(`/orang-tua/${id}`);
    return response.data;
  },

  assignSiswa: async (orangTuaId, assignments) => {
    const response = await api.post(`/orang-tua/${orangTuaId}/assign-siswa`, {
      assignments,
    });
    return response.data;
  },
};
