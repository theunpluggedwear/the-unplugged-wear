'use client';

import { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import { Search, Menu, X } from 'lucide-react';
import { SearchModal } from '@/components/search';
import { activeNavItem } from '@/lib/admin-nav';

interface HeaderProps {
  mobileMenuOpen: boolean;
  onToggleMobileMenu: () => void;
  permissions: string[];
  sandbox: boolean;
}

export default function Header({ mobileMenuOpen, onToggleMobileMenu, permissions, sandbox }: HeaderProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const current = activeNavItem(pathname, permissions);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen((prev) => !prev);
      }
      if (e.key === 'Escape') setIsSearchOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleNavigate = (href: string) => {
    setIsSearchOpen(false);
    router.push(href);
  };


  return (
    <>
      <header className="topBar">
        <div className="topBarLeft">
          <button type="button" className="mobileMenuBtn" onClick={onToggleMobileMenu} aria-label="Toggle menu">
            {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
          <Link href="/dashboard" className="topBrand md:hidden" aria-label="TUW Admin home">
            <Image src="/logos/tuw-stag-dark.png" alt="The Unplugged Wear" width={26} height={26} className="topBrandMark" priority />
          </Link>
          {current ? (
            <div className="topBarTitle min-w-0">
              {current.group ? <div className="text-[12px] font-medium text-secondary max-md:hidden">{current.group}</div> : null}
              <div className="truncate text-[16px] font-semibold text-primary">{current.label}</div>
            </div>
          ) : null}
        </div>

        <div className="topBarRight">
          {sandbox ? (
            <span
              role="status"
              title="Payments, refunds and emails run in sandbox mode: no real money moves and no emails are delivered."
              className="inline-flex items-center gap-1.5 rounded-full border border-warning-text/25 bg-warning-bg px-2.5 py-1 text-[12px] font-semibold text-warning-text"
            >
              <span aria-hidden="true" className="size-1.5 rounded-full bg-warning-text" />
              Sandbox<span className="max-md:hidden font-normal"> · no real payments</span>
            </span>
          ) : null}
          <div className="actionIcons">
            <button
              type="button"
              className="searchTriggerBtn"
              aria-label="Search"
              title="Search orders, products, customers (Ctrl+K)"
              onClick={() => setIsSearchOpen(true)}
            >
              <Search size={18} />
            </button>

          </div>

        </div>
      </header>

      {isSearchOpen && (
        <div className="commandPaletteOverlay" onClick={() => setIsSearchOpen(false)}>
          <SearchModal onNavigate={handleNavigate} onClose={() => setIsSearchOpen(false)} />
        </div>
      )}
    </>
  );
}
