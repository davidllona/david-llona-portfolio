import { initializeApp } from "firebase/app";
import { addDoc, collection, getDocs, getFirestore, limit, orderBy, query, serverTimestamp, where } from "firebase/firestore/lite";

async function protect(app, siteKey) {
 const { ReCaptchaEnterpriseProvider, initializeAppCheck } = await import("firebase/app-check");
 initializeAppCheck(app, { provider: new ReCaptchaEnterpriseProvider(siteKey), isTokenAutoRefreshEnabled: true });
}

export async function connect(config, appCheckKey) {
 const app = initializeApp(config);
 // App Check tiene que estar listo antes de crear Firestore, o las primeras peticiones salen sin token
 if (appCheckKey) await protect(app, appCheckKey);
 const store = getFirestore(app);
 // Con «game», la colección es compartida (la de los recreativos) y cada puntuación lleva su juego; con «lower», gana el más bajo
 return (name, game, lower = false) => {
  const scores = collection(store, name);
  const only = game ? [where("juego", "==", game)] : [];
  return {
   top: async (count) => (await getDocs(query(scores, ...only, orderBy("score", lower ? "asc" : "desc"), limit(count)))).docs.map((doc) => ({ name: doc.get("name"), score: doc.get("score"), ...(doc.get("run") && { run: doc.get("run") }) })),
   add: (player, score, extra = {}) => addDoc(scores, { ...(game && { juego: game }), name: player, score, ...extra, createdAt: serverTimestamp() }),
  };
 };
}
