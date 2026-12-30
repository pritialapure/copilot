import { useQuery } from '@tanstack/react-query';
import client from './client';

// ==================== AUTH API ====================

export const authApi = {
  register: (data) =>
    client.post('/auth/register', data).then((r) => r.data),

  login: (data) =>
    client.post('/auth/login', data).then((r) => r.data),

  getCurrentUser: () =>
    client.get('/auth/me').then((r) => r.data),
};


// ==================== PROFILE API ====================

export const profileApi = {
  get: () =>
    client.get('/profile').then((r) => r.data),

  update: (data) =>
    client.put('/profile', data).then((r) => r.data),

  history: () =>
    client.get('/profile/history').then((r) => r.data),

  uploadResume: (file, label = '') => {
    const formData = new FormData();

    formData.append('resume', file);
    if (label) {
      formData.append('label', label);
    }

    return client.post(
      '/profile/upload-resume',
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      }
    ).then((r) => r.data);
  },

  setDefaultResume: (resumeId) =>
    client.patch(`/profile/resumes/${resumeId}/default`).then((r) => r.data),

  deleteResume: (resumeId) =>
    client.delete(`/profile/resumes/${resumeId}`).then((r) => r.data),

  updatePreferences: (preferences) =>
    client
      .patch('/profile/preferences', preferences)
      .then((r) => r.data),
};


// ==================== INTERNSHIP API ====================

export const internshipApi = {
  list: () =>
    client.get('/internships').then((r) => r.data),

  get: (id) =>
    client.get(`/internships/${id}`).then((r) => r.data),

  sync: () =>
    client.post('/internships/sync').then((r) => r.data),

  parseEmail: (data) =>
    client.post('/internships/parse-email', data).then((r) => r.data),

  verify: (id, data) =>
    client.patch(`/internships/${id}/verify`, data).then((r) => r.data),
};


// ==================== MATCH API ====================

export const matchApi = {
  list: () =>
    client.get('/matches').then((r) => r.data),

  generate: () =>
    client.post('/matches/generate').then((r) => r.data),
};


// ==================== APPLICATION API ====================

export const applicationApi = {
  list: () =>
    client.get('/applications').then((r) => r.data),

  create: (data) =>
    client.post('/applications', data).then((r) => r.data),

  update: (id, data) =>
    client.patch(`/applications/${id}`, data).then((r) => r.data),

  remove: (id) =>
    client.delete(`/applications/${id}`).then((r) => r.data),
};


// ==================== SKILL GAP API ====================

export const skillGapApi = {
  get: (internshipId) =>
    client
      .get(`/skill-gap/${internshipId}`)
      .then((r) => r.data),
};


// ==================== NOTIFICATION API ====================

export const notificationApi = {
  list: () =>
    client.get('/notifications').then((r) => r.data),

  read: (id) =>
    client
      .post(`/notifications/${id}/read`)
      .then((r) => r.data),
};


// ==================== PLACEMENT CALENDAR EVENTS ====================

export const eventApi = {
  list: () =>
    client.get('/events').then((r) => r.data),

  create: (data) =>
    client.post('/events', data).then((r) => r.data),

  update: (id, data) =>
    client.patch(`/events/${id}`, data).then((r) => r.data),

  remove: (id) =>
    client.delete(`/events/${id}`).then((r) => r.data),

  syncDrives: () =>
    client.post('/events/sync-drives').then((r) => r.data),
};

// ==================== DASHBOARD API ====================

export const dashboardApi = {
  summary: () =>
    client.get('/dashboard/summary').then((r) => r.data),
};

// ==================== ANALYTICS API ====================

export const analyticsApi = {
  get: () =>
    client.get('/analytics').then((r) => r.data),
};

// ==================== APPLICATION MATERIALS / RESUME TAILORING ====================

