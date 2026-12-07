import { Routes, Route } from "react-router";
import { MapaPage } from "./pages/MapaPage";
import { PrijaviPage } from "./pages/PrijaviPage";
import { ProblemPage } from "./pages/ProblemPage";
import { PeticijePage } from "./pages/PeticijePage";
import { PeticijaPage } from "./pages/PeticijaPage";

export function App() {
  return (
    <Routes>
      <Route path="/" element={<MapaPage />} />
      <Route path="/prijavi" element={<PrijaviPage />} />
      <Route path="/problem/:id" element={<ProblemPage />} />
      <Route path="/peticije" element={<PeticijePage />} />
      <Route path="/peticija/:id" element={<PeticijaPage />} />
    </Routes>
  );
}
