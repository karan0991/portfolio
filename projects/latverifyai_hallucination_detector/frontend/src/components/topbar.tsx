import { signOut } from 'firebase/auth';
import { auth } from '@/firebase/config';
import { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/router';
import { useSubscription } from '@/hooks/useSubscription';
import { useTheme } from 'next-themes';
import { Sun, Moon } from 'lucide-react';
import { useCurrency } from '@/contexts/CurrencyContext';
import { CURRENCY_LIST, CurrencyCode } from '@/lib/currency';

const TIER_BADGE_COLORS: Record<string, { bg: string; color: string }> = {
  free: { bg: 'rgba(148, 163, 184, 0.1)', color: 'rgba(148, 163, 184, 0.9)' },
  pro: { bg: 'rgba(0, 229, 255, 0.1)', color: '#00E5FF' },
  enterprise: { bg: 'rgba(245, 158, 11, 0.1)', color: '#F59E0B' },
};

export default function TopBar() {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [displayName, setDisplayName] = useState('User');
  const [userInitial, setUserInitial] = useState('U');
  const { tier } = useSubscription();
  const { currency, setCurrency } = useCurrency();
  const badgeStyle = TIER_BADGE_COLORS[tier] || TIER_BADGE_COLORS.free;
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  const handleToggleDropdown = () => {
    setIsOpen((prev) => !prev);
  };

  const handleManageProfile = () => {
    setIsOpen(false);
    router.push('/profile');
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
      localStorage.removeItem('currentUser');
      setIsOpen(false);
      router.push('/signin');
    } catch (error) {
      console.error('Error signing out:', error);
    }
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged((user) => {
      if (user) {
        const name = user.displayName || user.email?.split('@')[0] || 'User';
        setDisplayName(name);
        setUserInitial(name.charAt(0).toUpperCase());
      }
    });

    return () => unsubscribe();
  }, []);

  return (
    <header
      style={{
        height: '72px',
        backgroundColor: 'var(--panel-bg)',
        borderBottom: '1px solid var(--panel-border)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0 20px',
        transition: 'background-color 0.2s ease, border-color 0.2s ease'
      }}
    >
      {/* Left side */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          height: '100%',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-start',
            height: '100%',
            flexShrink: 0,
            paddingLeft: '20px',
            minWidth: '200px', // Ensure it doesn't collapse
          }}
        >
          <img
            src="/logo.png"
            alt="Logo"
            style={{
              display: 'block',
              height: '72px', // Match the topbar height
              width: 'auto', // Let the width size naturally
              objectFit: 'contain',
              transform: 'scale(2.8) translateY(-5px)', // Enlarge it and nudge it up to center it
              transformOrigin: 'left center'
            }}
          />
        </div>
      </div>

      {/* Right side */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
        {/* Currency Selector */}
        {mounted && (
          <div style={{ position: 'relative' }}>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
              style={{
                appearance: 'none',
                background: 'var(--bg-surface, var(--background))',
                border: '1px solid var(--border-subtle, var(--panel-border))',
                borderRadius: '8px',
                padding: '8px 32px 8px 12px',
                cursor: 'pointer',
                color: 'var(--text-primary, var(--foreground))',
                fontSize: '14px',
                fontWeight: 500,
                outline: 'none',
              }}
            >
              {CURRENCY_LIST.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.symbol} {c.code} — {c.name}
                </option>
              ))}
            </select>
            <div style={{
              position: 'absolute',
              right: '12px',
              top: '50%',
              transform: 'translateY(-50%)',
              pointerEvents: 'none',
              fontSize: '12px',
              color: 'var(--text-secondary, var(--text-muted))'
            }}>
              ▼
            </div>
          </div>
        )}

        {mounted && (
          <button
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            title="Toggle Theme"
            style={{
              background: 'var(--background)',
              border: '1px solid var(--panel-border)',
              borderRadius: '8px',
              padding: '8px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--foreground)',
              transition: 'background-color 0.2s ease'
            }}
          >
            {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
          </button>
        )}

        <div
          ref={dropdownRef}
          style={{
            position: 'relative',
          }}
        >
          <button
            onClick={handleToggleDropdown}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              backgroundColor: 'transparent',
              border: 'none',
              cursor: 'pointer',
              padding: '8px 12px',
              borderRadius: '10px',
            }}
          >
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '50%',
                backgroundColor: '#6d4aff',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 600,
              }}
            >
              {userInitial}
            </div>

            <span
              style={{
                fontSize: '15px',
                fontWeight: 500,
                color: 'var(--foreground)',
              }}
            >
              {displayName}
            </span>

            <span
              style={{
                backgroundColor: badgeStyle.bg,
                color: badgeStyle.color,
                padding: '2px 8px',
                borderRadius: '12px',
                fontSize: '12px',
                fontWeight: 600,
                textTransform: 'uppercase',
                marginLeft: '4px',
              }}
            >
              {tier}
            </span>

            <span
              style={{
                fontSize: '12px',
                color: 'var(--text-muted)',
                transform: isOpen ? 'rotate(180deg)' : 'rotate(0)',
                transition: 'transform 0.2s',
              }}
            >
              ▼
            </span>
          </button>

          {isOpen && (
            <div
              style={{
                position: 'absolute',
                top: '52px',
                right: 0,
                width: '180px',
                backgroundColor: 'var(--panel-bg)',
                border: '1px solid var(--panel-border)',
                borderRadius: '12px',
                boxShadow: '0 10px 30px rgba(0,0,0,0.12)',
                overflow: 'hidden',
                zIndex: 1000,
              }}
            >
              <button
                onClick={handleManageProfile}
                style={{
                  width: '100%',
                  padding: '12px 16px',
                  backgroundColor: 'transparent',
                  border: 'none',
                  textAlign: 'left',
                  cursor: 'pointer',
                  fontSize: '14px',
                  color: 'var(--foreground)',
                }}
              >
                Manage Profile
              </button>

              <button
                onClick={handleSignOut}
                style={{
                  width: '100%',
                  padding: '12px 16px',
                  backgroundColor: 'transparent',
                  border: 'none',
                  textAlign: 'left',
                  cursor: 'pointer',
                  fontSize: '14px',
                  color: '#dc2626',
                  borderTop: '1px solid var(--panel-border)',
                }}
              >
                Sign Out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
