import apiClient from './apiClient';

export async function getMyProfile() {
  const response = await apiClient.get('/users/my-profile');
  return response.data;
}

export async function updateMyProfile(data) {
  const response = await apiClient.put('/users/my-profile', data);
  return response.data;
}

export async function changePassword(oldPassword, newPassword) {
  const response = await apiClient.put('/users/my-password', { oldPassword, newPassword });
  return response.data;
}

// SU-24 GET /api/users/training-history (samo MEMBER), od najnovijeg treninga
//   -> [{ trainingId, name, date: 'gggg-mm-dd', type: 'GROUP' | 'SOLO' }]
//   trainingId je jedinstven tek zajedno sa type.
export async function getTrainingHistory() {
  const response = await apiClient.get('/users/training-history');
  return Array.isArray(response.data) ? response.data : [];
}
