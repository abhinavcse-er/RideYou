import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { env } from './env.js';

let firebaseAdminAuth = null;

if (env.firebaseServiceAccountJson) {
  let serviceAccount;
  try {
    serviceAccount = JSON.parse(env.firebaseServiceAccountJson);
  } catch {
    throw new Error('FIREBASE_SERVICE_ACCOUNT_JSON must contain valid service-account JSON.');
  }

  const appName = 'rideyou-firebase-auth';
  const app = getApps().find(item => item.name === appName) || initializeApp({
    credential: cert(serviceAccount),
    projectId: env.firebaseProjectId || serviceAccount.project_id,
  }, appName);

  firebaseAdminAuth = getAuth(app);
}

export { firebaseAdminAuth };
