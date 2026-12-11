import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { findSection } from '../config/navigation';

/** The pages that belong to the current sidebar section. */
export const SectionTabs: React.FC = () => {
  const { pathname } = useLocation();
  const section = findSection(pathname);
  if (!section) return null;

  return (
    <nav
      aria-label={`${section.label} pages`}
      className="flex gap-1.5 overflow-x-auto px-4 sm:px-6 py-3 border-b border-border-subtle"
    >
      {section.tabs.map((tab) => (
        <NavLink
          key={tab.to}
          to={tab.to}
          className={({ isActive }) =>
            `shrink-0 px-3.5 py-1.5 rounded-[var(--radius-pill)] text-xs font-medium transition-colors ${
              isActive
                ? 'bg-accent-wash text-text-primary'
                : 'text-text-tertiary hover:text-text-primary hover:bg-surface-2'
            }`
          }
        >
          {tab.label}
        </NavLink>
      ))}
    </nav>
  );
};
