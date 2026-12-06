import api from '../utils/api';

export const auditLogService = {
  getAll: async (params) => {
    const res = await api.get('/activity-logs', { params });
    return res.data;
  },
};
