import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import AuthenticatedHeader from '../components/AuthenticatedHeader';
import BaseCard from '../components/ui/BaseCard';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import {
  createStudentPost,
  getStudentPostById,
  updateStudentPost,
} from '../services/studentPostService';
import './CreatePostPage.css';

const initialForm = {
  postType: 'project_help',
  title: '',
  description: '',
  surveyUrl: '',
  deadline: '',
};

export default function CreatePostPage() {
  const navigate = useNavigate();
  const { postId } = useParams();
  const editing = Boolean(postId);
  const [form, setForm] = useState(initialForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(editing);

  useEffect(() => {
    if (!editing) return;

    let active = true;
    async function loadPost() {
      try {
        const post = await getStudentPostById(postId);
        if (!post) {
          throw new Error('Įrašas nerastas.');
        }

        const deadline = post.deadline
          ? new Date(post.deadline)
          : null;
        let deadlineValue = '';
        if (deadline) {
          deadline.setMinutes(deadline.getMinutes() - deadline.getTimezoneOffset());
          deadlineValue = deadline.toISOString().slice(0, 16);
        }

        if (active) {
          setForm({
            postType: post.post_type,
            title: post.title,
            description: post.description,
            surveyUrl: post.survey_url ?? '',
            deadline: deadlineValue,
          });
        }
      } catch (loadError) {
        if (active) {
          setError(loadError.message || 'Nepavyko įkelti įrašo.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadPost();
    return () => {
      active = false;
    };
  }, [editing, postId]);

  function handleChange(field) {
    return (event) => {
      setForm((current) => ({ ...current, [field]: event.target.value }));
      setError('');
    };
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');

    if (form.title.trim().length < 3) {
      setError('Pavadinimas turi būti bent 3 simbolių.');
      return;
    }

    if (!form.description.trim()) {
      setError('Įrašykite aprašymą.');
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await updateStudentPost(postId, form);
      } else {
        await createStudentPost(form);
      }
      navigate('/student-posts', { replace: true });
    } catch (submitError) {
      setError(
        submitError instanceof TypeError && /fetch/i.test(submitError.message)
          ? 'Nepavyko prisijungti prie Supabase. Patikrinkite interneto ryšį ir Supabase konfigūraciją.'
          : submitError.message || 'Nepavyko paskelbti įrašo.'
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="create-post-page">
      <AuthenticatedHeader />
      <main className="create-post-wrapper">
        <header className="create-post-header">
          <span>Studentų bendruomenė</span>
          <h1>{editing ? 'Redaguoti įrašą' : 'Sukurti įrašą'}</h1>
          <p>
            {editing
              ? 'Atnaujinkite savo įrašo informaciją.'
              : 'Dalinkitės apklausa, projekto klausimu ar prašykite pagalbos.'}
          </p>
        </header>

        <BaseCard>
          {loading ? (
            <p>Kraunamas įrašas...</p>
          ) : (
          <form onSubmit={handleSubmit}>
            <fieldset className="post-type-fieldset">
              <legend>Ką norite paskelbti? *</legend>
              <div className="post-type-options">
                <label className={form.postType === 'survey' ? 'selected' : ''}>
                  <input
                    type="radio"
                    name="postType"
                    value="survey"
                    checked={form.postType === 'survey'}
                    onChange={handleChange('postType')}
                  />
                  <strong>Apklausa</strong>
                  <span>Surinkite studentų nuomones</span>
                </label>
                <label className={form.postType === 'project_help' ? 'selected' : ''}>
                  <input
                    type="radio"
                    name="postType"
                    value="project_help"
                    checked={form.postType === 'project_help'}
                    onChange={handleChange('postType')}
                  />
                  <strong>Projekto pagalba</strong>
                  <span>Ieškokite idėjų ar pagalbos</span>
                </label>
                <label className={form.postType === 'work_help' ? 'selected' : ''}>
                  <input
                    type="radio"
                    name="postType"
                    value="work_help"
                    checked={form.postType === 'work_help'}
                    onChange={handleChange('postType')}
                  />
                  <strong>Darbo pagalba</strong>
                  <span>Pagalba užduočiai ar tyrimui</span>
                </label>
              </div>
            </fieldset>

            <Input
              id="post-title"
              label="Pavadinimas *"
              placeholder="Pvz., Padėkite išrinkti projekto temą"
              value={form.title}
              onChange={handleChange('title')}
              required
            />

            <div className="campus-input-group">
              <label className="campus-input-label" htmlFor="post-description">
                Aprašymas *
              </label>
              <textarea
                id="post-description"
                className="campus-input campus-textarea"
                placeholder="Aprašykite, kokios pagalbos ieškote, ką norite sužinoti ar kaip galės studentai prisijungti."
                value={form.description}
                onChange={handleChange('description')}
                required
              />
            </div>

            {form.postType === 'survey' && (
              <>
                <Input
                  id="post-survey-url"
                  label="Apklausos nuoroda"
                  type="text"
                  placeholder="docs.google.com/forms/..."
                  value={form.surveyUrl}
                  onChange={handleChange('surveyUrl')}
                />
                <p className="survey-url-hint">
                  Įklijuokite Google Forms nuorodą; https:// pradžioje galima
                  nenurodyti.
                </p>
              </>
            )}

            <Input
              id="post-deadline"
              label="Terminas (neprivaloma)"
              type="datetime-local"
              value={form.deadline}
              onChange={handleChange('deadline')}
            />

            {error && <p className="form-error-text" role="alert">{error}</p>}

            <div className="form-actions-right">
              <button
                className="cancel-outline-btn"
                type="button"
                onClick={() => navigate('/student-posts')}
                disabled={saving}
              >
                Atšaukti
              </button>
              <Button type="submit" disabled={saving}>
                {saving
                  ? 'Išsaugoma...'
                  : editing
                    ? 'Išsaugoti pakeitimus'
                    : 'Paskelbti įrašą'}
              </Button>
            </div>
          </form>
          )}
        </BaseCard>
      </main>
    </div>
  );
}
