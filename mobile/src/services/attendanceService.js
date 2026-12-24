import apiClient from './apiClient';

// member: { qrCode } ili { email }, nikad oboje
export async function registerEntry(member) {
  const response = await apiClient.post('/worker/attendance/entry', member);
  return response.data;
}

export async function registerExit(member) {
  const response = await apiClient.post('/worker/attendance/exit', member);
  return response.data;
}

export async function getOccupancy() {
  const response = await apiClient.get('/gym/occupancy');
  return response.data;
}