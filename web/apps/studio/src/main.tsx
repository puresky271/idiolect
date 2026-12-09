import React from "react";
import { createRoot } from "react-dom/client";
import { StudioShell } from "@idiolect/workbench";
import "./studio.css";

function StudioApp() {
  return (
    <main className="studio-viewport">
      <StudioShell standalone probeLive />
    </main>
  );
}

const el = document.getElementById("root");
if (el) {
  createRoot(el).render(
    <React.StrictMode>
      <StudioApp />
    </React.StrictMode>
  );
}
