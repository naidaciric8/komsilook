import { Routes, Route } from "react-router";
import { MapPage } from "./pages/MapPage";
import { ReportPage } from "./pages/ReportPage";
import { ProblemPage } from "./pages/ProblemPage";
import { PetitionsPage } from "./pages/PetitionsPage";
import { PetitionPage } from "./pages/PetitionPage";

export function App() {
  return (
    <Routes>
      <Route path="/" element={<MapPage />} />
      <Route path="/report" element={<ReportPage />} />
      <Route path="/problem/:id" element={<ProblemPage />} />
      <Route path="/petitions" element={<PetitionsPage />} />
      <Route path="/petitions/:id" element={<PetitionPage />} />
    </Routes>
  );
}
