import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import Button from '../components/ui/Button';
import AuthenticatedHeader from '../components/AuthenticatedHeader';
import StudentProfileButton from '../components/StudentProfileButton';
import { getActivities } from '../services/activityService';
import { getTrips } from '../services/tripService';

import './FeedPage.css';

export default function FeedPage() {
  const [activities, setActivities] = useState([]);
  const [trips, setTrips] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [tripsLoading, setTripsLoading] = useState(true);
  const [tripsError, setTripsError] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;

    async function loadActivities() {
      try {
        const data = await getActivities();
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

    return () => {
      active = false;
    };
  }, []);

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

        </div>

        <section
          className="feed-content-section"
          aria-labelledby="feed-activities-title"
        >
          <div className="feed-section-banner feed-activities-banner">
            <div>
              <h2 id="feed-activities-title">Studentų veiklos</h2>
              <p>Atrask veiklas ir prisijunk prie bendruomenės.</p>
            </div>
          </div>

          <div className="activities-grid">
            {loading ? (
              <p className="activities-status">Kraunamos veiklos...</p>
            ) : loadError ? (
              <div className="activities-status" role="alert">
                <p>{loadError}</p>
                <Button onClick={() => window.location.reload()}>
                  Bandyti dar kartą
                </Button>
              </div>
            ) : activities.length > 0 ? (
              activities.map((activity) => (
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
              ))
            ) : (
              <div className="no-activities">
                <p>Šiuo metu aktyvių veiklų nėra.</p>
                <p>Grįžk vėliau ir atrask naujų veiklų.</p>
              </div>
            )}
          </div>
        </section>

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