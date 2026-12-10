import { NotFoundCard } from "../not-found";

/** Switched-off features (their pages call notFound()) render inside the app shell, so no second sky. */
export default function AppNotFound() {
  return <NotFoundCard />;
}
