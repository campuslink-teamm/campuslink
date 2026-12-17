import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import ActivityCard from '../components/ui/ActivityCard';
import AuthenticatedHeader from '../components/AuthenticatedHeader';
import Button from '../components/ui/Button';
import { activityCategories } from '../data/activityCategories';
import { getActivities } from '../services/activityService';
import './FeedPage.css';
import './ListingsPage.css';

const validCategories = new Set(activityCategories.map(({ value }) => value));

export default function ListingsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const requestedCategory = searchParams.get('category') ?? '';
  const category = validCategories.has(requestedCategory)
    ? requestedCategory
    : '';

  useEffect(() => {
    let active = true;

    async function loadListings() {
      setLoading(true);
      setError('');

      try {
        const data = await getActivities({
          category: category || undefined,
        });
        if (active) setListings(data);
      } catch (loadError) {
        if (active) {
          setError(loadError.message || 'Nepavyko įkelti skelbimų.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadListings();
    return () => {
      active = false;
    };
  }, [category]);

  function handleCategoryChange(event) {
    const nextCategory = event.target.value;
    setSearchParams(nextCategory ? { category: nextCategory } : {});
  }

  const categoryLabel = activityCategories.find(
    (item) => item.value === category
  )?.label;

  return (
    <div className="auth-page feed-page-wrapper">
      <AuthenticatedHeader />
      <main className="feed-main-content">
        <header className="feed-top-section listings-page-header">
          <div>
            <span className="listings-eyebrow">CampusLink veiklos</span>
            <h1 className="feed-title">
              {categoryLabel ? `${categoryLabel} skelbimai` : 'Visi skelbimai'}
            </h1>
            <p className="feed-subtitle">
              Atraskite veiklas, raskite bendraminčių ir prisijunkite prie studentų bendruomenės.
            </p>
          </div>
          <Button onClick={() => navigate('/create')}>+ Naujas skelbimas</Button>
        </header>

        <div className="listings-filter">
          <label htmlFor="listing-category-filter">Kategorija</label>
          <select
            id="listing-category-filter"
            value={category}
            onChange={handleCategoryChange}
          >
            <option value="">Visos kategorijos</option>
            {activityCategories.map(({ value, label }) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
          {!loading && !error && (
            <span className="listings-result-count">
              {listings.length} {listings.length === 1 ? 'skelbimas' : 'skelbimų'}
            </span>
          )}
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
        ) : listings.length > 0 ? (
          <div className="activities-grid listings-results">
            {listings.map((listing) => (
              <ActivityCard
                key={listing.id}
                activity={listing}
                onClick={() => navigate(`/activities/${listing.id}`)}
              />
            ))}
          </div>
        ) : (
          <div className="no-activities">
            <p>Šioje kategorijoje skelbimų dar nėra.</p>
            {category && (
              <Button onClick={() => setSearchParams({})}>
                Rodyti visas kategorijas
              </Button>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
