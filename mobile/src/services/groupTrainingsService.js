import apiClient from './apiClient';


const asList = (data) => (Array.isArray(data) ? data : []);

export async function getGroupTrainings({ date, trainerId } = {}) {
  const params = {};
  if (date) params.date = date;
  if (trainerId !== null && trainerId !== undefined) params.trainerId = trainerId;
  const response = await apiClient.get('/group-trainings', { params });
  return asList(response.data);
}
export async function requestEnrollment(sessionId) {
  const response = await apiClient.post(`/group-trainings/${sessionId}/enrollment`);
  return response.data ?? {};
}

export async function cancelEnrollment(sessionId) {
  const response = await apiClient.delete(`/group-trainings/${sessionId}/enrollment`);
  return response.data ?? {};
}
