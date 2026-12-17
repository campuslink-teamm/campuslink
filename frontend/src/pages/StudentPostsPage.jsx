import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import AuthenticatedHeader from '../components/AuthenticatedHeader';
import StudentProfileButton from '../components/StudentProfileButton';
import Button from '../components/ui/Button';
import {
  deleteStudentPost,
  getStudentPosts,
} from '../services/studentPostService';
import './FeedPage.css';
import './StudentPostsPage.css';

const postTypes = [
  { value: '', label: 'Visi įrašai' },
  { value: 'survey', label: 'Apklausos' },
  { value: 'project_help', label: 'Projektų pagalba' },
  { value: 'work_help', label: 'Darbo pagalba' },
];

const postTypeLabels = {
  survey: 'Apklausa',
  project_help: 'Projekto pagalba',
  work_help: 'Darbo pagalba',
};
const postTypeIcons = {
  survey: '◉',
  project_help: '✦',
  work_help: '▤',
};

function formatDate(value, options = { day: 'numeric', month: 'short' }) {
  return new Date(value).toLocaleDateString('lt-LT', options);
}

export default function StudentPostsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [pendingPostId, setPendingPostId] = useState('');
  const navigate = useNavigate();
  const selectedType = postTypes.some(({ value }) => (
    value === searchParams.get('type')
  ))
    ? searchParams.get('type') ?? ''
    : '';

  useEffect(() => {
    let active = true;

    async function loadPosts() {
      try {
        const data = await getStudentPosts();
        if (active) {
          setPosts(data);
          setLoadError('');
        }
      } catch (error) {
        if (active) {
          setLoadError(error.message || 'Nepavyko įkelti studentų įrašų.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadPosts();
    return () => {
      active = false;
    };
  }, []);

  const visiblePosts = useMemo(
    () => selectedType
      ? posts.filter((post) => post.post_type === selectedType)
      : posts,
    [posts, selectedType]
  );

  async function handleDelete(post) {
    if (!window.confirm('Ar tikrai norite pašalinti šį įrašą?')) return;

    setPendingPostId(post.id);
    setActionError('');
    try {
      await deleteStudentPost(post.id);
      setPosts((current) => current.filter(({ id }) => id !== post.id));
    } catch (error) {
      setActionError(error.message || 'Nepavyko pašalinti įrašo.');
    } finally {
      setPendingPostId('');
    }
  }

  return (
    <div className="auth-page feed-page-wrapper student-posts-page">
      <AuthenticatedHeader />
      <main className="feed-main-content">
        <header className="feed-top-section student-posts-hero">
          <div className="student-posts-hero-copy">
            <span className="student-posts-eyebrow">CampusLink bendruomenė</span>
            <h1 className="feed-title">Idėjos, apklausos ir pagalba</h1>
            <p className="feed-subtitle">
              Prisidėkite prie studentų projektų, pasidalinkite apklausa
              arba raskite pagalbos savo darbui.
            </p>
          </div>
          <div className="student-posts-hero-actions">
            <span className="student-posts-count">
              {posts.length} {posts.length === 1 ? 'įrašas' : 'įrašų'}
            </span>
            <Button onClick={() => navigate('/create-post')}>
              + Sukurti įrašą
            </Button>
          </div>
        </header>

        <nav className="student-post-filters" aria-label="Filtruoti įrašus">
          {postTypes.map(({ value, label }) => (
            <button
              className={selectedType === value ? 'active' : ''}
              type="button"
              key={value || 'all'}
              aria-pressed={selectedType === value}
              onClick={() => setSearchParams(value ? { type: value } : {})}
            >
              {label}
            </button>
          ))}
        </nav>

        {actionError && (
          <p className="student-post-page-error" role="alert">{actionError}</p>
        )}

        {loading ? (
          <p className="feed-trips-status">Kraunami studentų įrašai...</p>
        ) : loadError ? (
          <div className="activities-status" role="alert">
            <p>{loadError}</p>
            <Button onClick={() => window.location.reload()}>
              Bandyti dar kartą
            </Button>
          </div>
        ) : visiblePosts.length > 0 ? (
          <div className="student-posts-grid student-posts-page-grid">
            {visiblePosts.map((post) => (
              <article className="student-post-card student-post-page-card" key={post.id}>
                <div className={`student-post-thumbnail student-post-thumbnail-${post.post_type}`}>
                  <span aria-hidden="true">
                    {postTypeIcons[post.post_type] ?? '✦'}
                  </span>
                  <small>CampusLink</small>
                </div>
                <div className="student-post-card-head">
                  <span className={`student-post-type student-post-type-${post.post_type}`}>
                    {postTypeLabels[post.post_type] ?? 'Įrašas'}
                  </span>
                  <time dateTime={post.created_at}>
                    {formatDate(post.created_at)}
                  </time>
                </div>
                <h2>{post.title}</h2>
                <p className="student-post-description">{post.description}</p>

                <div className="student-post-page-details">
                  {post.deadline && (
                    <p>
                      <span>Terminas</span>
                      <strong>
                        {new Date(post.deadline).toLocaleString('lt-LT', {
                          day: 'numeric',
                          month: 'long',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </strong>
                    </p>
                  )}
                  {post.survey_url && (
                    <a
                      className="student-post-link"
                      href={post.survey_url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Dalyvauti apklausoje <span aria-hidden="true">↗</span>
                    </a>
                  )}
                </div>

                <div className="feed-activity-author student-post-page-author">
                  <span>Paskelbė</span>
                  <StudentProfileButton student={post.authorProfile} />
                </div>

                {(post.canEdit || post.canDelete) && (
                  <div className="student-post-actions">
                    {post.canEdit && (
                      <button
                        type="button"
                        onClick={() => navigate(`/edit-post/${post.id}`)}
                      >
                        Redaguoti
                      </button>
                    )}
                    {post.canDelete && (
                      <button
                        type="button"
                        className="danger"
                        disabled={pendingPostId === post.id}
                        onClick={() => handleDelete(post)}
                      >
                        {pendingPostId === post.id ? 'Šalinama...' : 'Pašalinti'}
                      </button>
                    )}
                  </div>
                )}
              </article>
            ))}
          </div>
        ) : (
          <div className="student-posts-empty">
            <span aria-hidden="true">✦</span>
            <h2>Įrašų dar nėra</h2>
            <p>
              {selectedType
                ? 'Pasirinkto tipo įrašų dar niekas nepaskelbė.'
                : 'Būkite pirmi – pasidalinkite apklausa ar paprašykite pagalbos.'}
            </p>
            {selectedType ? (
              <button type="button" onClick={() => setSearchParams({})}>
                Rodyti visus įrašus
              </button>
            ) : (
              <Button onClick={() => navigate('/create-post')}>
                Sukurti pirmą įrašą
              </Button>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
