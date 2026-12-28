import { AdminCenter } from "./AdminCenter.jsx";
import { StaffLayout } from "./Layout.jsx";

function AdminPanel() {
  return (
    <StaffLayout>
      <AdminCenter />
    </StaffLayout>
  );
}

export { AdminPanel };
