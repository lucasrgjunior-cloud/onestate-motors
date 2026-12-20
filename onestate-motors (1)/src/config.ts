/**
 * OneState Motors — Configuração Centralizada de Serviços (Firebase)
 *
 * COMO CONFIGURAR COM SEU PRÓPRIO PROJETO FIREBASE:
 * 1. Acesse o Firebase Console (https://console.firebase.google.com/).
 * 2. Crie um projeto e adicione um App Web para obter as credenciais (apiKey, authDomain, projectId, etc.).
 * 3. Habilite:
 *    - Authentication -> Sign-in method -> E-mail/Senha (e opcionalmente Google)
 *    - Cloud Firestore -> Crie o banco e implante as regras de `firestore.rules`
 *    - Firebase Storage -> Habilite o bucket para upload das fotos dos veículos e documentos
 * 4. Substitua os valores em `firebase-applet-config.json` (ou configure as variáveis
 *    VITE_FIREBASE_* no ambiente).
 *
 * MODO DEMONSTRAÇÃO SEGURO EM MEMÓRIA:
 * Caso as credenciais não estejam configuradas ou o provedor E-mail/Senha ainda não tenha
 * sido ativado no console do Firebase, a camada de serviços ativa automaticamente um fallback
 * seguro mantido exclusivamente na memória RAM da sessão (sem senhas em texto puro e sem
 * gravar dados sensíveis no localStorage).
 */

import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDocFromServer,
  type Firestore,
} from 'firebase/firestore';
import { getStorage, type FirebaseStorage } from 'firebase/storage';
import appletFirebaseConfig from '../firebase-applet-config.json';

export interface FirebaseAppConfig {
  projectId: string;
  appId: string;
  apiKey: string;
  authDomain: string;
  firestoreDatabaseId?: string;
  storageBucket?: string;
  messagingSenderId?: string;
}

/** E-mails exclusivos de administrador com permissão para excluir qualquer anúncio */
export const ADMIN_EMAILS: readonly string[] = [
  'lucasrgjunior@gmail.com',
  'lucas.junior@dpsp.com.br',
];

/** Prazo máximo (em dias) para anúncios não vendidos antes da exclusão automática */
export const LISTING_EXPIRATION_DAYS = 90;
export const LISTING_EXPIRATION_MS = LISTING_EXPIRATION_DAYS * 24 * 60 * 60 * 1000;

export const firebaseConfig: FirebaseAppConfig = {
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || appletFirebaseConfig.projectId || '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || appletFirebaseConfig.appId || '',
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || appletFirebaseConfig.apiKey || '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || appletFirebaseConfig.authDomain || '',
  firestoreDatabaseId:
    import.meta.env.VITE_FIREBASE_FIRESTORE_DATABASE_ID ||
    appletFirebaseConfig.firestoreDatabaseId ||
    '(default)',
  storageBucket:
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || appletFirebaseConfig.storageBucket || '',
  messagingSenderId:
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID ||
    appletFirebaseConfig.messagingSenderId ||
    '',
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.projectId &&
    firebaseConfig.projectId !== 'remixed-project-id' &&
    firebaseConfig.appId
);

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;
let storage: FirebaseStorage | null = null;

if (isFirebaseConfigured) {
  app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = firebaseConfig.firestoreDatabaseId && firebaseConfig.firestoreDatabaseId !== '(default)'
    ? getFirestore(app, firebaseConfig.firestoreDatabaseId)
    : getFirestore(app);
  storage = getStorage(app);

  // Validação inicial de conectividade com o Firestore
  void (async function testConnection() {
    if (!db) return;
    try {
      await getDocFromServer(doc(db, 'test', 'connection'));
    } catch (error) {
      if (error instanceof Error && error.message.includes('the client is offline')) {
        console.error('Verifique sua configuração do Firebase: cliente offline.');
      }
    }
  })();
}

export { app, auth, db, storage };
