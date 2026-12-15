import { createRoot } from "react-dom/client";
import "@fontsource-variable/onest";
import "./styles.css";
import { App } from "./App.tsx";
import { applyTheme, readTheme } from "./lib/theme.ts";

applyTheme(readTheme()); // ilk çizimden önce, yanıp sönmesin

createRoot(document.getElementById("root")!).render(<App />);
