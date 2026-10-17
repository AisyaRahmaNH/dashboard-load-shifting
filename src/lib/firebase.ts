import { initializeApp } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";
import { getDatabase, type Database } from "firebase/database";

// Nilai diambil dari .env.local (lihat SPEC.md bagian 6.5). File itu tidak ada di GitHub.
const config = {
  apiKey: import.meta.env.VITE_FB_API_KEY,
  authDomain: import.meta.env.VITE_FB_AUTH_DOMAIN,
  databaseURL: import.meta.env.VITE_FB_DATABASE_URL,
  projectId: import.meta.env.VITE_FB_PROJECT_ID,
  appId: import.meta.env.VITE_FB_APP_ID,
};

/** false kalau .env.local belum ada / belum lengkap (mis. baru git clone). */
export const firebaseSiap = Object.values(config).every(Boolean);

const app = firebaseSiap ? initializeApp(config) : null;
export const auth: Auth | null = app ? getAuth(app) : null;
export const db: Database | null = app ? getDatabase(app) : null;