export const applicationMaterialApi = {
  list: (internshipId = '') =>
    client
      .get('/application-materials', { params: internshipId ? { internshipId } : {} })
      .then((r) => r.data),

  generate: ({ internshipId, baseResumeId = '', jdText = '' }) =>
    client
      .post('/application-materials/generate', { internshipId, baseResumeId, jdText })
      .then((r) => r.data),

  update: (id, data) =>
    client.patch(`/application-materials/${id}`, data).then((r) => r.data),

  approve: (resumeVersionId) =>
    client.post('/application-materials/approve', { resumeVersionId }).then((r) => r.data),

  parseJdPdf: (file, internshipId = '', saveToDrive = false) => {
    const formData = new FormData();
    formData.append('jd', file);
    if (internshipId) formData.append('internshipId', internshipId);
    if (saveToDrive) formData.append('saveToDrive', 'true');
    return client
      .post('/application-materials/parse-jd-pdf', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then((r) => r.data);
  },

  fetchPdfBlob: (id) =>
    client.get(`/application-materials/${id}/pdf`, { responseType: 'blob' }).then((r) => r.data),
};

// ==================== SMART APPLICATION ASSISTANT ====================

export const assistantApi = {
  getProfilePacket: (driveId = '') =>
    client
      .get('/assistant/profile-packet', { params: driveId ? { driveId } : {} })
      .then((r) => r.data),

  prepare: (payload) =>
    client.post('/assistant/prepare', payload).then((r) => r.data),
};

// ==================== ELIGIBILITY API ====================

export const eligibilityApi = {
  list: () =>
    client.get('/eligibility').then((r) => r.data),

  evaluate: (driveId = null) =>
    client.post('/eligibility/evaluate', driveId ? { driveId } : {}).then((r) => r.data),

  getForDrive: (driveId) =>
    client.get(`/eligibility/${driveId}`).then((r) => r.data),
};


// =====================================================
// REACT QUERY HOOKS
// =====================================================


// -------------------- INTERNSHIPS --------------------

export const useInternships = () => {
  return useQuery({
    queryKey: ['internships'],

    queryFn: async () => {
      const data = await internshipApi.list();

      // Handles multiple possible backend response formats
      if (Array.isArray(data)) {
        return data;
      }

      if (Array.isArray(data?.internships)) {
        return data.internships;
      }

      if (Array.isArray(data?.data)) {
        return data.data;
      }

      return [];
    },
  });
};


// -------------------- APPLICATIONS --------------------

export const useApplications = () => {
  return useQuery({
    queryKey: ['applications'],

    queryFn: async () => {
      const data = await applicationApi.list();

      if (Array.isArray(data)) {
        return data;
      }

      if (Array.isArray(data?.applications)) {
        return data.applications;
      }

      if (Array.isArray(data?.data)) {
        return data.data;
      }

      return [];
    },
  });
};


// -------------------- MATCHES --------------------

export const useMatches = () => {
  return useQuery({
    queryKey: ['matches'],

    queryFn: async () => {
      const data = await matchApi.list();

      if (Array.isArray(data)) {
        return data;
      }

      if (Array.isArray(data?.matches)) {
        return data.matches;
      }

      if (Array.isArray(data?.data)) {
        return data.data;
      }

      return [];
    },
  });
};


// -------------------- PROFILE --------------------

export const useProfile = () => {
  return useQuery({
    queryKey: ['profile'],

    queryFn: async () => {
      return await profileApi.get();
    },

    select: (data) => data?.profile ?? data,
  });
};


// -------------------- NOTIFICATIONS --------------------

export const useNotifications = () => {
  return useQuery({
    queryKey: ['notifications'],

    queryFn: async () => {
      const data = await notificationApi.list();

      if (Array.isArray(data)) {
        return data;
      }

      if (Array.isArray(data?.notifications)) {
        return data.notifications;
      }

      if (Array.isArray(data?.data)) {
        return data.data;
      }

      return [];
    },
  });
};


export const useEvents = () => {
  return useQuery({
    queryKey: ['events'],

    queryFn: async () => {
      const data = await eventApi.list();
      return Array.isArray(data?.events) ? data.events : [];
    },
  });
};

export const useDashboardSummary = () => {
  return useQuery({
    queryKey: ['dashboard-summary'],

    queryFn: async () => {
      return await dashboardApi.summary();
    },
  });
};

// -------------------- ANALYTICS --------------------

export const useAnalytics = () => {
  return useQuery({
    queryKey: ['analytics'],

    queryFn: async () => {
      return await analyticsApi.get();
    },
  });
};

// -------------------- ELIGIBILITY --------------------

export const useEligibility = () => {
  return useQuery({
    queryKey: ['eligibility'],

    queryFn: async () => {
      return await eligibilityApi.list();
    },
  });
};


export default client;