import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import AuthenticatedHeader from "../AuthenticatedHeader";
import BaseCard from "./BaseCard";
import Button from "./Button";
import StudentProfileButton from "../StudentProfileButton";
import {
  deleteActivity,
  getActivityById,
} from "../../services/activityService";
import "./ActivityDetail.css";

export default function ActivityDetail({ activityId, onBack }) {
  const navigate = useNavigate();
  const [deleting, setDeleting] = useState(false);
  const [actionError, setActionError] = useState("");
  const [result, setResult] = useState({
    activityId: null,
    activity: null,
    loading: true,
    error: null,
  });

  useEffect(() => {
    if (!activityId) return;

    let active = true;

    const fetchActivityDetails = async () => {
      try {
        const found = await getActivityById(activityId);
        if (active) {
          setResult({
            activityId,
            activity: found || null,
            loading: false,
            error: null,
          });
        }
      } catch (err) {
        if (active) {
          setResult({
            activityId,
            activity: null,
            loading: false,
            error: err.message || "Nepavyko užkrauti veiklos.",
          });
        }
      }
    };

    fetchActivityDetails();

    return () => {
      active = false;
    };
  }, [activityId]);

  const currentResult = result.activityId === activityId
    ? result
    : { activity: null, loading: true, error: null };
  const { activity, loading, error } = currentResult;

  async function handleDelete() {
    if (!window.confirm("Ar tikrai norite ištrinti šį skelbimą?")) return;

    setDeleting(true);
    setActionError("");
    try {
      await deleteActivity(activityId);
      navigate("/listings", { replace: true });
    } catch (deleteError) {
      setActionError(
        deleteError.message || "Nepavyko ištrinti skelbimo."
      );
      setDeleting(false);
    }
  }

  return (
    <div className="activity-detail-page">
      <AuthenticatedHeader />
      <main className="activity-detail-container">
        {/* 5 PUNKTAS: Aiškus „Atgal“ veiksmas */}
        <div className="activity-detail-nav">
          <button
            type="button"
            onClick={onBack}
            className="activity-detail-back-btn"
          >
            ← Atgal į skelbimus
          </button>
        </div>

        <BaseCard>
        {/* 4.1 PUNKTAS: Kol informacija kraunasi */}
        {loading && (
          <div className="activity-detail-status">
            <div className="activity-detail-spinner" />
            <p className="activity-detail-loading-text">
              Kraunama skelbimo informacija...
            </p>
          </div>
        )}

        {/* 4.2 PUNKTAS: Jeigu įvyko klaida */}
        {!loading && error && (
          <div className="activity-detail-status">
            <h3 className="activity-detail-error-title">
              Nepavyko užkrauti skelbimo
            </h3>
            <p className="activity-detail-status-desc">{error}</p>
            <Button onClick={onBack}>Grįžti į sąrašą</Button>
          </div>
        )}

        {/* 4.3 PUNKTAS: Jeigu skelbimas ištrintas arba nerastas */}
        {!loading && !error && !activity && (
          <div className="activity-detail-status">
            <h3 className="activity-detail-empty-title">
              Skelbimas nerastas
            </h3>
            <p className="activity-detail-status-desc">
              Šis skelbimas buvo ištrintas arba nebeegzistuoja.
            </p>
            <Button onClick={onBack}>Grįžti į sąrašą</Button>
          </div>
        )}

        {/* 2 PUNKTAS: Pasirinkto skelbimo detalės */}
        {!loading && !error && activity && (
          <div>
            <div className="activity-detail-header">
              {activity.category && (
                <span className="activity-detail-badge">
                  {activity.category}
                </span>
              )}
              {(activity.canEdit || activity.canDelete) && (
                <div className="activity-detail-actions">
                  {activity.canEdit && (
                    <Button
                      onClick={() =>
                        navigate(`/activities/${activity.id}/edit`)
                      }
                    >
                      Redaguoti
                    </Button>
                  )}
                  {activity.canDelete && (
                    <button
                      className="activity-detail-delete-btn"
                      type="button"
                      onClick={handleDelete}
                      disabled={deleting}
                    >
                      {deleting ? "Trinama..." : "Ištrinti skelbimą"}
                    </button>
                  )}
                </div>
              )}
            </div>
            {actionError && (
              <p className="activity-detail-action-error" role="alert">
                {actionError}
              </p>
            )}

            <h1 className="activity-detail-title">{activity.title}</h1>
            <div className="activity-detail-author">
              <span>Veiklą įkėlė:</span>
              <StudentProfileButton student={activity.authorProfile} />
            </div>

            {Array.isArray(activity.image_urls) &&
              activity.image_urls.length > 0 && (
                <div
                  className="activity-detail-images"
                  aria-label={`${activity.title} nuotraukos`}
                >
                  {activity.image_urls.map((imageUrl, index) => (
                    <img
                      key={imageUrl}
                      src={imageUrl}
                      alt={`${activity.title} – nuotrauka ${index + 1}`}
                    />
                  ))}
                </div>
              )}

            {(activity.location || activity.starts_at) && (
              <div className="activity-detail-meta-grid">
                {activity.location && (
                  <div>
                    <div className="activity-detail-meta-label">Vieta</div>
                    <div className="activity-detail-meta-value">
                      {activity.location}
                    </div>
                  </div>
                )}
                {activity.starts_at && (
                  <div>
                    <div className="activity-detail-meta-label">Data</div>
                    <div className="activity-detail-meta-value">
                      {new Date(activity.starts_at).toLocaleString('lt-LT', {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="activity-detail-section">
              <h3 className="activity-detail-section-title">Aprašymas</h3>
              <p className="activity-detail-description">
                {activity.description}
              </p>
            </div>

          </div>
        )}
        </BaseCard>
      </main>
    </div>
  );
}
