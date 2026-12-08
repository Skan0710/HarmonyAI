import React from 'react';

/** Shown while a lazily loaded page downloads. */
export const PageLoading: React.FC = () => (
  <div role="status" aria-live="polite" className="flex items-center justify-center py-32">
    <div className="w-8 h-8 rounded-full border-2 border-border-default border-t-accent animate-spin" />
    <span className="sr-only">Loading page…</span>
  </div>
);
