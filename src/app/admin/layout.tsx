'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { onAuthStateChanged } from 'firebase/auth';
import { BarChart3, ExternalLink, FileText, LayoutDashboard, ShieldAlert } from 'lucide-react';
import { auth } from '@/lib/firebaseClient';
import { isAdminUser } from '@/lib/admin';
import styles from './admin.module.css';

const NAV = [
  { href: '/admin', label: 'Overview', icon: LayoutDashboard },
  { href: '/admin/usage', label: 'Usage', icon: BarChart3 },
  { href: '/admin/blog', label: 'Blog', icon: FileText },
];

// Everything under /admin is for accounts with the admin claim only. Others are
// sent to the homepage. (Firestore rules enforce the same on the server side.)
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const [isAuthorized, setIsAuthorized] = useState<boolean | null>(null);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!auth) {
      router.push('/');
      return;
    }
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (await isAdminUser(user)) {
        setIsAuthorized(true);
      } else {
        setIsAuthorized(false);
        router.push('/');
      }
    });
    return () => unsubscribe();
  }, [router]);

  if (isAuthorized === null) {
    return <div className={styles.centered}>Checking admin access…</div>;
  }
  if (!isAuthorized) return null;

  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <h1 className={styles.brand}>
          <ShieldAlert size={26} aria-hidden="true" /> Tara Nirnay Admin
        </h1>
        <nav className={styles.nav} aria-label="Admin sections">
          {NAV.map(({ href, label, icon: Icon }) => {
            const active = href === '/admin' ? pathname === '/admin' : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                className={`${styles.navLink} ${active ? styles.navLinkActive : ''}`}
                aria-current={active ? 'page' : undefined}
              >
                <Icon size={16} aria-hidden="true" /> {label}
              </Link>
            );
          })}
          <Link href="/" className={styles.navLink}>
            <ExternalLink size={16} aria-hidden="true" /> Site
          </Link>
        </nav>
      </header>
      {children}
    </div>
  );
}
