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

// SU-41 GET /api/trainer/group-requests?sessionId=12 (samo TRAINER)
//   -> [{ requestId, memberId, memberName, sessionId, sessionName,
//         startTime: 'gggg-mm-ddThh:mm:ss', enrolledCount, maxMembers, requestDate: 'gggg-mm-dd' }]
//   Zahtjevi na čekanju za termine koji još nisu počeli; bez sessionId svi termini trenera.
export async function getTrainerGroupRequests(sessionId) {
  const params = {};
  if (sessionId !== null && sessionId !== undefined) params.sessionId = sessionId;
  const response = await apiClient.get('/trainer/group-requests', { params });
  return asList(response.data);
}

export const GROUP_REQUEST_STATUS = {
  ACCEPTED: 'ACCEPTED',
  REJECTED: 'REJECTED',
};

// SU-42 PATCH /api/trainer/group-requests/{requestId}  { status: 'ACCEPTED' | 'REJECTED' } -> { message }
//   404 zahtjev ne postoji / povučen / član obrisan,
//   409 grupa popunjena (samo ACCEPTED), zahtjev već obrađen ili termin već počeo
export async function handleGroupRequest(requestId, status) {
  const response = await apiClient.patch(`/trainer/group-requests/${requestId}`, { status });
  return response.data ?? {};
}
