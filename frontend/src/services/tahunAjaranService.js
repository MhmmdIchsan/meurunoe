import api from '../utils/api';

export const tahunAjaranService = {
  getAll: async () => {
    const res = await api.get('/tahun-ajaran');
    return res.data;
  },
  getById: async (id) => {
    const res = await api.get(`/tahun-ajaran/${id}`);
    return res.data;
  },
  create: async (data) => {
    const res = await api.post('/tahun-ajaran', data);
    return res.data;
  },
  update: async (id, data) => {
    const res = await api.put(`/tahun-ajaran/${id}`, data);
    return res.data;
  },
  delete: async (id) => {
    const res = await api.delete(`/tahun-ajaran/${id}`);
    return res.data;
  },
};
