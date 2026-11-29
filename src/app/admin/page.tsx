'use client';

import { useEffect, useState } from 'react';
import { collection, doc, getDoc, getDocs, orderBy, query, updateDoc, type Timestamp } from 'firebase/firestore';
import { Activity, Clock, Eye, Sparkles, Users } from 'lucide-react';
import { DateTime } from 'luxon';
import { db } from '@/lib/firebaseClient';
import styles from './admin.module.css';

interface UserData {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
  createdAt: string;
  lastLogin?: Timestamp;
  isPremium?: boolean;
}

// The admin layout has already checked the admin claim before this renders.
export default function AdminDashboard() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [chartsGenerated, setChartsGenerated] = useState(0);
  const [todayVisitors, setTodayVisitors] = useState(0);
  const [usersList, setUsersList] = useState<UserData[]>([]);

  useEffect(() => {
    const load = async () => {
      try {
        const statsDoc = await getDoc(doc(db, 'stats', 'global'));
        setChartsGenerated(statsDoc.exists() ? statsDoc.data().chartsGenerated || 0 : 0);

        const today = DateTime.now().toFormat('yyyy-MM-dd');
        const visitorsDoc = await getDoc(doc(db, 'stats', `visitors_${today}`));
        setTodayVisitors(visitorsDoc.exists() ? visitorsDoc.data().count || 0 : 0);

        const snap = await getDocs(query(collection(db, 'users'), orderBy('lastLogin', 'desc')));
        setUsersList(snap.docs.map((d) => d.data() as UserData));
      } catch (err) {
        console.error('Error fetching admin data:', err);
        setError('Could not load the dashboard data. Try reloading the page.');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const handleTogglePremium = async (uid: string, currentVal: boolean) => {
    try {
      await updateDoc(doc(db, 'users', uid), { isPremium: !currentVal });
      setUsersList((prev) => prev.map((u) => (u.uid === uid ? { ...u, isPremium: !currentVal } : u)));
    } catch (err) {
      console.error('Failed to toggle premium:', err);
      alert('Could not change premium status.');
    }
  };

  if (loading) return <div className={styles.centered}>Loading dashboard…</div>;

  const oneWeekAgo = DateTime.now().minus({ days: 7 });
  const newUsersCount = usersList.filter((u) => u.createdAt && DateTime.fromJSDate(new Date(u.createdAt)) >= oneWeekAgo).length;
  const premiumCount = usersList.filter((u) => u.isPremium).length;

  const stats = [
    { label: 'Total users', value: usersList.length, icon: Users },
    { label: 'New users (7 days)', value: newUsersCount, icon: Clock },
    { label: 'Charts generated', value: chartsGenerated, icon: Activity },
    { label: "Today's visitors", value: todayVisitors, icon: Eye },
    { label: 'Premium users', value: premiumCount, icon: Sparkles },
  ];

  return (
    <>
      {error && <p className={`${styles.message} ${styles.messageError}`} role="alert">{error}</p>}

      <div className={styles.stats}>
        {stats.map(({ label, value, icon: Icon }) => (
          <div key={label} className={styles.stat}>
            <div className={styles.statLabel}>{label}</div>
            <div className={styles.statValue}>{value}</div>
            <Icon size={36} className={styles.statIcon} aria-hidden="true" />
          </div>
        ))}
      </div>

      <section className={styles.card} aria-labelledby="users-heading">
        <div className={styles.cardHeader}>
          <h2 id="users-heading" className={styles.cardTitle}>Registered users</h2>
        </div>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>User</th>
                <th>Email</th>
                <th>Joined</th>
                <th>Last login</th>
                <th style={{ textAlign: 'center' }}>Premium</th>
              </tr>
            </thead>
            <tbody>
              {usersList.map((u) => {
                const joined = u.createdAt ? DateTime.fromJSDate(new Date(u.createdAt)).toFormat('dd MMM yyyy') : 'Unknown';
                const lastLogin = u.lastLogin && typeof u.lastLogin.toDate === 'function'
                  ? DateTime.fromJSDate(u.lastLogin.toDate()).toRelative()
                  : 'Unknown';
                const name = u.displayName || 'Unknown user';
                return (
                  <tr key={u.uid}>
                    <td>
                      <span className={styles.userCell}>
                        {u.photoURL ? (
                          // eslint-disable-next-line @next/next/no-img-element -- small Google avatar
                          <img src={u.photoURL} alt="" className={styles.avatar} referrerPolicy="no-referrer" />
                        ) : (
                          <span className={styles.avatarFallback} aria-hidden="true">
                            {(u.displayName || u.email || '?').charAt(0)}
                          </span>
                        )}
                        {name}
                      </span>
                    </td>
                    <td>{u.email}</td>
                    <td>{joined}</td>
                    <td className={styles.muted}>{lastLogin}</td>
                    <td style={{ textAlign: 'center' }}>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={!!u.isPremium}
                        aria-label={`Premium for ${name}`}
                        className={styles.switch}
                        onClick={() => handleTogglePremium(u.uid, !!u.isPremium)}
                      >
                        <span className={styles.switchKnob} />
                      </button>
                    </td>
                  </tr>
                );
              })}
              {usersList.length === 0 && (
                <tr>
                  <td colSpan={5} className={styles.empty}>No users found.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
