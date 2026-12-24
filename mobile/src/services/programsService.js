import apiClient from './apiClient';

// GET /api/programs?trainerId=5 (MEMBER, WORKER, TRAINER)
//   -> [{ programId, name, trainerId, trainerName, startDate, endDate,
//         schedule: [{ dayOfWeek: 'MONDAY', startTime: 'hh:mm', durationMinutes }],
//         nextSessionId, nextSessionTime, enrolledCount, maxMembers, enrollmentStatus }]
//   enrollmentStatus (NONE | PENDING | ACCEPTED | REJECTED) dobija samo član.
//   Prijava i odjava idu preko nextSessionId (requestEnrollment i cancelEnrollment).
export async function getPrograms({ trainerId } = {}) {
  const params = trainerId != null ? { trainerId } : {};
  const response = await apiClient.get('/programs', { params });
  return Array.isArray(response.data) ? response.data : [];
}

// POST /api/trainer/programs  { name, maxMembers, startDate, endDate, schedule }
//   -> 201 { programId, sessionCount, message }; 409 preklapanje sa drugim terminom
export async function createProgram(data) {
  const response = await apiClient.post('/trainer/programs', data);
  return response.data;
}

// PUT /api/trainer/programs/{id}  { name, maxMembers, endDate }
//   Datum početka i sedmični termini se ne mogu mijenjati.
export async function updateProgram(programId, data) {
  const response = await apiClient.put(`/trainer/programs/${programId}`, data);
  return response.data;
}

// DELETE /api/trainer/programs/{id}: briše buduće termine i obavještava članove
export async function cancelProgram(programId) {
  const response = await apiClient.delete(`/trainer/programs/${programId}`);
  return response.data;
}
