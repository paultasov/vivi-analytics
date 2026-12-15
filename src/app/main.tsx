import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { AnalyticsPage } from "../pages/analytics";
import { Comments } from "../widgets/comments";
import { CommentProvider } from "../features/commenting";
import { AppShell } from "../widgets/app-shell";
import "./styles.css";
import "./ui-kit-theme.css";
import "./refinements.css";
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <CommentProvider>
      <AppShell>
        <AnalyticsPage />
      </AppShell>
      <Comments />
    </CommentProvider>
  </StrictMode>,
);
