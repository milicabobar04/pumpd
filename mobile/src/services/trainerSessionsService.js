import apiClient from './apiClient';

export async function getSchedule(date) {
  const response = await apiClient.get('/trainer/schedule', { params: date ? { date } : {} });
  return Array.isArray(response.data) ? response.data : [];
}

export async function createSession(data) {
  const response = await apiClient.post('/trainer/group-trainings', data);
  return response.data;
}

export async function updateSession(sessionId, data) {
  const response = await apiClient.put(`/trainer/group-trainings/${sessionId}`, data);
  return response.data;
}

export async function deleteSession(sessionId) {
  const response = await apiClient.delete(`/trainer/group-trainings/${sessionId}`);
  return response.data;
}