
import { getSupabaseClient } from '../supabase/supabaseClient';

export const PROFILE_AVATAR_BUCKET = 'profile-avatars';
export const PROFILE_AVATAR_SIZE_LIMIT = 5 * 1024 * 1024;
const profileAvatarExtensions = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};
export const PROFILE_AVATAR_TYPES = Object.keys(profileAvatarExtensions);

// Get the currently signed-in student's profile
export async function getCurrentUserProfile() {
  // 1. Get the authenticated user
  const { data: authData, error: authError } =
    await getSupabaseClient().auth.getUser();

  if (authError) {
    throw authError;
  }

  const user = authData.user;

  if (!user) {
    throw new Error('User is not signed in.');
  }

  // 2. Get the student's profile information
  const { data: profile, error: profileError } =
    await getSupabaseClient()
      .from('profiles')
      .select(
        'first_name, last_name, phone_number, avatar_url, cover_image_url, school, study_year, study_or_profession, is_admin'
      )
      .eq('id', user.id)
      .maybeSingle();

  if (profileError) {
    throw profileError;
  }

  // 3. Count activities created by this student
  const { count, error: listingsError } =
    await getSupabaseClient()
      .from('activities')
      .select('id', { count: 'exact', head: true })
      .eq('author_id', user.id);

  if (listingsError) {
    throw listingsError;
  }

  // 4. Return all information to the frontend
  return {
    id: user.id,
    email: user.email ?? '',
    firstName: profile?.first_name ?? '',
    lastName: profile?.last_name ?? '',
    phoneNumber: profile?.phone_number ?? '',
    avatarUrl: profile?.avatar_url ?? '',
    coverImageUrl: profile?.cover_image_url ?? '',
    school: profile?.school ?? '',
    studyYear: profile?.study_year ?? '',
    studyOrProfession: profile?.study_or_profession ?? '',
    isAdmin: profile?.is_admin === true,
    activitiesCount: count ?? 0,
  };
}

export async function getPublicStudentProfiles(studentIds) {
  const uniqueIds = [...new Set(studentIds.filter(Boolean))];

  if (uniqueIds.length === 0) {
    return [];
  }

  const { data, error } = await getSupabaseClient().rpc(
    'get_public_student_profiles',
    { p_student_ids: uniqueIds }
  );

  if (error) {
    throw error;
  }

  return data ?? [];
}

async function uploadCurrentUserProfileImage(file, imageName, columnName) {
  if (!Object.hasOwn(profileAvatarExtensions, file.type)) {
    throw new Error('Galima įkelti tik JPG, PNG arba WebP nuotraukas.');
  }

  if (file.size > PROFILE_AVATAR_SIZE_LIMIT) {
    throw new Error('Nuotraukos dydis negali viršyti 5 MB.');
  }

  const client = getSupabaseClient();
  const { data: authData, error: authError } = await client.auth.getUser();

  if (authError) {
    throw authError;
  }

  if (!authData.user) {
    throw new Error('User is not signed in.');
  }

  const path = `${authData.user.id}/${imageName}.${profileAvatarExtensions[file.type]}`;
  const { error: uploadError } = await client.storage
    .from(PROFILE_AVATAR_BUCKET)
    .upload(path, file, {
      cacheControl: '3600',
      contentType: file.type,
      upsert: true,
    });

  if (uploadError) {
    throw uploadError;
  }

  const { data: publicUrlData } = client.storage
    .from(PROFILE_AVATAR_BUCKET)
    .getPublicUrl(path);
  const avatarUrl = `${publicUrlData.publicUrl}?v=${Date.now()}`;
  const { error: profileError } = await client
    .from('profiles')
    .upsert(
      { id: authData.user.id, [columnName]: avatarUrl },
      { onConflict: 'id' }
    );

  if (profileError) {
    throw profileError;
  }

  return avatarUrl;
}

export function uploadCurrentUserAvatar(file) {
  return uploadCurrentUserProfileImage(file, 'avatar', 'avatar_url');
}

export function uploadCurrentUserCover(file) {
  return uploadCurrentUserProfileImage(file, 'cover', 'cover_image_url');
}
// Update the currently signed-in student's profile
export async function updateCurrentUserProfile({
  firstName,
  lastName,
  phoneNumber,
  school,
  studyYear,
  studyOrProfession,
}) {
  // 1. Get the authenticated user
  const { data: authData, error: authError } =
    await getSupabaseClient().auth.getUser();

  if (authError) {
    throw authError;
  }

  const user = authData.user;

  if (!user) {
    throw new Error('User is not signed in.');
  }

  // 2. Save profile information to Supabase
  const { data, error } = await getSupabaseClient()
    .from('profiles')
    .upsert(
      {
        id: user.id,
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        phone_number: phoneNumber.trim(),
        school: school.trim(),
        study_year: studyYear ? Number(studyYear) : null,
        study_or_profession: studyOrProfession.trim(),
      },
      { onConflict: 'id' }
    )
    .select(
      'first_name, last_name, phone_number, school, study_year, study_or_profession'
    )
    .single();

  if (error) {
    throw error;
  }

  // 3. Return the updated profile
  return {
    firstName: data.first_name,
    lastName: data.last_name,
    phoneNumber: data.phone_number,
    school: data.school,
    studyYear: data.study_year ?? '',
    studyOrProfession: data.study_or_profession,
  };
}