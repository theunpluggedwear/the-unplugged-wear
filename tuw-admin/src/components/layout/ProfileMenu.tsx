'use client';

import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { LogOut, Settings } from 'lucide-react';
import { logoutAction } from '@/server/auth-actions';
import { usePopoverAnimation } from '@/hooks/usePopoverAnimation';
import { cn } from '@/lib/cn';

interface ProfileMenuProps {
  displayName: string;
  role: string;
}

export default function ProfileMenu({ displayName, role }: ProfileMenuProps) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const anim = usePopoverAnimation(open, () => setOpen(false));
  const rootRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (rootRef.current?.contains(event.target as Node)) return;
      setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const logout = () => {
    setOpen(false);
    void logoutAction({}).finally(() => {
      router.push('/login');
    });
  };

  return (
    <div className="profileMenuRoot" ref={rootRef}>
      <button
        type="button"
        className="profileMenuTrigger"
        aria-haspopup="menu"
        aria-expanded={anim.visible}
        aria-label={`${displayName} profile menu`}
        title={`Logged in as ${displayName} (${role})`}
        onClick={() => setOpen((value) => !value)}
      >
        <span className="avatarCodeWrapper">
          <svg
            width="40"
            height="40"
            viewBox="0 0 162 163"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="koboyoProfileSvg"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="koboyoAvatarGrad" x1="0" y1="0" x2="162" y2="163" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="var(--tuw-action-primary)" />
                <stop offset="100%" stopColor="var(--tuw-action-primary)" />
              </linearGradient>
            </defs>
            <circle cx="81" cy="81.5" r="80" fill="var(--tuw-bg-canvas)" />
            <text x="81" y="96" textAnchor="middle" fontSize="52" fontWeight="600" fill="var(--tuw-action-primary)">
              {displayName.slice(0, 1).toUpperCase()}
            </text>
          </svg>
        </span>
      </button>

      {anim.visible && (
        <div
          className={cn('profilePopover', anim.phase === 'closing' ? 'popoverClosing' : 'popoverOpening')}
          role="menu"
          aria-label="Profile menu"
        >
          <Link
            href="/settings"
            role="menuitem"
            className="profileMenuItem"
            onClick={() => setOpen(false)}
          >
            <Settings size={16} aria-hidden="true" />
            <span>Settings</span>
          </Link>
          <button
            type="button"
            role="menuitem"
            className={cn('profileMenuItem', 'profileLogout')}
            onClick={logout}
          >
            <LogOut size={16} aria-hidden="true" />
            <span>Log out</span>
          </button>
        </div>
      )}
    </div>
  );
}
