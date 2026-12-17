import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import ActivityCard from '../components/ui/ActivityCard';
import AuthenticatedHeader from '../components/AuthenticatedHeader';
import Button from '../components/ui/Button';
import StudentProfileButton from '../components/StudentProfileButton';
import { getActivities } from '../services/activityService';
import { getStudentPosts } from '../services/studentPostService';
import { getTrips } from '../services/tripService';
import './FeedPage.css';

const postLabels = {
  survey: 'Apklausa',
  project_help: 'Projekto pagalba',
  work_help: 'Darbo pagalba',
};

const postIcons = {
  survey: '◉',
  project_help: '✦',
  work_help: '▤',
};

export default function FeedPage() {
  const [activities, setActivities] = useState([]);
  const [trips, setTrips] = useState([]);
  const [activitiesLoading, setActivitiesLoading] = useState(true);
  const [activitiesError, setActivitiesError] = useState('');
  const [tripsLoading, setTripsLoading] = useState(true);
  const [tripsError, setTripsError] = useState('');
  const [posts, setPosts] = useState([]);
  const [postsLoading, setPostsLoading] = useState(true);
  const [postsError, setPostsError] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;

    async function loadActivities() {
      try {
        const data = await getActivities({ limit: 4 });
        if (active) {
          setActivities(data);
          setActivitiesError('');
        }
      } catch (error) {
        if (active) {
          setActivitiesError(error.message || 'Nepavyko įkelti skelbimų.');
        }
      } finally {
        if (active) setActivitiesLoading(false);
      }
    }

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
        if (active) setTripsLoading(false);
      }
    }

    async function loadPosts() {
      try {
        const data = await getStudentPosts();
        if (active) {
          setPosts(data.slice(0, 3));
          setPostsError('');
        }
      } catch (error) {
        if (active) {
          setPostsError(error.message || 'Nepavyko įkelti įrašų.');
        }
      } finally {
        if (active) setPostsLoading(false);
      }
    }

    loadTrips();
    loadActivities();
    loadPosts();

    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="auth-page feed-page-wrapper">
      <AuthenticatedHeader />
      <main className="feed-main-content">
        <TripsPreview
          trips={trips}
          loading={tripsLoading}
          error={tripsError}
          navigate={navigate}
        />
        <ActivitiesPreview
          activities={activities}
          loading={activitiesLoading}
          error={activitiesError}
          navigate={navigate}
        />
        <StudentPostsPreview
          posts={posts}
          loading={postsLoading}
          error={postsError}
          navigate={navigate}
        />
      </main>
    </div>
  );
}

function TripsPreview({ trips, loading, error, navigate }) {
  return (
    <section className="feed-content-section" aria-labelledby="feed-trips-title">
      <div className="feed-section-banner feed-trips-banner">
        <div>
          <h2 id="feed-trips-title">Artėjančios kelionės</h2>
          <p>Rask bendrakeleivių ir keliauk kartu.</p>
        </div>
        <Button onClick={() => navigate('/trips')}>Visos kelionės</Button>
      </div>

      {loading ? (
        <p className="feed-trips-status">Kraunamos kelionės...</p>
      ) : error ? (
        <p className="feed-trips-status" role="alert">{error}</p>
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
  );
}

function ActivitiesPreview({ activities, loading, error, navigate }) {
  return (
    <section
      className="feed-content-section"
      aria-labelledby="feed-activities-title"
    >
      <div className="feed-section-banner feed-activities-banner">
        <div>
          <h2 id="feed-activities-title">Visi skelbimai</h2>
          <p>Naujausios studentų veiklos iš visų temų.</p>
        </div>
        <Button onClick={() => navigate('/listings')}>Peržiūrėti visus</Button>
      </div>

      {loading ? (
        <p className="activities-status">Kraunami skelbimai...</p>
      ) : error ? (
        <div className="activities-status" role="alert">
          <p>{error}</p>
          <Button onClick={() => window.location.reload()}>
            Bandyti dar kartą
          </Button>
        </div>
      ) : activities.length > 0 ? (
        <div className="activities-grid home-featured-grid">
          {activities.map((activity) => (
            <article className="home-activity-preview" key={activity.id}>
              <ActivityCard
                activity={activity}
                onClick={() => navigate(`/activities/${activity.id}`)}
              />
              <div className="feed-activity-author">
                <span>Įkėlė:</span>
                <StudentProfileButton student={activity.authorProfile} />
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="no-activities">
          <p>Skelbimų dar nėra.</p>
        </div>
      )}
    </section>
  );
}

function StudentPostsPreview({ posts, loading, error, navigate }) {
  return (
    <section className="feed-content-section" aria-labelledby="feed-posts-title">
      <div className="feed-section-banner feed-posts-banner">
        <div>
          <h2 id="feed-posts-title">Studentų įrašai</h2>
          <p>Apklausos, projektų klausimai ir prašymai pagalbos.</p>
        </div>
        <Button onClick={() => navigate('/student-posts')}>
          Visi studentų įrašai
        </Button>
      </div>

      {loading ? (
        <p className="feed-trips-status">Kraunami įrašai...</p>
      ) : error ? (
        <p className="feed-trips-status" role="alert">{error}</p>
      ) : posts.length > 0 ? (
        <div className="student-posts-grid">
          {posts.map((post) => (
            <article className="student-post-card" key={post.id}>
              <div className={`student-post-thumbnail student-post-thumbnail-${post.post_type}`}>
                <span aria-hidden="true">{postIcons[post.post_type] ?? '✦'}</span>
                <small>CampusLink</small>
              </div>
              <div className="student-post-card-head">
                <span className={`student-post-type student-post-type-${post.post_type}`}>
                  {postLabels[post.post_type] ?? 'Įrašas'}
                </span>
                <time dateTime={post.created_at}>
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
            </article>
          ))}
        </div>
      ) : (
        <p className="feed-trips-status">Naujų įrašų kol kas nėra.</p>
      )}
    </section>
  );
}
