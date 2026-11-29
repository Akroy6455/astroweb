'use client';

import { useEffect } from 'react';
import { db } from '@/lib/firebaseClient';
import { doc, setDoc, increment } from 'firebase/firestore';
import { DateTime } from 'luxon';

export default function VisitorTracker() {
  useEffect(() => {
    const trackVisitor = async () => {
      // Check if already tracked this session
      if (sessionStorage.getItem('tara_tracked_visitor')) {
        return;
      }

      const today = DateTime.now().toFormat('yyyy-MM-dd');
      const statRef = doc(db, 'stats', `visitors_${today}`);

      try {
        // Single write: visitors can't read stats (admin only), so no getDoc first.
        // increment(1) also creates the doc with count 1 on the first visit of the day.
        await setDoc(statRef, { count: increment(1), date: today }, { merge: true });
        sessionStorage.setItem('tara_tracked_visitor', 'true');
      } catch (err) {
        console.error('Failed to track visitor', err);
      }
    };

    trackVisitor();
  }, []);

  return null;
}
