import apiClient from './apiClient';

const asList = (data) => (Array.isArray(data) ? data : []);

// 10.8 -> [{ groupId, sessionId, name, startTime: 'gggg-mm-ddThh:mm:ss', memberCount, maxMembers }]
//   predstojeće grupe rastuće po vremenu, pa prošle opadajuće
export async function getGroups() {
  const response = await apiClient.get('/trainer/groups');
  return asList(response.data);
}

// 10.9 -> [{ memberId, name, surname }]; 403 tuđa grupa, 404 ne postoji
export async function getGroupMembers(groupId) {
  const response = await apiClient.get(`/trainer/groups/${groupId}/members`);
  return asList(response.data);
}

// 10.10 -> 201 { message }; 400 nije pratilac, 409 već u grupi / puna / termin počeo
export async function addGroupMember(groupId, memberId) {
  const response = await apiClient.post(`/trainer/groups/${groupId}/members`, { memberId });
  return response.data;
}

// 10.11 -> { message }; 404 nije u grupi, 409 termin počeo
export async function removeGroupMember(groupId, memberId) {
  const response = await apiClient.delete(`/trainer/groups/${groupId}/members/${memberId}`);
  return response.data;
}

// 10.3 -> [{ memberId, name, surname }], samo prihvaćeni pratioci
export async function getFollowers() {
  const response = await apiClient.get('/trainer/followers');
  return asList(response.data);
}
