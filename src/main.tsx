import { createRoot } from "react-dom/client";
import "@fontsource-variable/onest";
import "./styles.css";
import "./studio.css";
import { App } from "./App.tsx";
import "./lib/install.ts";
import { applyLook, readLook } from "./lib/look.ts";

applyLook(readLook()); // ilk çizimden önce, yanıp sönmesin

createRoot(document.getElementById("root")!).render(<App />);
