// Replace these values with the web app configuration from your Firebase project.
export const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  appId: "YOUR_APP_ID"
};

export const isFirebaseConfigured = Object.values(firebaseConfig).every(value => typeof value === "string" && value.trim() && !value.includes("YOUR_"));
