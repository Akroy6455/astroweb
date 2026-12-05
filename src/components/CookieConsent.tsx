'use client';

import { useState, useEffect } from 'react';
import { Cookie, Shield, FileText, X, Check, Eye } from 'lucide-react';
import styles from './CookieConsent.module.css';

export default function CookieConsent() {
  const [showBanner, setShowBanner] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [activeTab, setActiveTab] = useState<'privacy' | 'terms'>('privacy');

  useEffect(() => {
    // Check if consent has already been given
    const consent = localStorage.getItem('astro_cookie_consent_accepted');
    if (!consent) {
      // Delay showing the banner slightly for a smoother entry animation
      const timer = setTimeout(() => {
        setShowBanner(true);
      }, 1500);
      return () => clearTimeout(timer);
    }
  }, []);

  const handleAcceptAll = () => {
    localStorage.setItem('astro_cookie_consent_accepted', 'true');
    setShowBanner(false);
    setShowModal(false);
  };

  if (!showBanner && !showModal) return null;

  return (
    <>
      {/* Non-intrusive bottom notification bar */}
      {showBanner && (
        <div className={`${styles.bar} cookie-bar`}>
          <div className={styles.barInner}>
            <div className={styles.barText}>
              <div className={styles.barIcon}>
                <Cookie className={styles.icon20} />
              </div>
              <div>
                <h4 className={styles.barTitle}>
                  Cookie Consent & Legal Terms
                </h4>
                <p className={styles.barCopy}>
                  We use essential cookies to manage your sessions, save calculation preferences (like ayanamsha), and sync profiles. Google AdSense may also use cookies to show and measure ads. 
                  By continuing, you agree to our{' '}
                  <button 
                    onClick={() => { setShowModal(true); setActiveTab('privacy'); }}
                    className={styles.linkBtn}
                  >
                    Privacy Policy
                  </button>{' '}
                  and{' '}
                  <button 
                    onClick={() => { setShowModal(true); setActiveTab('terms'); }}
                    className={styles.linkBtn}
                  >
                    Terms of Service
                  </button>.
                </p>
              </div>
            </div>
            
            <div className={styles.barActions}>
              <button
                onClick={() => { setShowModal(true); }}
                className={styles.btnGhost}
              >
                <Eye className={styles.icon16} />
                Read Details
              </button>
              <button
                onClick={handleAcceptAll}
                className={styles.btnGold}
              >
                <Check className={styles.icon16} />
                Accept All
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Elegant Glass Modal for Legal Documents */}
      {showModal && (
        <div className={styles.overlay} role="dialog" aria-modal="true" aria-label="Legal documentation">
          <div className={styles.modal}>
            {/* Header */}
            <div className={styles.modalHeader}>
              <div className={styles.row}>
                <Shield className={styles.icon20Gold} />
                <h3 className={styles.modalTitle}>Legal Documentation</h3>
              </div>
              <button
                onClick={() => setShowModal(false)}
                aria-label="Close"
                className={styles.closeBtn}
              >
                <X className={styles.icon20} />
              </button>
            </div>

            {/* Document Tabs */}
            <div className={styles.docTabs}>
              <button
                onClick={() => setActiveTab('privacy')}
                className={`${styles.docTab} ${activeTab === 'privacy' ? styles.docTabActive : ''}`}
              >
                <Shield className={styles.icon16} />
                Privacy Policy
              </button>
              <button
                onClick={() => setActiveTab('terms')}
                className={`${styles.docTab} ${activeTab === 'terms' ? styles.docTabActive : ''}`}
              >
                <FileText className={styles.icon16} />
                Terms of Service
              </button>
            </div>

            {/* Scrollable Content */}
            <div className={styles.docBody}>
              {activeTab === 'privacy' ? (
                <div className={styles.doc}>
                  <h4 className={styles.docTitle}>Privacy Policy</h4>
                  <p className={styles.docDate}>Last Updated: May 30, 2026</p>
                  
                  <p>
                    Your privacy is of paramount importance to us. This Privacy Policy details how we handle, process, and protect your personal information on our Vedic Astrology platform.
                  </p>

                  <h5 className={styles.docH}>1. Information We Collect</h5>
                  <p>
                    To generate highly precise astronomical calculations and birth charts (Kundli), we collect the following inputs:
                  </p>
                  <ul className={styles.docList}>
                    <li>Full Name (for profile labeling)</li>
                    <li>Date and Time of Birth</li>
                    <li>Geographical Coordinates of Birth (Latitude & Longitude)</li>
                    <li>Birth City and Time Zone</li>
                  </ul>

                  <h5 className={styles.docH}>2. How Data is Processed & Stored</h5>
                  <ul className={styles.docList}>
                    <li>
                      <strong className={styles.strong}>Local Processing:</strong> Core planetary positions and Dasha charts are processed server-side or locally on your browser using high-precision Swiss Ephemeris calculations. Your raw data is only stored in memory during active sessions.
                    </li>
                    <li>
                      <strong className={styles.strong}>Firebase Cloud Sync (Optional):</strong> If you choose to sign in using Google, we store your saved profiles securely in a Google Cloud Firestore database. This enables you to sync your saved charts across devices.
                    </li>
                  </ul>

                  <h5 className={styles.docH}>3. Cookie & Local Storage Usage</h5>
                  <p>
                    We use cookies and browser local storage for essential operations:
                  </p>
                  <ul className={styles.docList}>
                    <li>Authentication cookies to manage your secure Google login session.</li>
                    <li>Local storage to persist client preferences, such as custom Ayanamsha settings (Raman/Lahiri) and Net Dasha Score weight overrides.</li>
                    <li>Consent status to prevent showing this notification banner once accepted.</li>
                  </ul>
                  <p className={styles.muted}>
                    <strong className={styles.strong}>Advertising:</strong> We show ads through Google AdSense. Google and its partners may use cookies to serve ads based on your visits to this and other websites, and to measure ad performance. You can turn off personalised ads at <a href="https://adssettings.google.com" target="_blank" rel="noopener noreferrer" className={styles.link}>adssettings.google.com</a>.
                  </p>
                  <p className={styles.muted}>
                    <strong className={styles.strong}>Analytics:</strong> We use Vercel Web Analytics and Speed Insights to count page views and measure loading speed. They do not use cookies and do not identify you.
                  </p>

                  <h5 className={styles.docH}>4. Your Control and Rights</h5>
                  <p>
                    You retain absolute control over your data. You can delete individual saved profiles at any time directly through the UI. If you are signed in, deleting a profile removes it permanently from both your local view and the cloud database. You can also sign out or request account deletions via support.
                  </p>
                </div>
              ) : (
                <div className={styles.doc}>
                  <h4 className={styles.docTitle}>Terms of Service</h4>
                  <p className={styles.docDate}>Last Updated: May 30, 2026</p>

                  <p>
                    Welcome to the Vedic Astrology Precision Kundli Generator. By accessing and using our application, you agree to comply with and be bound by the following terms and conditions.
                  </p>

                  <h5 className={styles.docH}>1. Calculations & Astrological Outputs</h5>
                  <p>
                    Our software implements the Swiss Ephemeris and classical Parasari principles to calculate divisional charts (Vargas), Shadbala, Ashtakavarga, and Net Dasha Scores. While we strive for extreme mathematical precision based on astronomical algorithms:
                  </p>
                  <ul className={styles.docList}>
                    <li>Astrological calculations and interpretations are for educational, self-reflective, and research purposes.</li>
                    <li>Astrological outcomes do not guarantee any concrete future outcomes or events.</li>
                    <li>No content displayed should be taken as professional medical, financial, or legal advice.</li>
                  </ul>

                  <h5 className={styles.docH}>2. Acceptable Use</h5>
                  <p>
                    You agree to use this application for personal, non-commercial purposes. You may use the public AI tools and API (taranirnay.com/mcp and /api/v1) within their rate limits, but you may not scrape other endpoints or attempt to cause degradation of service to our servers. Any malicious attempt to exploit our database or backend systems will result in immediate termination of account access.
                  </p>

                  <h5 className={styles.docH}>3. User Accounts</h5>
                  <p>
                    When registering via Google Login, you are responsible for maintaining the security of your account and credentials. We cannot be held liable for unauthorized access resulting from compromised Google credentials.
                  </p>

                  <h5 className={styles.docH}>4. Limitation of Liability</h5>
                  <p>
                    The service is provided on an &quot;AS IS&quot; and &quot;AS AVAILABLE&quot; basis. We make no warranty that calculations are absolute or free of anomalies due to physical limits of astronomical models. Under no circumstances shall our platform or creators be liable for any direct or indirect decision-making outcomes resulting from chart generated points or dasha calculations.
                  </p>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className={styles.modalFooter}>
              <span className={styles.footNote}>
                By clicking &quot;Accept Policies&quot;, you consent to cookies, privacy terms, and terms of service.
              </span>
              <div className={styles.footActions}>
                <button
                  onClick={() => setShowModal(false)}
                  className={styles.btnGhost}
                >
                  Close Reader
                </button>
                <button
                  onClick={handleAcceptAll}
                  className={styles.btnGold}
                >
                  <Check className={styles.icon16} />
                  Accept Policies
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </>
  );
}
