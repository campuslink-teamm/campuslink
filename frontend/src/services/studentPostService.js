import { getSupabaseClient } from '../supabase/supabaseClient';

const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/$/, '');

async function getAuthHeaders(includeJson = false) {
  const { data, error } = await getSupabaseClient().auth.getSession();
  if (error) throw error;

  const headers = {};
  if (includeJson) headers['Content-Type'] = 'application/json';
  if (data.session?.access_token) {
    headers.Authorization = `Bearer ${data.session.access_token}`;
  }
  return headers;
}

async function parseResponse(response) {
  if (response.status === 204) return null;

  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(body.error || body.details || 'Serverio užklausa nepavyko.');
  }
  return body;
}

export async function getStudentPosts() {
  const response = await fetch(`${API_URL}/api/student-posts`);
  const posts = await parseResponse(response);
  const { data: authData } = await getSupabaseClient().auth.getUser();
  const currentUserId = authData.user?.id ?? '';

  let canAdminDelete = false;
  if (currentUserId) {
    const { data: profile } = await getSupabaseClient()
      .from('profiles')
      .select('is_admin')
      .eq('id', currentUserId)
      .maybeSingle();
    canAdminDelete = profile?.is_admin === true;
  }

  return posts.map((post) => ({
    ...post,
    canEdit: post.author_id === currentUserId,
    canDelete: post.author_id === currentUserId || canAdminDelete,
  }));
}

export async function getStudentPostById(postId) {
  const response = await fetch(`${API_URL}/api/student-posts/${postId}`);
  return parseResponse(response);
}

export async function createStudentPost({
  postType,
  title,
  description,
  surveyUrl,
  deadline,
}) {
  const headers = await getAuthHeaders(true);
  const response = await fetch(`${API_URL}/api/student-posts`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      postType,
      title,
      description,
      surveyUrl,
      deadline,
    }),
  });
  return parseResponse(response);
}

export async function updateStudentPost(postId, {
  postType,
  title,
  description,
  surveyUrl,
  deadline,
}) {
  const headers = await getAuthHeaders(true);
  const response = await fetch(`${API_URL}/api/student-posts/${postId}`, {
    method: 'PUT',
    headers,
    body: JSON.stringify({
      postType,
      title,
      description,
      surveyUrl,
      deadline,
    }),
  });
  return parseResponse(response);
}

export async function deleteStudentPost(postId) {
  const headers = await getAuthHeaders();
  const response = await fetch(`${API_URL}/api/student-posts/${postId}`, {
    method: 'DELETE',
    headers,
  });
  return parseResponse(response);
}
