
import { getSupabaseClient } from '../supabase/supabaseClient';

async function restoreMissingRegistrationProfile(user) {
  const client = getSupabaseClient();
  const metadata = user.user_metadata ?? {};
  const parsedStudyYear = Number(metadata.study_year);
  const profileValues = {
    first_name:
      typeof metadata.first_name === 'string' ? metadata.first_name.trim() : '',
    last_name:
      typeof metadata.last_name === 'string' ? metadata.last_name.trim() : '',
    school: typeof metadata.school === 'string' ? metadata.school.trim() : '',
    study_year:
      Number.isInteger(parsedStudyYear) &&
      parsedStudyYear >= 1 &&
      parsedStudyYear <= 10
        ? parsedStudyYear
        : null,
    study_or_profession:
      typeof metadata.study_or_profession === 'string'
        ? metadata.study_or_profession.trim()
        : '',
    phone_number:
      typeof metadata.phone_number === 'string'
        ? metadata.phone_number.trim()
        : '',
  };

  const { data: profile, error: profileError } = await client
    .from('profiles')
    .select(
      'first_name, last_name, school, study_year, study_or_profession, phone_number'
    )
    .eq('id', user.id)
    .maybeSingle();

  if (profileError) throw profileError;

  const hasSavedRegistrationData =
    profile &&
    (profile.first_name?.trim() ||
      profile.last_name?.trim() ||
      profile.school?.trim() ||
      profile.study_year !== null ||
      profile.study_or_profession?.trim() ||
      profile.phone_number?.trim());
  if (hasSavedRegistrationData) return;

  const hasMetadata =
    profileValues.first_name ||
    profileValues.last_name ||
    profileValues.school ||
    profileValues.study_year !== null ||
    profileValues.study_or_profession ||
    profileValues.phone_number;
  if (!hasMetadata) return;

  const { error } = await client.from('profiles').upsert(
    { id: user.id, ...profileValues },
    { onConflict: 'id' }
  );
  if (error) throw error;
}

// Student registration
export async function registerUser(email, password, profile) {
  const { data, error } = await getSupabaseClient().auth.signUp({
    email: email,
    password: password,
    options: {
      data: {
        first_name: profile.firstName.trim(),
        last_name: profile.lastName.trim(),
        school: profile.school.trim(),
        study_year: profile.studyYear,
        study_or_profession: profile.studyOrProfession.trim(),
        phone_number: profile.phoneNumber?.trim() ?? '',
      },
    },
  });

  if (error) {
    throw error;
  }

  if (data.session && data.user) {
    await restoreMissingRegistrationProfile(data.user);
  }

  return data;
}

// Student login
export async function loginUser(email, password) {
  const { data, error } =
    await getSupabaseClient().auth.signInWithPassword({
      email: email,
      password: password,
    });

  if (error) {
    throw error;
  }

  if (data.user) {
    await restoreMissingRegistrationProfile(data.user);
  }

  return data;
}

// Student logout
export async function logoutUser() {
  const { error } = await getSupabaseClient().auth.signOut();

  if (error) {
    throw error;
  }
}

// Check current session
export async function getCurrentUserSession() {
  const { data, error } = await getSupabaseClient().auth.getSession();

  if (error) {
    throw error;
  }

  return data.session;
}
// Siųsti slaptažodžio atkūrimo laišką
export async function sendPasswordResetEmail(email) {
  const { error } =
    await getSupabaseClient().auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`
    });

  if (error) {
    throw error;
  }
}
// Pakeisti prisijungusio naudotojo slaptažodį
export async function updateUserPassword(newPassword) {
  const { error } = await getSupabaseClient().auth.updateUser({
    password: newPassword
  });

  if (error) {
    throw error;
  }
}