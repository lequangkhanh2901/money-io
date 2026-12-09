import { RouterProvider } from "@tanstack/react-router";
import { createRoot } from "react-dom/client";
import { router } from "./router";
import "./globals.css";

const root = document.getElementById("root");

if (!root) throw new Error("Missing React root element");

createRoot(root).render(<RouterProvider router={router} />);
