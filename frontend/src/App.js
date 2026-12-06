import "@/App.css";
import { BrowserRouter, Routes, Route, Navigate, Outlet, useLocation } from "react-router-dom";
import { Show } from "@clerk/react";
import { Toaster } from "@/components/ui/sonner";
import ClerkAuthProvider from "@/components/auth/ClerkAuthProvider";
import { AppDataProvider, useAppData } from "@/lib/appdata";
import Landing from "@/pages/Landing";
import AuthPage from "@/pages/AuthPage";
import Onboarding from "@/pages/Onboarding";
import Mission from "@/pages/Mission";
import GapScan from "@/pages/GapScan";
import Review from "@/pages/Review";
import Score from "@/pages/Score";
import Inspector from "@/pages/Inspector";
import Viva from "@/pages/Viva";
import ProfileSettings from "@/pages/ProfileSettings";
import PublicProfile from "@/pages/PublicProfile";
import Learn from "@/pages/Learn";
import Lesson from "@/pages/Lesson";
import Events from "@/pages/Events";
import Opportunities from "@/pages/Opportunities";
import SharedLesson from "@/pages/SharedLesson";
import EventDetail from "@/pages/EventDetail";
import EventNew from "@/pages/EventNew";

function Gate() {
  const { data, error } = useAppData();
  const { pathname } = useLocation();
  if (error && !data) return <p data-testid="app-load-error" className="p-8 text-navy-500">Could not load your workspace. Refresh to retry.</p>;
  if (!data) return <div data-testid="app-loading" className="grid min-h-screen place-items-center font-mono text-sm text-navy-500">loading...</div>;
  const done = data.profile.onboarded;
  if (pathname !== "/onboarding" && !done) return <Navigate to="/onboarding" replace />;
  return <Outlet />;
}

function PrivateLayout() {
  return (
    <>
      <Show when="signed-in"><AppDataProvider><Gate /></AppDataProvider></Show>
      <Show when="signed-out"><Navigate to="/sign-in" replace /></Show>
    </>
  );
}

function App() {
  return (
    <div className="App">
      <BrowserRouter>
        <ClerkAuthProvider>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/sign-in/*" element={<AuthPage mode="in" />} />
            <Route path="/sign-up/*" element={<AuthPage mode="up" />} />
            <Route path="/p/:handle" element={<PublicProfile />} />
            <Route path="/events" element={<Events />} />
            <Route path="/opportunities" element={<Opportunities />} />
            <Route path="/l/:key" element={<SharedLesson />} />
            <Route path="/events/:id" element={<EventDetail />} />
            <Route element={<PrivateLayout />}>
              <Route path="/onboarding" element={<Onboarding />} />
              <Route path="/app" element={<Mission />} />
              <Route path="/app/gap" element={<GapScan />} />
              <Route path="/app/review/:id" element={<Review />} />
              <Route path="/app/score/:id" element={<Score />} />
              <Route path="/app/inspect/:id" element={<Inspector />} />
              <Route path="/app/viva/:id" element={<Viva />} />
              <Route path="/app/profile" element={<ProfileSettings />} />
              <Route path="/app/learn" element={<Learn />} />
              <Route path="/app/learn/lesson" element={<Lesson />} />
              <Route path="/app/events/new" element={<EventNew />} />
              <Route path="/app/events/:id/edit" element={<EventNew />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          <Toaster richColors position="top-right" />
        </ClerkAuthProvider>
      </BrowserRouter>
    </div>
  );
}

export default App;
