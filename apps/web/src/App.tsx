import { Routes, Route } from "react-router";
import { MapPage } from "./pages/MapPage";
import { ReportPage } from "./pages/ReportPage";
import { ProblemPage } from "./pages/ProblemPage";
import { PetitionsPage } from "./pages/PetitionsPage";
import { PetitionPage } from "./pages/PetitionPage";
import { Layout } from "./components/Layout";

export function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<MapPage />} />
        <Route path="/report" element={<ReportPage />} />
        <Route path="/problem/:id" element={<ProblemPage />} />
        <Route path="/petitions" element={<PetitionsPage />} />
        <Route path="/petitions/:id" element={<PetitionPage />} />
      </Route>
    </Routes>
  );
}
