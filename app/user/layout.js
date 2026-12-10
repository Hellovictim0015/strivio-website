"use client";

import { useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useSession } from "@/lib/useSession";
import { LocationProvider, useUserLocation } from "@/components/LocationProvider";

const navItems = [
  { label: 'Home', path: '/user', icon: '🏠' },
  { label: 'Explore', path: '/user/explore', icon: '🧭' },
  { label: 'Bookings', path: '/user/bookings', icon: '📅' },
  { label: 'Lobby', path: '/user/lobby', icon: '🤝' },
  { label: 'Events', path: '/user/events', icon: '🎉' },
  { label: 'Membership', path: '/user/membership', icon: '🎫' },
];

const AUTH_ROUTES = ['/user/login', '/user/verify-otp'];

function LocationChip() {
  const { location, status, refresh } = useUserLocation();
  let label = 'Locating…';
  if (status === 'granted' && location) label = 'Live location';
  else if (status === 'denied') label = 'Enable location';
  else if (status === 'unsupported' || status === 'error') label = 'Location off';

  const title =
    status === 'denied'
      ? 'Location is blocked — allow it in your browser/phone settings, then tap to retry'
      : location
      ? `Tracking your device location (${location.lat.toFixed(4)}, ${location.lng.toFixed(4)}). Tap to refresh.`
      : 'Tap to detect your location';

  return (
    <button onClick={refresh} title={title} className="flex items-center gap-1.5 bg-[#F5F7F3] rounded-xl px-2.5 sm:px-3 py-2">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={status === 'granted' ? '#83C52B' : '#f59e0b'} strokeWidth="2.5"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>
      <span className="text-[#0B1F33] text-xs font-semibold">{label}</span>
    </button>
  );
}

function UserShell({ children }) {
  const router = useRouter();
  const pathname = usePathname();
  const { identity, loading, logout } = useSession('user');

  // New users must finish their profile once (name + phone) before using the app.
  useEffect(() => {
    if (!loading && identity && identity.profileComplete === false && !pathname.startsWith('/user/onboarding')) {
      router.replace(`/user/onboarding?next=${encodeURIComponent(pathname)}`);
    }
  }, [loading, identity, pathname, router]);

  const isActive = (path) => {
    if (path === '/user') return pathname === '/user';
    return pathname.startsWith(path);
  };

  const displayName = identity?.name || identity?.email?.split('@')[0] || 'Account';
  const initial = displayName.charAt(0).toUpperCase();

  return (
    <div className="min-h-screen bg-[#F5F7F3] flex flex-col">
      {/* Top Nav */}
      <header className="bg-white border-b border-gray-100 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-3 sm:px-8 h-16 flex items-center justify-between gap-2">
          <button onClick={() => router.push('/user')} className="flex items-center gap-2 flex-shrink-0">
            <div className="w-8 h-8 bg-[#83C52B] rounded-lg flex items-center justify-center">
              <span className="text-[#0B1F33] font-black text-sm">S</span>
            </div>
            <span className="text-[#0B1F33] font-black text-lg sm:text-xl tracking-wide">STRIVEO</span>
          </button>

          <nav className="hidden md:flex items-center gap-1">
            {navItems.map((item) => {
              const active = isActive(item.path);
              return (
                <button
                  key={item.path}
                  onClick={() => router.push(item.path)}
                  className={`px-3 lg:px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${
                    active ? 'bg-[#EAF5D9] text-[#83C52B]' : 'text-[#0B1F33]/60 hover:text-[#0B1F33] hover:bg-[#F5F7F3]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            <LocationChip />
            <button
              onClick={() => router.push('/user/profile')}
              className={`flex items-center gap-2 px-2 sm:px-3 py-1.5 rounded-xl border transition-colors ${isActive('/user/profile') ? 'border-[#83C52B] bg-[#EAF5D9]' : 'border-gray-200 hover:border-[#83C52B]/40'}`}
            >
              <div className="w-6 h-6 bg-[#83C52B] rounded-full flex items-center justify-center text-white text-xs font-bold">{initial}</div>
              <span className="hidden sm:inline text-[#0B1F33] text-sm font-semibold">{displayName}</span>
            </button>
            <button onClick={logout} className="hidden md:block text-[#0B1F33]/40 text-xs hover:text-red-500 transition-colors px-2">Logout</button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {children}
      </main>

      <footer className="bg-[#071525] py-8 mt-12 mb-16 md:mb-0">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 bg-[#83C52B] rounded-lg flex items-center justify-center">
              <span className="text-[#0B1F33] font-black text-xs">S</span>
            </div>
            <span className="text-white font-black tracking-wide">STRIVEO</span>
          </div>
          <p className="text-white/30 text-xs text-center">© 2026 STRIVEO · Discover. Book. Move.</p>
          <div className="flex gap-4">
            {['Privacy', 'Terms', 'Support'].map((l) => (
              <button key={l} className="text-white/30 text-xs hover:text-white/60">{l}</button>
            ))}
          </div>
        </div>
      </footer>

      {/* Mobile bottom navigation */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-50 bg-white border-t border-gray-100 grid grid-cols-6 pb-[env(safe-area-inset-bottom)]">
        {navItems.map((item) => {
          const active = isActive(item.path);
          return (
            <button key={item.path} onClick={() => router.push(item.path)} className="flex flex-col items-center justify-center py-2 gap-0.5">
              <span className={`text-lg leading-none ${active ? '' : 'opacity-60'}`}>{item.icon}</span>
              <span className={`text-[10px] font-semibold ${active ? 'text-[#83C52B]' : 'text-[#0B1F33]/50'}`}>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

export default function UserLayout({ children }) {
  const pathname = usePathname();

  if (AUTH_ROUTES.some((p) => pathname.startsWith(p))) {
    return <>{children}</>;
  }

  return (
    <LocationProvider>
      <UserShell>{children}</UserShell>
    </LocationProvider>
  );
}
