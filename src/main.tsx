import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./tailwind.css";
import SpriteGen from "./SpriteGen.tsx";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <SpriteGen />
  </StrictMode>,
);
