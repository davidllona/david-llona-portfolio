import { initializeApp } from "firebase/app";
import { addDoc, collection, getDocs, getFirestore, limit, orderBy, query, serverTimestamp } from "firebase/firestore/lite";

export function connect(config) {
 const db = getFirestore(initializeApp(config));
 const triples = collection(db, "triples");
 return {
  top: async (count) => (await getDocs(query(triples, orderBy("score", "desc"), limit(count)))).docs.map((doc) => ({ name: doc.get("name"), score: doc.get("score") })),
  add: (name, score) => addDoc(triples, { name, score, createdAt: serverTimestamp() }),
 };
}
