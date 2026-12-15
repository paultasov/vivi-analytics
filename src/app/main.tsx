import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { AnalyticsPage } from "../pages/analytics";
import { AppShell } from "../widgets/app-shell";
import "./styles.css";
import "./ui-kit-theme.css";
import "./refinements.css";
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AppShell>
      <AnalyticsPage />
    </AppShell>
  </StrictMode>,
);
