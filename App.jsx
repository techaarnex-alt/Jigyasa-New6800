import { lazy, Suspense } from "react";
import { SiteProvider } from "./context/SiteContext.jsx";
import PublicWebsite from "./features/public-site/PublicWebsite.jsx";

const StaffSoftware = lazy(
  () => import("./components/software/StaffSoftware.jsx"),
);

export default function App({ staff = false }) {
  if (staff) {
    return (
      <Suspense fallback={null}>
        <StaffSoftware />
      </Suspense>
    );
  }

  return (
    <SiteProvider>
      <PublicWebsite />
    </SiteProvider>
  );
}
