import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  updateProfile,
  type User as FirebaseUser,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { ADMIN_EMAILS, auth, db, isFirebaseConfigured } from '../config';
import type { UserSession } from '../types';
import {
  FIELD_LIMITS,
  generateSafeId,
  hashPasswordInMemory,
  sanitizeText,
  validateEmail,
  validateStrongPassword,
  verifyPasswordInMemory,
} from '../utils/security';
import { handleFirestoreError, OperationType } from './firebaseError';

/**
 * Armazenamento seguro exclusivamente em memória RAM (modo demonstração).
 * Nenhuma senha é armazenada em texto puro (sempre PBKDF2-SHA256 com salt aleatório)
 * e nenhum dado sensível ou token é persistido em localStorage/sessionStorage.
 */
interface MemoryAccountRecord {
  uid: string;
  email: string;
  displayName: string;
  passwordHashHex: string;
  saltHex: string;
}

const memoryAccounts = new Map<string, MemoryAccountRecord>();
let activeMemorySession: UserSession | null = null;
const memorySessionListeners = new Set<(session: UserSession | null) => void>();

function notifyMemoryListeners() {
  memorySessionListeners.forEach((cb) => cb(activeMemorySession));
}

function isAdminAccount(email: string | null | undefined, emailVerified: boolean): boolean {
  if (!emailVerified || !email) return false;
  return ADMIN_EMAILS.includes(email.trim().toLowerCase());
}

function mapFirebaseUser(user: FirebaseUser): UserSession {
  const safeName = sanitizeText(
    user.displayName || user.email?.split('@')[0] || 'Piloto OneState',
    FIELD_LIMITS.displayNameMax
  );
  const email = user.email || '';
  return {
    uid: user.uid,
    email,
    displayName: safeName.length >= 2 ? safeName : 'Piloto OneState',
    emailVerified: user.emailVerified,
    isAdmin: isAdminAccount(email, user.emailVerified),
    authMode: 'firebase',
  };
}

async function ensureFirestoreUserProfile(user: FirebaseUser): Promise<void> {
  if (!db || !user.emailVerified || !user.email) return;
  const profilePath = `users/${user.uid}`;
  const profileRef = doc(db, 'users', user.uid);

  try {
    const snap = await getDoc(profileRef);
    if (!snap.exists()) {
      const safeName = sanitizeText(
        user.displayName || user.email.split('@')[0] || 'Piloto OneState',
        FIELD_LIMITS.displayNameMax
      );
      await setDoc(profileRef, {
        uid: user.uid,
        displayName: safeName.length >= 2 ? safeName : 'Piloto OneState',
        email: user.email.slice(0, FIELD_LIMITS.emailMax),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, profilePath);
  }
}

export function subscribeToAuth(callback: (session: UserSession | null, ready: boolean) => void): () => void {
  let firebaseUser: UserSession | null = null;
  let firebaseReady = !isFirebaseConfigured || !auth;

  const emit = () => {
    callback(firebaseUser || activeMemorySession, firebaseReady);
  };

  const memoryHandler = () => {
    emit();
  };
  memorySessionListeners.add(memoryHandler);

  let unsubscribeFirebase: (() => void) | undefined;
  if (isFirebaseConfigured && auth) {
    unsubscribeFirebase = onAuthStateChanged(auth, (user) => {
      firebaseReady = true;
      if (user) {
        firebaseUser = mapFirebaseUser(user);
        activeMemorySession = null;
        void ensureFirestoreUserProfile(user).catch(() => {
          // Erro já registrado via handleFirestoreError
        });
      } else {
        firebaseUser = null;
      }
      emit();
    });
  } else {
    emit();
  }

  return () => {
    memorySessionListeners.delete(memoryHandler);
    if (unsubscribeFirebase) unsubscribeFirebase();
  };
}

export interface AuthActionResult {
  session: UserSession;
  usedMemoryFallback: boolean;
  notice?: string;
}

export async function signInWithGoogleAccount(): Promise<AuthActionResult> {
  if (!isFirebaseConfigured || !auth) {
    throw new Error('Firebase não configurado para login com Google.');
  }
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });

  try {
    const credential = await signInWithPopup(auth, provider);
    activeMemorySession = null;
    notifyMemoryListeners();
    await ensureFirestoreUserProfile(credential.user).catch(() => {});
    return {
      session: mapFirebaseUser(credential.user),
      usedMemoryFallback: false,
    };
  } catch (error) {
    const code = (error as { code?: string })?.code || '';
    if (code === 'auth/popup-closed-by-user') {
      throw new Error('Janela de login fechada antes da conclusão.');
    }
    if (code === 'auth/popup-blocked') {
      throw new Error('O navegador bloqueou o popup do Google. Libere popups ou entre com e-mail e senha.');
    }
    throw new Error('Não foi possível autenticar com o Google. Tente novamente.');
  }
}

