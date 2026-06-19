/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

// Gaudy's mss-erp production Firebase configuration (isolated client-side config)
const firebaseConfig = {
  apiKey: "AIzaSyDH517EzBb4MColYbIzfPW215kl3H6hUjI",
  authDomain: "mss-erp.firebaseapp.com",
  projectId: "mss-erp",
  storageBucket: "mss-erp.firebasestorage.app",
  messagingSenderId: "546891085564",
  appId: "1:546891085564:web:82a24fb40941e6a54a0979",
  measurementId: "G-BL4CTNPCRH"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);
