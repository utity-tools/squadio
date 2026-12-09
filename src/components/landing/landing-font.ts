import { Inter } from "next/font/google";

// The landing's face (ADR 0018): Inter as a variable font, for its 510 weight. Its page sets the
// variable on the landing, and the phone menu, portalled outside it, sets it again.
export const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
