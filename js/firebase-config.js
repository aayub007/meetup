export const firebaseConfig = {
  apiKey: "AIzaSyCJ00QLn04EpyAlDr-hXokdoJXrMK_43Gc",
  authDomain: "meetup-2f982.firebaseapp.com",
  projectId: "meetup-2f982",
  appId: "1:234563118047:web:22e3fc91bdb2a04d909a6a"
};

export const isFirebaseConfigured = Object.values(firebaseConfig).every(value => typeof value === "string" && value.trim() && !value.includes("YOUR_"));