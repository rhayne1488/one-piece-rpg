import { lazy, Suspense } from "react";
import ErrorBoundary from "./runtime/ErrorBoundary.jsx";
import AppUpdateBanner from "./runtime/AppUpdateBanner.jsx";

const OnePieceGame = lazy(() => import("./OnePiece/OnePieceGame.jsx"));

export default function App() {
  return (
    <ErrorBoundary>
      <AppUpdateBanner />
      <Suspense fallback={<div style={{ position: "fixed", inset: 0, background: "#07192e" }} />}>
        <OnePieceGame />
      </Suspense>
    </ErrorBoundary>
  );
}
