import { initializeApp } from "firebase/app";
import { addDoc, collection, getDocs, getFirestore, limit, orderBy, query, serverTimestamp } from "firebase/firestore/lite";

async function protect(app, siteKey) {
 const { ReCaptchaEnterpriseProvider, initializeAppCheck } = await import("firebase/app-check");
 initializeAppCheck(app, { provider: new ReCaptchaEnterpriseProvider(siteKey), isTokenAutoRefreshEnabled: true });
}

export async function connect(config, appCheckKey) {
 const app = initializeApp(config);
 // App Check tiene que estar listo antes de crear Firestore, o las primeras peticiones salen sin token
 if (appCheckKey) await protect(app, appCheckKey);
 const store = getFirestore(app);
 return (name) => {
  const scores = collection(store, name);
  return {
   top: async (count) => (await getDocs(query(scores, orderBy("score", "desc"), limit(count)))).docs.map((doc) => ({ name: doc.get("name"), score: doc.get("score") })),
   add: (player, score) => addDoc(scores, { name: player, score, createdAt: serverTimestamp() }),
  };
 };
}
