import { AppShell } from "@/components/saff/app-shell";
import { Onboarding } from "./onboarding";

export default function WelcomePage() {
  return (
    <AppShell tabBar={false}>
      <div>
        <Onboarding />
      </div>
    </AppShell>
  );
}