export async function registerWithEmail(
  displayNameInput: string,
  emailInput: string,
  password: string
): Promise<AuthActionResult> {
  const displayName = sanitizeText(displayNameInput, FIELD_LIMITS.displayNameMax);
  const email = emailInput.trim().toLowerCase();

  if (displayName.length < FIELD_LIMITS.displayNameMin) {
    throw new Error('Informe um nome ou apelido com pelo menos 2 caracteres.');
  }
  if (!validateEmail(email)) {
    throw new Error('Informe um endereço de e-mail válido.');
  }
  const pwCheck = validateStrongPassword(password);
  if (!pwCheck.isValid) {
    throw new Error('A senha precisa ter no mínimo 8 caracteres, letra maiúscula, número e símbolo.');
  }

  if (isFirebaseConfigured && auth) {
    try {
      const credential = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(credential.user, { displayName });
      await sendEmailVerification(credential.user).catch(() => {});
      activeMemorySession = null;
      notifyMemoryListeners();
      return {
        session: {
          ...mapFirebaseUser(credential.user),
          displayName,
        },
        usedMemoryFallback: false,
        notice: 'Conta criada! Enviamos um e-mail de verificação para liberar publicações na nuvem.',
      };
    } catch (error) {
      const code = (error as { code?: string })?.code || '';
      if (code === 'auth/email-already-in-use') {
        throw new Error('Este e-mail já está cadastrado. Faça login para continuar.');
      }
      if (code === 'auth/weak-password') {
        throw new Error('A senha escolhida não atende aos requisitos mínimos de segurança.');
      }
      if (code === 'auth/operation-not-allowed' || code === 'auth/configuration-not-found') {
        throw new Error(
          'Ative o provedor "E-mail/senha" no Firebase Console (Authentication → Sign-in method) para liberar cadastros com Hotmail, Outlook, Yahoo e qualquer e-mail — ou entre agora com o Google acima.'
        );
      }
      throw new Error('Erro ao criar conta. Verifique sua conexão e tente novamente.');
    }
  }

  if (memoryAccounts.has(email)) {
    throw new Error('Este e-mail já está cadastrado nesta sessão. Faça login para continuar.');
  }

  const { hashHex, saltHex } = await hashPasswordInMemory(password);
  const uid = generateSafeId('memuser');
  memoryAccounts.set(email, {
    uid,
    email,
    displayName,
    passwordHashHex: hashHex,
    saltHex,
  });

  activeMemorySession = {
    uid,
    email,
    displayName,
    emailVerified: true,
    isAdmin: isAdminAccount(email, true),
    authMode: 'memory-demo',
  };
  notifyMemoryListeners();

  return {
    session: activeMemorySession,
    usedMemoryFallback: true,
    notice: 'Sessão segura em memória ativada para demonstração imediata.',
  };
}

export async function loginWithEmail(emailInput: string, password: string): Promise<AuthActionResult> {
  const email = emailInput.trim().toLowerCase();
  if (!validateEmail(email)) {
    throw new Error('Informe um endereço de e-mail válido.');
  }
  if (!password || password.length < 8) {
    throw new Error('Credenciais inválidas. Verifique seu e-mail e senha.');
  }

  if (isFirebaseConfigured && auth) {
    try {
      const credential = await signInWithEmailAndPassword(auth, email, password);
      activeMemorySession = null;
      notifyMemoryListeners();
      await ensureFirestoreUserProfile(credential.user).catch(() => {});
      return {
        session: mapFirebaseUser(credential.user),
        usedMemoryFallback: false,
      };
    } catch (error) {
      const code = (error as { code?: string })?.code || '';
      if (
        code === 'auth/invalid-credential' ||
        code === 'auth/wrong-password' ||
        code === 'auth/user-not-found'
      ) {
        throw new Error('E-mail ou senha incorretos.');
      }
      if (code === 'auth/too-many-requests') {
        throw new Error('Muitas tentativas seguidas. Aguarde alguns instantes.');
      }
      if (code === 'auth/operation-not-allowed' || code === 'auth/configuration-not-found') {
        throw new Error(
          'Ative o provedor "E-mail/senha" no Firebase Console (Authentication → Sign-in method) para entrar com Hotmail, Outlook, Yahoo e qualquer e-mail — ou use "Entrar com Google" acima.'
        );
      }
      throw new Error('Não foi possível entrar agora. Tente novamente.');
    }
  }

  const record = memoryAccounts.get(email);
  if (!record) {
    throw new Error('Conta não encontrada. Crie seu cadastro ou use o acesso rápido de demonstração.');
  }

  const matches = await verifyPasswordInMemory(password, record.passwordHashHex, record.saltHex);
  if (!matches) {
    throw new Error('E-mail ou senha incorretos.');
  }

  activeMemorySession = {
    uid: record.uid,
    email: record.email,
    displayName: record.displayName,
    emailVerified: true,
    isAdmin: isAdminAccount(record.email, true),
    authMode: 'memory-demo',
  };
  notifyMemoryListeners();

  return {
    session: activeMemorySession,
    usedMemoryFallback: true,
  };
}

export async function enterInstantDemoSession(): Promise<AuthActionResult> {
  const demoSession: UserSession = {
    uid: 'demo_pilot_01',
    email: 'piloto.demo@onestatemotors.rp',
    displayName: 'Piloto Demo',
    emailVerified: true,
    isAdmin: false,
    authMode: 'memory-demo',
  };
  activeMemorySession = demoSession;
  notifyMemoryListeners();
  return {
    session: demoSession,
    usedMemoryFallback: true,
  };
}

export async function refreshFirebaseVerification(): Promise<UserSession | null> {
  if (!auth?.currentUser) return null;
  await auth.currentUser.reload();
  const refreshed = auth.currentUser;
  if (!refreshed) return null;
  if (refreshed.emailVerified) {
    // Atualiza o token JWT para que o Firestore reconheça email_verified == true imediatamente
    await refreshed.getIdToken(true);
    await ensureFirestoreUserProfile(refreshed).catch(() => {});
  }
  return mapFirebaseUser(refreshed);
}

export async function resendVerificationEmail(): Promise<void> {
  if (!auth?.currentUser) {
    throw new Error('Nenhuma conta Firebase conectada.');
  }
  await sendEmailVerification(auth.currentUser);
}

export async function logoutSession(): Promise<void> {
  activeMemorySession = null;
  notifyMemoryListeners();
  if (auth && auth.currentUser) {
    await firebaseSignOut(auth);
  }
}
