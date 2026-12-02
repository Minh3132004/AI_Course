import { AuthProvider } from "./context/AuthContext";
import { EventsPage } from "./pages/EventsPage";

export default function App() {
  return (
    <AuthProvider>
      <EventsPage />
    </AuthProvider>
  );
}
