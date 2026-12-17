import { getSupabaseClient } from '../supabase/supabaseClient';
import { getPublicStudentProfiles } from './profileService';

const postFields =
  'id, author_id, post_type, title, description, survey_url, deadline, created_at';
const validPostTypes = new Set(['survey', 'project_help', 'work_help']);

function prepareStudentPost({
  postType,
  title,
  description,
  surveyUrl = '',
  deadline = '',
}) {
  const cleanTitle = typeof title === 'string' ? title.trim() : '';
  const cleanDescription =
    typeof description === 'string' ? description.trim() : '';
  const cleanSurveyUrl =
    typeof surveyUrl === 'string' ? surveyUrl.trim() : '';

  if (!validPostTypes.has(postType)) {
    throw new Error('Pasirinkite įrašo tipą.');
  }
  if (cleanTitle.length < 3) {
    throw new Error('Pavadinimas turi būti bent 3 simbolių.');
  }
  if (!cleanDescription) {
    throw new Error('Įrašykite aprašymą.');
  }
  if (cleanSurveyUrl && !/^https?:\/\/\S+$/i.test(cleanSurveyUrl)) {
    throw new Error('Nuoroda turi prasidėti http:// arba https://.');
  }

  let normalizedDeadline = null;
  if (deadline) {
    const parsedDeadline = new Date(deadline);
    if (Number.isNaN(parsedDeadline.getTime())) {
      throw new Error('Nurodykite tinkamą terminą.');
    }
    normalizedDeadline = parsedDeadline.toISOString();
  }

  return {
    post_type: postType,
    title: cleanTitle,
    description: cleanDescription,
    survey_url: cleanSurveyUrl || null,
    deadline: normalizedDeadline,
  };
}

export async function getStudentPosts() {
  const client = getSupabaseClient();
  const { data: authData, error: authError } = await client.auth.getUser();
  if (authError) throw authError;

  const { data, error } = await client
    .from('student_posts')
    .select(postFields)
    .order('created_at', { ascending: false });

  if (error) throw error;

  const posts = data ?? [];
  const [profiles, adminResult] = await Promise.all([
    getPublicStudentProfiles(posts.map((post) => post.author_id)),
    authData.user
      ? client.rpc('is_current_user_admin')
      : Promise.resolve({ data: false, error: null }),
  ]);

  if (adminResult.error) throw adminResult.error;

  const currentUserId = authData.user?.id ?? '';
  const profilesById = new Map(
    profiles.map((profile) => [profile.student_id, profile])
  );
  const isAdmin = adminResult.data === true;

  return posts.map((post) => ({
    ...post,
    authorProfile: profilesById.get(post.author_id) ?? null,
    canEdit: post.author_id === currentUserId,
    canDelete: post.author_id === currentUserId || isAdmin,
  }));
}

export async function getStudentPostById(postId) {
  const { data, error } = await getSupabaseClient()
    .from('student_posts')
    .select(postFields)
    .eq('id', postId)
    .maybeSingle();

  if (error) throw error;
  return data;
}

export async function createStudentPost(input) {
  const client = getSupabaseClient();
  const { data: authData, error: authError } = await client.auth.getUser();
  if (authError) throw authError;
  if (!authData.user) {
    throw new Error('Prisijunkite, kad galėtumėte paskelbti įrašą.');
  }

  const { data, error } = await client
    .from('student_posts')
    .insert({
      ...prepareStudentPost(input),
      author_id: authData.user.id,
    })
    .select(postFields)
    .single();

  if (error) throw error;
  return data;
}

export async function updateStudentPost(postId, input) {
  const { data, error } = await getSupabaseClient()
    .from('student_posts')
    .update(prepareStudentPost(input))
    .eq('id', postId)
    .select(postFields)
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error('Neturite teisės redaguoti šio įrašo.');
  return data;
}

export async function deleteStudentPost(postId) {
  const { data, error } = await getSupabaseClient()
    .from('student_posts')
    .delete()
    .eq('id', postId)
    .select('id')
    .maybeSingle();

  if (error) throw error;
  if (!data) {
    throw new Error('Įrašas nerastas arba neturite teisės jo pašalinti.');
  }
}
