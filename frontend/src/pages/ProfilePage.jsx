import { useEffect, useState } from 'react';

import AuthenticatedHeader from '../components/AuthenticatedHeader';
import {
  getCurrentUserProfile,
  PROFILE_AVATAR_SIZE_LIMIT,
  updateCurrentUserProfile,
  uploadCurrentUserAvatar,
  uploadCurrentUserCover,
} from '../services/profileService';

import Button from '../components/ui/Button';
import ImageAdjustDialog from '../components/ImageAdjustDialog';
import useLogout from '../hooks/useLogout';
import { isImageFile } from '../utils/imageFormatUtils';
import './ProfilePage.css';

export default function ProfilePage() {
  const { handleLogout, isLoggingOut } = useLogout();
  const [profile, setProfile] = useState(null);

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [school, setSchool] = useState('');
  const [studyYear, setStudyYear] = useState('');
  const [studyOrProfession, setStudyOrProfession] = useState('');

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [imageToAdjust, setImageToAdjust] = useState(null);

  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    let active = true;

    async function loadProfile() {
      try {
        const data = await getCurrentUserProfile();

        if (active) {
          setProfile(data);
          setFirstName(data.firstName ?? '');
          setLastName(data.lastName ?? '');
          setPhoneNumber(data.phoneNumber ?? '');
          setSchool(data.school ?? '');
          setStudyYear(data.studyYear ?? '');
          setStudyOrProfession(data.studyOrProfession ?? '');
        }
      } catch (err) {
        if (active) {
          setError(err.message || 'Nepavyko įkelti profilio.');
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadProfile();

    return () => {
      active = false;
    };
  }, []);

  async function handleSave(event) {
    event.preventDefault();

    setSaving(true);
    setError('');
    setMessage('');

    try {
      await updateCurrentUserProfile({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        phoneNumber: phoneNumber.trim(),
        school: school.trim(),
        studyYear,
        studyOrProfession: studyOrProfession.trim(),
      });

      const updatedProfile = await getCurrentUserProfile();

      setProfile(updatedProfile);
      setFirstName(updatedProfile.firstName ?? '');
      setLastName(updatedProfile.lastName ?? '');
      setPhoneNumber(updatedProfile.phoneNumber ?? '');
      setSchool(updatedProfile.school ?? '');
      setStudyYear(updatedProfile.studyYear ?? '');
      setStudyOrProfession(updatedProfile.studyOrProfession ?? '');

      setMessage('Profilio duomenys sėkmingai išsaugoti!');
    } catch (err) {
      setError(err.message || 'Nepavyko išsaugoti pakeitimų.');
    } finally {
      setSaving(false);
    }
  }

  function handleProfileImageChange(event, kind) {
    const file = event.target.files?.[0];
    event.target.value = '';

    if (!file) {
      return;
    }

    if (!isImageFile(file)) {
      setError('Pasirinkite nuotraukos failą.');
      return;
    }

    if (file.size > PROFILE_AVATAR_SIZE_LIMIT) {
      setError('Nuotraukos dydis negali viršyti 5 MB.');
      return;
    }

    setImageToAdjust({ file, kind });
    setError('');
    setMessage('');
  }

  async function handleAdjustedProfileImage(file) {
    setUploadingAvatar(true);
    setError('');
    setMessage('');

    try {
      if (imageToAdjust.kind === 'avatar') {
        const avatarUrl = await uploadCurrentUserAvatar(file);
        setProfile((current) => ({ ...current, avatarUrl }));
        setMessage('Profilio nuotrauka sėkmingai atnaujinta.');
      } else {
        const coverImageUrl = await uploadCurrentUserCover(file);
        setProfile((current) => ({ ...current, coverImageUrl }));
        setMessage('Profilio viršelio nuotrauka sėkmingai atnaujinta.');
      }
      setImageToAdjust(null);
    } catch (err) {
      setError(err.message || 'Nepavyko įkelti profilio nuotraukos.');
      throw err;
    } finally {
      setUploadingAvatar(false);
    }
  }

  return (
    <div className="profile-page">
      <AuthenticatedHeader />
      <main className="profile-container">
        {loading ? (
          <p>Kraunamas profilis...</p>
        ) : !profile ? (
          <p role="alert">{error || 'Nepavyko įkelti profilio.'}</p>
        ) : (
          <>

            <div className="profile-welcome">
              <div className="profile-cover">
                {profile.coverImageUrl && (
                  <img src={profile.coverImageUrl} alt="" />
                )}
                <div className="profile-avatar">
                  {profile.avatarUrl ? (
                    <img src={profile.avatarUrl} alt="Profilio nuotrauka" />
                  ) : (
                    firstName.trim().charAt(0).toUpperCase() || '🎓'
                  )}
                </div>
                <label className="profile-cover-upload">
                  {uploadingAvatar ? 'Įkeliama...' : 'Pakeisti viršelį'}
                  <input
                    type="file"
                    accept="image/*,.heic,.heics,.heif,.heifs,.tif,.tiff"
                    onChange={(event) => handleProfileImageChange(event, 'cover')}
                    disabled={uploadingAvatar}
                  />
                </label>
              </div>
              <label className="profile-avatar-upload">
                {uploadingAvatar ? 'Įkeliama...' : 'Pakeisti nuotrauką'}
                <input
                  type="file"
                  accept="image/*,.heic,.heics,.heif,.heifs,.tif,.tiff"
                  onChange={(event) => handleProfileImageChange(event, 'avatar')}
                  disabled={uploadingAvatar}
                />
              </label>

              <div className="profile-title-row">
                <h1>Mano profilis</h1>
                {profile.isAdmin && (
                  <span className="profile-admin-badge">Administratorius</span>
                )}
              </div>
              <p>Peržiūrėk ir atnaujink savo informaciją</p>
            </div>

            <section className="profile-card">

              <div className="profile-section-title">
                <h2>Asmeninė informacija</h2>
                <p>Čia gali redaguoti savo duomenis</p>
              </div>

              <form onSubmit={handleSave}>

                <div className="profile-fields">

                  <div className="profile-field">
                    <label htmlFor="firstName">Vardas</label>

                    <input
                      id="firstName"
                      className="profile-input"
                      type="text"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      placeholder="Įvesk vardą"
                    />
                  </div>

                  <div className="profile-field">
                    <label htmlFor="lastName">Pavardė</label>

                    <input
                      id="lastName"
                      className="profile-input"
                      type="text"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      placeholder="Įvesk pavardę"
                    />
                  </div>

                  <div className="profile-field">
                    <label htmlFor="email">El. paštas</label>

                    <input
                      id="email"
                      className="profile-input profile-readonly"
                      type="email"
                      value={profile.email}
                      readOnly
                    />

                    <small>El. pašto keisti negalima</small>
                  </div>

                  <div className="profile-field">
                    <label htmlFor="phoneNumber">
                      Telefono numeris
                    </label>

                    <input
                      id="phoneNumber"
                      className="profile-input"
                      type="tel"
                      value={phoneNumber}
                      onChange={(e) => setPhoneNumber(e.target.value)}
                      placeholder="+370..."
                    />
                  </div>

                  <div className="profile-field">
                    <label htmlFor="school">Mokymosi įstaiga</label>

                    <input
                      id="school"
                      className="profile-input"
                      type="text"
                      value={school}
                      onChange={(e) => setSchool(e.target.value)}
                      placeholder="Universitetas arba mokykla"
                    />
                  </div>

                  <div className="profile-field">
                    <label htmlFor="studyYear">Kursas</label>

                    <input
                      id="studyYear"
                      className="profile-input"
                      type="number"
                      min="1"
                      max="10"
                      value={studyYear}
                      onChange={(e) => setStudyYear(e.target.value)}
                      placeholder="Pvz., 1"
                    />
                  </div>

                  <div className="profile-field">
                    <label htmlFor="studyOrProfession">
                      Studijos arba profesija
                    </label>

                    <input
                      id="studyOrProfession"
                      className="profile-input"
                      type="text"
                      value={studyOrProfession}
                      onChange={(e) => setStudyOrProfession(e.target.value)}
                      placeholder="Pvz., Informatika"
                    />
                  </div>

                </div>

                <div className="profile-stats">
                  <div>
                    <span>📋 Mano veiklos</span>
                    <strong>{profile.activitiesCount}</strong>
                  </div>
                </div>

                {error && (
                  <p className="profile-error" role="alert">
                    {error}
                  </p>
                )}

                {message && (
                  <p className="profile-success" role="status">
                    {message}
                  </p>
                )}

                <div className="profile-actions">
                  <Button type="submit" disabled={saving}>
                    {saving
                      ? 'Išsaugoma...'
                      : 'Išsaugoti pakeitimus'}
                  </Button>
                </div>

              </form>

            </section>
          </>
        )}

        <section className="profile-logout">
          <div>
            <h2>Atsijungti</h2>
            <p>Atsijunkite nuo savo CampusLink paskyros.</p>
          </div>
          <Button onClick={handleLogout} disabled={isLoggingOut}>
            {isLoggingOut ? 'Atsijungiama...' : 'Atsijungti'}
          </Button>
        </section>
      </main>
      {imageToAdjust && (
        <ImageAdjustDialog
          key={`${imageToAdjust.kind}-${imageToAdjust.file.name}`}
          file={imageToAdjust.file}
          aspectRatio={imageToAdjust.kind === 'avatar' ? 1 : 3.2}
          title={
            imageToAdjust.kind === 'avatar'
              ? 'Apkirpti profilio nuotrauką'
              : 'Apkirpti profilio viršelį'
          }
          onCancel={() => setImageToAdjust(null)}
          onApply={handleAdjustedProfileImage}
        />
      )}
    </div>
  );
}