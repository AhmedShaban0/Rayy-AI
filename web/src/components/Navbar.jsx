import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Globe, Moon, Sun, Menu, X, UserCheck, Microscope, Github } from 'lucide-react';

export default function Navbar({ lang, setLang, theme, setTheme, mode, setMode }) {
  const { pathname } = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isAr = lang === 'ar';
  const isDark = theme === 'dark';

  // Farmer Mode gets a simplified, farmer-focused nav; Engineer Mode sees the full technical suite
  const links =
    mode === 'farmer'
      ? [
          { to: '/', label: isAr ? 'الرئيسية' : 'Home' },
          { to: '/map', label: isAr ? 'خريطة أرضي' : 'My Field Map' },
          { to: '/calculator', label: isAr ? 'حاسبة الري' : 'Pump Calculator' },
          { to: '/alerts', label: isAr ? 'تنبيهات واتساب' : 'WhatsApp Alerts' },
        ]
      : [
          { to: '/', label: isAr ? 'الرئيسية' : 'Home' },
          { to: '/map', label: isAr ? 'خريطة الحقول' : 'Stress Map' },
          { to: '/queue', label: isAr ? 'أولويات الري' : 'Priority Queue' },
          { to: '/calculator', label: isAr ? 'حاسبة التوفير' : 'Calculator' },
          { to: '/alerts', label: isAr ? 'التنبيهات والمعايرة' : 'Alerts & FEDA' },
        ];

  return (
    <div className="sticky top-3 z-40 px-3 sm:px-6 pointer-events-none">
      <header
        className="pointer-events-auto max-w-6xl mx-auto rounded-full border backdrop-blur-2xl backdrop-saturate-150 transition-all px-4 sm:px-7 h-[68px] sm:h-[74px] flex items-center justify-between gap-3"
        style={{
          backgroundColor: isDark ? 'rgba(11, 21, 40, 0.72)' : 'rgba(255, 255, 255, 0.78)',
          borderColor: isDark ? 'rgba(182, 227, 250, 0.22)' : 'rgba(11, 21, 40, 0.10)',
          boxShadow: isDark
            ? '0 14px 40px -10px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.08)'
            : '0 14px 36px -10px rgba(11, 21, 40, 0.14), inset 0 1px 0 rgba(255, 255, 255, 0.8)',
        }}
      >
        {/* Brand Logo */}
        <Link to="/" className="flex items-center shrink-0 ps-1" aria-label="Rayy AI Home">
          <img
            src={isDark ? '/logo/rayy_ai_logo_white.svg' : '/logo/rayy_ai_logo_dark.svg'}
            alt="Rayy AI"
            className="h-9 sm:h-11 w-auto"
          />
        </Link>

        {/* Center Navigation Links */}
        <nav className="hidden md:flex items-center gap-1" aria-label="Main navigation">
          {links.map((item) => {
            const active = pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`px-3.5 py-1.5 rounded-full text-sm font-semibold transition-all ${
                  active
                    ? 'bg-[#0693C9]/14 text-[#0277BD] dark:text-[#2EB6F7]'
                    : 'opacity-75 hover:opacity-100 hover:bg-black/[0.04] dark:hover:bg-white/[0.06]'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Desktop Role Switcher */}
          <div
            className="hidden sm:flex items-center p-1 rounded-full border text-xs font-bold"
            role="group"
            aria-label={isAr ? 'تبديل الوضع' : 'Switch Role'}
            style={{
              backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(11,21,40,0.04)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <button
              type="button"
              onClick={() => setMode('farmer')}
              aria-pressed={mode === 'farmer'}
              className={`px-3 py-1.5 rounded-full flex items-center gap-1.5 transition-all ${
                mode === 'farmer'
                  ? 'bg-[#00A669] text-white shadow-sm'
                  : 'opacity-65 hover:opacity-100'
              }`}
            >
              <UserCheck size={13} />
              {isAr ? 'المزارع' : 'Farmer'}
            </button>
            <button
              type="button"
              onClick={() => setMode('pro')}
              aria-pressed={mode === 'pro'}
              className={`px-3 py-1.5 rounded-full flex items-center gap-1.5 transition-all ${
                mode === 'pro'
                  ? 'bg-[#0277BD] text-white shadow-sm'
                  : 'opacity-65 hover:opacity-100'
              }`}
            >
              <Microscope size={13} />
              {isAr ? 'المهندس' : 'Engineer'}
            </button>
          </div>

          <a
            href="https://github.com/AhmedShaban0/Rayy-AI"
            target="_blank"
            rel="noreferrer"
            className="p-2 rounded-full border hover:opacity-85 flex items-center justify-center"
            style={{ borderColor: 'var(--border-subtle)' }}
            title="GitHub Repository — AhmedShaban0/Rayy-AI"
            aria-label="Open GitHub Repository"
          >
            <Github size={15} />
          </a>

          <button
            type="button"
            onClick={() => setLang((l) => (l === 'ar' ? 'en' : 'ar'))}
            className="text-xs font-bold px-2.5 sm:px-3 py-2 rounded-full border flex items-center gap-1 hover:opacity-85"
            style={{ borderColor: 'var(--border-subtle)' }}
            aria-label={isAr ? 'Switch language to English' : 'تغيير اللغة للعربية'}
          >
            <Globe size={14} />
            {isAr ? 'EN' : 'عربي'}
          </button>

          <button
            type="button"
            onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
            className="p-2 rounded-full border hover:opacity-85"
            style={{ borderColor: 'var(--border-subtle)' }}
            title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
            aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
          >
            {theme === 'light' ? <Moon size={15} /> : <Sun size={15} />}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((o) => !o)}
            className="md:hidden p-2 rounded-full border"
            style={{ borderColor: 'var(--border-subtle)' }}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </header>

      {/* Mobile Dropdown Pill (includes Role Switcher for mobile viewports!) */}
      {mobileOpen && (
        <div
          className="pointer-events-auto md:hidden max-w-6xl mx-auto mt-2 rounded-3xl border p-4 space-y-2 backdrop-blur-xl shadow-xl"
          style={{
            backgroundColor: isDark ? 'rgba(11, 21, 40, 0.96)' : 'rgba(255, 255, 255, 0.98)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="flex sm:hidden items-center p-1 rounded-full border text-xs font-bold mb-2" style={{ borderColor: 'var(--border-subtle)' }}>
            <button
              type="button"
              onClick={() => {
                setMode('farmer');
                setMobileOpen(false);
              }}
              className={`flex-1 py-2 rounded-full flex items-center justify-center gap-1.5 ${
                mode === 'farmer' ? 'bg-[#00A669] text-white' : 'opacity-70'
              }`}
            >
              <UserCheck size={13} />
              {isAr ? 'وضع المزارع' : 'Farmer Mode'}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('pro');
                setMobileOpen(false);
              }}
              className={`flex-1 py-2 rounded-full flex items-center justify-center gap-1.5 ${
                mode === 'pro' ? 'bg-[#0277BD] text-white' : 'opacity-70'
              }`}
            >
              <Microscope size={13} />
              {isAr ? 'وضع المهندس' : 'Engineer Mode'}
            </button>
          </div>

          {links.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              className={`block px-4 py-2.5 rounded-full text-sm font-semibold ${
                pathname === item.to ? 'bg-[#0693C9]/14 text-[#0277BD]' : 'opacity-85'
              }`}
            >
              {item.label}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
