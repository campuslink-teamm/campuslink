import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import Button from '../components/ui/Button';
import AuthenticatedHeader from '../components/AuthenticatedHeader';
import StudentProfileButton from '../components/StudentProfileButton';
import { getActivityPreviews } from '../services/activityService';
import { activityCategories } from '../data/activityCategories';
import { getTrips } from '../services/tripService';
import {
  deleteStudentPost,
  getStudentPosts,
} from '../services/studentPostService';

import './FeedPage.css';

export default function FeedPage() {
  const [activities, setActivities] = useState([]);
  const [trips, setTrips] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [tripsLoading, setTripsLoading] = useState(true);
  const [tripsError, setTripsError] = useState('');
  const [posts, setPosts] = useState([]);
  const [postsLoading, setPostsLoading] = useState(true);
  const [postsError, setPostsError] = useState('');
  const [postActionError, setPostActionError] = useState('');
  const [postActionId, setPostActionId] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;

    async function loadActivities() {
      try {
        const data = await getActivityPreviews(
          activityCategories.map(({ value }) => value),
          3
        );
        if (active) {
          setActivities(data);
          setLoadError('');
        }
      } catch (error) {
        if (active) {
          setLoadError(error.message || 'Nepavyko įkelti veiklų.');
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadActivities();

    async function loadTrips() {
      try {
        const result = await getTrips();
        if (active) {
          setTrips(result.trips.slice(0, 3));
          setTripsError('');
        }
      } catch (error) {
        if (active) {
          setTripsError(error.message || 'Nepavyko įkelti kelionių.');
        }
      } finally {
        if (active) {
          setTripsLoading(false);
        }
      }
    }

    loadTrips();

    async function loadPosts() {
      try {
        const data = await getStudentPosts();
        if (active) {
          setPosts(data.slice(0, 6));
          setPostsError('');
        }
      } catch (error) {
        if (active) {
          setPostsError(error.message || 'Nepavyko įkelti įrašų.');
        }
      } finally {
        if (active) {
          setPostsLoading(false);
        }
      }
    }

    loadPosts();

    return () => {
      active = false;
    };
  }, []);

  async function handleDeletePost(post) {
    if (!window.confirm('Ar tikrai norite pašalinti šį įrašą?')) {
      return;
    }

    setPostActionId(post.id);
    setPostActionError('');
    try {
      await deleteStudentPost(post.id);
      setPosts((current) => current.filter(({ id }) => id !== post.id));
    } catch (error) {
      setPostActionError(error.message || 'Nepavyko pašalinti įrašo.');
    } finally {
      setPostActionId('');
    }
  }

  return (
    <div className="auth-page feed-page-wrapper">
      <AuthenticatedHeader />

      {/* Pagrindinė puslapio dalis */}
      <main className="feed-main-content">
        <div className="feed-top-section">

          <div>
            <h1 className="feed-title">
              CampusLink bendruomenė
            </h1>

            <p className="feed-subtitle">
              Atrask veiklas, rask bendrakeleivių ir prisijunk!
            </p>
          </div>
          <Button onClick={() => navigate('/create')}>+ Naujas skelbimas</Button>
        </div>

        <section
          className="feed-content-section"
          aria-labelledby="feed-posts-title"
        >
          <div className="feed-section-banner feed-posts-banner">
            <div>
              <h2 id="feed-posts-title">Studentų įrašai</h2>
              <p>Apklausos, projektų klausimai ir prašymai pagalbos.</p>
            </div>
            <Button onClick={() => navigate('/create-post')}>
              Sukurti įrašą
            </Button>
          </div>

          {postsLoading ? (
            <p className="feed-trips-status">Kraunami įrašai...</p>
          ) : postsError ? (
            <p className="feed-trips-status" role="alert">{postsError}</p>
          ) : posts.length > 0 ? (
            <div className="student-posts-grid">
              {postActionError && (
                <p className="feed-trips-status" role="alert">
                  {postActionError}
                </p>
              )}
              {posts.map((post) => {
                const labels = {
                  survey: 'Apklausa',
                  project_help: 'Projekto pagalba',
                  work_help: 'Darbo pagalba',
                };

                return (
                  <article className="student-post-card" key={post.id}>
                    <div className="student-post-card-head">
                      <span className={`student-post-type student-post-type-${post.post_type}`}>
                        {labels[post.post_type] ?? 'Įrašas'}
                      </span>
                      <time>
                        {new Date(post.created_at).toLocaleDateString('lt-LT', {
                          day: 'numeric',
                          month: 'short',
                        })}
                      </time>
                    </div>
                    <h3>{post.title}</h3>
                    <p className="student-post-description">{post.description}</p>
                    {post.deadline && (
                      <p className="student-post-deadline">
                        Terminas:{' '}
                        {new Date(post.deadline).toLocaleString('lt-LT', {
                          day: 'numeric',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </p>
                    )}
                    {post.survey_url && (
                      <a
                        className="student-post-link"
                        href={post.survey_url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Atsakyti į apklausą
                      </a>
                    )}
                    <div className="feed-activity-author">
                      <span>Įkėlė:</span>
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
                            onClick={() => handleDeletePost(post)}
                            disabled={postActionId === post.id}
                          >
                            {postActionId === post.id ? 'Šalinama...' : 'Pašalinti'}
                          </button>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          ) : (
            <p className="feed-trips-status">
              Įrašų dar nėra. Paskelbk pirmas!
            </p>
          )}
        </section>

        {activityCategories.map(({ value, label }) => {
          const categoryActivities = activities.filter(
            (activity) => activity.category === value
          );
          const allListingsUrl = `/listings?category=${encodeURIComponent(value)}`;

          return (
            <section
              className="feed-content-section"
              aria-labelledby={`feed-category-${value}`}
              key={value}
            >
              <div className="feed-section-banner feed-activities-banner">
                <div>
                  <h2 id={`feed-category-${value}`}>{label}</h2>
                  <p>Naujausi studentų skelbimai šioje kategorijoje.</p>
                </div>
                <Button onClick={() => navigate(allListingsUrl)}>
                  Visi kategorijos skelbimai
                </Button>
              </div>

              {loading ? (
                <p className="activities-status">Kraunami skelbimai...</p>
              ) : loadError ? (
                <div className="activities-status" role="alert">
                  <p>{loadError}</p>
                  <Button onClick={() => window.location.reload()}>
                    Bandyti dar kartą
                  </Button>
                </div>
              ) : categoryActivities.length > 0 ? (
                <div className="activities-grid">
                  {categoryActivities.map((activity) => (
                    <article
                      className="feed-trip-card feed-activity-card"
                      key={activity.id}
                    >
                      <button
                        className="feed-activity-open"
                        type="button"
                        onClick={() => navigate(`/activities/${activity.id}`)}
                      >
                        {activity.image && (
                          <img
                            className="feed-activity-image"
                            src={activity.image}
                            alt=""
                          />
                        )}
                        <p className="feed-trip-date">
                          {new Date(activity.starts_at).toLocaleString('lt-LT', {
                            weekday: 'short',
                            day: 'numeric',
                            month: 'long',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </p>
                        <h3 className="feed-activity-title">{activity.title}</h3>
                        {activity.location && (
                          <p className="feed-activity-location">
                            {activity.location}
                          </p>
                        )}
                        <p className="feed-activity-description">
                          {activity.description}
                        </p>
                      </button>
                      <div className="feed-activity-author">
                        <span>Įkėlė:</span>
                        <StudentProfileButton student={activity.authorProfile} />
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="no-activities">
                  <p>Šioje kategorijoje skelbimų dar nėra.</p>
                  <Button onClick={() => navigate(allListingsUrl)}>
                    Peržiūrėti visus skelbimus
                  </Button>
                </div>
              )}
            </section>
          );
        })}

        <section
          className="feed-content-section"
          aria-labelledby="feed-trips-title"
        >
          <div className="feed-section-banner feed-trips-banner">
            <div>
              <h2 id="feed-trips-title">Artėjančios kelionės</h2>
              <p>Rask bendrakeleivių ir keliauk kartu.</p>
            </div>
            <Button onClick={() => navigate('/trips')}>
              Visos kelionės
            </Button>
          </div>

          {tripsLoading ? (
            <p className="feed-trips-status">Kraunamos kelionės...</p>
          ) : tripsError ? (
            <p className="feed-trips-status" role="alert">
              {tripsError}
            </p>
          ) : trips.length > 0 ? (
            <div className="feed-trips-grid">
              {trips.map((trip) => (
                <article className="feed-trip-card" key={trip.id}>
                  <p className="feed-trip-date">
                    {new Date(trip.departure_at).toLocaleString('lt-LT', {
                      weekday: 'short',
                      day: 'numeric',
                      month: 'long',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </p>
                  <div className="feed-trip-route">
                    <strong>{trip.origin}</strong>
                    <span aria-hidden="true">→</span>
                    <strong>{trip.destination}</strong>
                  </div>
                  <div className="feed-trip-details">
                    <span>
                      {trip.seatsLeft > 0
                        ? `${trip.seatsLeft} laisv. viet.`
                        : 'Vietų nėra'}
                    </span>
                    <strong>
                      {new Intl.NumberFormat('lt-LT', {
                        style: 'currency',
                        currency: 'EUR',
                      }).format(Number(trip.price_per_seat))}
                    </strong>
                  </div>
                  <div className="feed-trip-driver">
                    <span>Vairuotojas:</span>
                    <StudentProfileButton student={trip.driverProfile} />
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <p className="feed-trips-status">
              Artėjančių kelionių dar nėra. Paskelbk pirmas!
            </p>
          )}
        </section>
      </main>

    </div>
  );
}