import BaseCard from "./BaseCard";
import { activityCategories } from "../../data/activityCategories";
import "./ActivityCard.css";

export default function ActivityCard({
  activity,
  onClick,
}) {
  if (!activity) return null;

  const formatDate = (dateString) => {
    if (!dateString) return "";
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return dateString;

    return date.toLocaleString("lt-LT", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  };
  const categoryLabel = activityCategories.find(
    ({ value }) => value === activity.category
  )?.label ?? activity.category;

  return (
    <div
      className="activity-card-outer"
      role="button"
      tabIndex={0}
      onClick={() => onClick && onClick(activity)}
      onKeyDown={(event) => {
        if (onClick && (event.key === "Enter" || event.key === " ")) {
          event.preventDefault();
          onClick(activity);
        }
      }}
    >
      <BaseCard>
        <div className="activity-card-image-wrapper">
          <img
            src={activity.image || '/images/home-bg2.webp'}
            alt=""
            className="activity-card-image"
          />
          {categoryLabel && (
            <span className="activity-card-category">{categoryLabel}</span>
          )}
        </div>

        <div className="activity-card-content">
          <h3 className="activity-card-title">{activity.title}</h3>
          <p className="activity-card-description">{activity.description}</p>

          <div className="activity-card-meta">
            <span aria-hidden="true">◷</span>
            <time dateTime={activity.starts_at}>
              {formatDate(activity.starts_at)}
            </time>
          </div>
          {activity.location && (
            <p className="activity-card-location">{activity.location}</p>
          )}
        </div>
      </BaseCard>
    </div>
  );
}
