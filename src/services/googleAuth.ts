import { SocialLogin } from '@capgo/capacitor-social-login';

const webClientId = import.meta.env.VITE_GOOGLE_WEB_CLIENT_ID;
let initialization: Promise<void> | null = null;

export function initializeGoogleAuth(): Promise<void> {
  if (!webClientId) {
    throw new Error('La connexion Google n’est pas encore configurée.');
  }

  if (!initialization) {
    initialization = SocialLogin.initialize({
      google: { webClientId, mode: 'online' }
    }).catch((error) => {
      initialization = null;
      throw error;
    });
  }
  return initialization;
}

export async function getGoogleIdToken(): Promise<string> {
  await initializeGoogleAuth();

  const { result } = await SocialLogin.login({
    provider: 'google',
    options: { scopes: ['email', 'profile'] }
  });
  if (result.responseType !== 'online' || !result.idToken) {
    throw new Error('Google n’a pas fourni de jeton de connexion valide.');
  }

  return result.idToken;
}
