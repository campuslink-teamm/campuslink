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
  const cleanDeadline = typeof deadline === 'string' ? deadline.trim() : '';

  if (!validPostTypes.has(postType)) {
    throw new Error('Pasirinkite įrašo tipą.');
  }
  if (cleanTitle.length < 3) {
    throw new Error('Pavadinimas turi būti bent 3 simbolių.');
  }
  if (!cleanDescription) {
    throw new Error('Įrašykite aprašymą.');
  }

  let normalizedSurveyUrl = '';
  if (cleanSurveyUrl) {
    const urlWithProtocol = /^https?:\/\//i.test(cleanSurveyUrl)
      ? cleanSurveyUrl
      : `https://${cleanSurveyUrl}`;
    let parsedUrl;
    try {
      parsedUrl = new URL(urlWithProtocol);
    } catch {
      throw new Error('Įrašykite tinkamą apklausos nuorodą.');
    }
    if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
      throw new Error('Apklausos nuoroda turi naudoti http:// arba https://.');
    }
    normalizedSurveyUrl = parsedUrl.toString();
  }

  let normalizedDeadline = null;
  if (cleanDeadline) {
    const deadlineParts =
      /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?$/.exec(
        cleanDeadline
      );
    if (!deadlineParts) {
      throw new Error('Nurodykite tinkamą terminą.');
    }

    const [, year, month, day, hour, minute, second = '0', millisecond = '0'] =
      deadlineParts;
    const parsedDeadline = new Date(
      Number(year),
      Number(month) - 1,
      Number(day),
      Number(hour),
      Number(minute),
      Number(second),
      Number(millisecond.padEnd(3, '0'))
    );
    if (
      Number.isNaN(parsedDeadline.getTime()) ||
      parsedDeadline.getFullYear() !== Number(year) ||
      parsedDeadline.getMonth() !== Number(month) - 1 ||
      parsedDeadline.getDate() !== Number(day) ||
      parsedDeadline.getHours() !== Number(hour) ||
      parsedDeadline.getMinutes() !== Number(minute) ||
      parsedDeadline.getSeconds() !== Number(second)
    ) {
      throw new Error('Nurodykite tinkamą terminą.');
    }
    normalizedDeadline = parsedDeadline.toISOString();
  }

  return {
    post_type: postType,
    title: cleanTitle,
    description: cleanDescription,
    survey_url: normalizedSurveyUrl || null,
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
