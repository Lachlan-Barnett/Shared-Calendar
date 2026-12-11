// ============================================================
//  Calendar settings. Events themselves now live in the shared
//  database and are added from the app's + button.
// ============================================================

const CALENDAR = {
  title: "Our Calendar",
  subtitle: "Shared schedule",
  weekStartsOn: 1, // 0 = Sunday, 1 = Monday
};

// Categories give events their colour. Add/rename as you like.
const CATEGORIES = {
  general:   { label: "General",   color: "#4f7cff" },
  food:      { label: "Food",      color: "#e8590c" },
  travel:    { label: "Travel",    color: "#2b8a3e" },
  sights:    { label: "Sights",    color: "#ae3ec9" },
  important: { label: "Important", color: "#c92a2a" },
};

// Firebase project settings (Firebase console → Project settings → Your apps → Web app).
// While this is left empty the app runs in "this phone only" test mode.
const FIREBASE_CONFIG = null;
// const FIREBASE_CONFIG = {
//   apiKey: "...",
//   authDomain: "....firebaseapp.com",
//   projectId: "...",
//   appId: "...",
// };
