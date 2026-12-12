import React from 'react';
import { useDialog } from '../hooks/useDialog';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { LineHoverText } from './ui/line-hover-link';
import { SlidersHorizontal, X } from 'lucide-react';
import { NAV_SECTIONS, findSection, type NavSection } from '../config/navigation';

const SectionLink: React.FC<{ section: NavSection; isActive: boolean }> = ({ section, isActive }) => (
  <Link
    to={section.tabs[0].to}
    aria-current={isActive ? 'page' : undefined}
    className={`group relative flex items-center gap-3.5 pl-3.5 pr-3 py-2.5 rounded-[var(--radius-sm)] text-[15px] transition-colors duration-[var(--duration-fast)] ${
      isActive ? 'bg-accent-wash text-text-primary' : 'text-text-secondary hover:bg-surface-2 hover:text-text-primary'
    }`}
  >
    <span
      className={`absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-full transition-colors duration-[var(--duration-fast)] ${
        isActive ? 'bg-accent' : 'bg-transparent'
      }`}
    />
    <section.icon size={18} strokeWidth={1.75} />
    <span className="flex-1 min-w-0">
      <LineHoverText variant="slide" className="font-medium">
        {section.label}
      </LineHoverText>
    </span>
  </Link>
);

interface SidebarProps {
  mobileOpen?: boolean;
  onClose?: () => void;
}

const SidebarContent: React.FC<{ onNavigate?: () => void }> = ({ onNavigate }) => {
  const { pathname } = useLocation();
  const current = findSection(pathname);

  return (
  <>
    <nav aria-label="Main" className="flex-1 overflow-y-auto px-3 pb-4 flex flex-col gap-1" onClick={onNavigate}>
      {NAV_SECTIONS.map((section) => (
        <SectionLink key={section.label} section={section} isActive={section === current} />
      ))}
    </nav>

    <div className="px-3 pb-5 pt-2 border-t border-border-subtle">
      <NavLink
        to="/preferences"
        onClick={onNavigate}
        className={({ isActive }) =>
          `flex items-center gap-3.5 pl-3.5 pr-3 py-2.5 text-[15px] font-medium rounded-[var(--radius-sm)] transition-colors duration-[var(--duration-fast)] ${
            isActive ? 'text-text-primary bg-accent-wash' : 'text-text-secondary hover:bg-surface-2 hover:text-text-primary'
          }`
        }
      >
        <SlidersHorizontal size={18} strokeWidth={1.75} />
        Preferences
      </NavLink>
    </div>
  </>
  );
};

export const Sidebar: React.FC<SidebarProps> = ({ mobileOpen = false, onClose }) => {
  const drawerRef = useDialog<HTMLElement>(mobileOpen, () => onClose?.());

  return (
    <>
      <aside className="hidden md:flex w-60 shrink-0 flex-col bg-surface-1 bg-[radial-gradient(circle_420px_at_15%_-5%,rgba(255,106,67,0.16),transparent),radial-gradient(circle_360px_at_100%_100%,rgba(217,161,91,0.12),transparent)] border-r border-border-subtle pt-5">
        <SidebarContent />
      </aside>

      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={onClose}
              className="md:hidden fixed inset-0 z-40 bg-black/60"
            />
            <motion.aside
              ref={drawerRef}
              role="dialog"
              aria-modal="true"
              aria-label="Navigation"
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
              className="md:hidden fixed top-0 left-0 bottom-0 z-50 w-72 flex flex-col bg-surface-1 bg-[radial-gradient(circle_420px_at_15%_-5%,rgba(255,106,67,0.16),transparent),radial-gradient(circle_360px_at_100%_100%,rgba(217,161,91,0.12),transparent)] border-r border-border-subtle"
            >
              <div className="px-6 pt-6 pb-6 flex items-center justify-between">
                <p className="text-2xs font-semibold uppercase tracking-[0.14em] text-text-tertiary">Navigation</p>
                <button
                  onClick={onClose}
                  aria-label="Close navigation"
                  className="p-1.5 text-text-secondary hover:text-text-primary cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>
              <SidebarContent onNavigate={onClose} />
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
};
