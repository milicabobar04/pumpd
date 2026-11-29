import apiClient, { API_BASE_URL } from './apiClient';

const asList = (data) => (Array.isArray(data) ? data : []);

export const POST_IMAGE_MAX_BYTES = 5 * 1024 * 1024;
export const POST_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

const EXTENSION_TYPES = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
const TYPE_EXTENSIONS = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

export function getImageMimeType({ mimeType, fileName, uri } = {}) {
  if (mimeType) return mimeType.toLowerCase() === 'image/jpg' ? 'image/jpeg' : mimeType.toLowerCase();
  const name = fileName || uri || '';
  const ext = /\.([a-z0-9]+)(?:\?.*)?$/i.exec(name)?.[1]?.toLowerCase();
  return EXTENSION_TYPES[ext] ?? null;
}

export function validatePostImage(file) {
  const type = getImageMimeType(file);
  if (!POST_IMAGE_TYPES.includes(type)) {
    return 'Dozvoljene su samo slike u formatu JPEG, PNG ili WebP.';
  }
  if (typeof file.fileSize === 'number' && file.fileSize > POST_IMAGE_MAX_BYTES) {
    return 'Slika može imati najviše 5 MB.';
  }
  return null;
}

export function getPostImageUri(imageUrl) {
  if (!imageUrl) return null;
  if (/^https?:\/\//i.test(imageUrl)) return imageUrl;
  const base = String(API_BASE_URL ?? '').replace(/\/+$/, '');
  const path = imageUrl.startsWith('/') ? imageUrl : `/${imageUrl}`;
  return `${base}${path}`;
}

export async function uploadPostImage(file) {
  const type = getImageMimeType(file) ?? 'image/jpeg';
  const name = file.fileName || `objava.${TYPE_EXTENSIONS[type] ?? 'jpg'}`;

  const form = new FormData();
  form.append('image', { uri: file.uri, name, type });

  const response = await apiClient.post('/posts/images', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
    transformRequest: (data) => data,
    timeout: 60000,
  });
  return response.data ?? {};
}

export async function getMyPosts() {
  const response = await apiClient.get('/posts/my-posts');
  return newestFirst(asList(response.data));
}

export async function createPost({ content, imageUrl = null }) {
  const response = await apiClient.post('/posts', { content, imageUrl: imageUrl || null });
  return response.data ?? {};
}

export async function deletePost(postId) {
  const response = await apiClient.delete(`/posts/${postId}`);
  return response.data ?? {};
}

export async function getFeed() {
  const response = await apiClient.get('/posts/feed');
  return newestFirst(asList(response.data));
}

export async function savePost(postId) {
  const response = await apiClient.post(`/posts/${postId}/save`);
  return response.data ?? {};
}

export async function unsavePost(postId) {
  const response = await apiClient.delete(`/posts/${postId}/save`);
  return response.data ?? {};
}

export async function getSavedPosts() {
  const response = await apiClient.get('/posts/saved');
  return asList(response.data);
}
