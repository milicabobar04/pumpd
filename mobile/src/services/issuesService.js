import apiClient from './apiClient';

// Status vrijednosti iz ugovora (openapi: UNPROCESSED, IN_PROGRESS, PROCESSED)
export const ISSUE_STATUSES = ['UNPROCESSED', 'IN_PROGRESS', 'PROCESSED'];

// 4.2 GET /api/admin/issues  (SU-59)
// -> [{ issueId, title, description, status, reportDate }], najnoviji prvi; prazan niz ako nema problema
// Filteri su neobavezni: status, from i to ('gggg-mm-dd', oba dana uključena)
export async function getAdminIssues({ status, from, to } = {}) {
  const params = {};
  if (status) params.status = status;
  if (from) params.from = from;
  if (to) params.to = to;
  const response = await apiClient.get('/admin/issues', { params });
  return Array.isArray(response.data) ? response.data : [];
}

// 4.3 PATCH /api/admin/issues/{issueId}  (SU-59)
// Tijelo: { status } -> { issueId, status, message }
export async function updateIssueStatus(issueId, payload) {
  const response = await apiClient.patch(`/admin/issues/${issueId}`, payload);
  return response.data;
}
