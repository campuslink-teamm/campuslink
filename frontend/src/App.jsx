import { useEffect } from 'react';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
  useNavigate,
  useLocation,
  useParams
} from 'react-router-dom';

import HomePage from './pages/HomePage';
import SignInPage from './pages/SignInPage';
import RegisterPage from './pages/RegisterPage';
import FeedPage from './pages/FeedPage';
import ProfilePage from './pages/ProfilePage';
import MyListingsPage from './pages/MyListingsPage'; // Pridėtas Mano skelbimų puslapio importas
import CreateActivityForm from './components/ui/CreateActivityForm';
import TripsPage from './pages/TripPage';
import ActivityDetail from './components/ui/ActivityDetail';
import CreatePostPage from './pages/CreatePostPage';
import ListingsPage from './pages/ListingsPage';
import StudentPostsPage from './pages/StudentPostsPage';

// Puslapių apsauga
import ProtectedRoute from './components/ProtectedRoute';
import { getSupabaseClient, isSupabaseConfigured } from './supabase/supabaseClient';

export default function App() {
  return (
    <Router>
      <PasswordRecoveryRedirect />
      <Routes>
        {/* Vieši puslapiai */}
        <Route path="/" element={<HomePage />} />
        <Route path="/signin" element={<SignInPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        
        {/* Tik prisijungusiems naudotojams */}
        <Route
          path="/feed"
          element={
            <ProtectedRoute>
              <FeedPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/listings"
          element={
            <ProtectedRoute>
              <ListingsPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/student-posts"
          element={
            <ProtectedRoute>
              <StudentPostsPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/trips"
          element={
            <ProtectedRoute>
              <TripsPage />
            </ProtectedRoute>
          }
        />

        {/* Mano skelbimų puslapis */}
        <Route
          path="/my-listings"
          element={
            <ProtectedRoute>
              <MyListingsPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/create"
          element={
            <ProtectedRoute>
              <CreateActivityForm />
            </ProtectedRoute>
          }
        />
        <Route
          path="/activities/:activityId/edit"
          element={
            <ProtectedRoute>
              <CreateActivityForm />
            </ProtectedRoute>
          }
        />
        <Route
          path="/create-post"
          element={
            <ProtectedRoute>
              <CreatePostPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/edit-post/:postId"
          element={
            <ProtectedRoute>
              <CreatePostPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/activities/:activityId"
          element={
            <ProtectedRoute>
              <ActivityDetailRoute />
            </ProtectedRoute>
          }
        />
        {/* Naudotojo profilis */}
        <Route
          path="/profile"
          element={
            <ProtectedRoute>
              <ProfilePage />
            </ProtectedRoute>
          }
        />
        {/* Nežinomas adresas */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Router>
  );
}

function ActivityDetailRoute() {
  const { activityId } = useParams();
  const navigate = useNavigate();

  return (
    <ActivityDetail
      activityId={activityId}
      onBack={() => navigate('/feed')}
    />
  );
}
// Supabase can return to the site's root after recovery (e.g. if the
// redirect URL was not allowlisted). Open the password form instead of
// leaving the user on the sign-in / registration landing page.
function PasswordRecoveryRedirect() {
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (!isSupabaseConfigured) return;

    const isRecoveryCallback =
      new URLSearchParams(location.search).get('type') === 'recovery' ||
      new URLSearchParams(location.hash.slice(1)).get('type') === 'recovery';

    if (isRecoveryCallback && location.pathname !== '/reset-password') {
      navigate('/reset-password' + location.search + location.hash, { replace: true });
    }

    const { data: { subscription } } = getSupabaseClient().auth.onAuthStateChange(
      (event) => {
        if (event === 'PASSWORD_RECOVERY' && window.location.pathname !== '/reset-password') {
          navigate('/reset-password', { replace: true });
        }
      }
    );

    return () => subscription.unsubscribe();
  }, [location.pathname, location.search, location.hash, navigate]);

  return null;
}
