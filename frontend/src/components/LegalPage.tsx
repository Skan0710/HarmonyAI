import React from 'react';
import { AudioLines } from 'lucide-react';
import { Seo } from './Seo';
import { PublicFooter } from './PublicFooter';
import { Breadcrumbs } from './Breadcrumbs';
import { useLenis } from '../hooks/useLenis';
import { SUPPORT } from '../config/support';

export interface LegalSection {
  heading: string;
  body: string;
  links?: { label: string; href: string }[];
}

interface LegalPageProps {
  title: string;
  accentWord: string;
  description: string;
  path: string;
  updated: string;
  sections: LegalSection[];
}

const linkClass = 'text-accent hover:text-accent-strong underline underline-offset-2';

export const LegalPage: React.FC<LegalPageProps> = ({ title, accentWord, description, path, updated, sections }) => {
  useLenis();
  const fullTitle = `${title} ${accentWord}`;
  return (
    <main className="min-h-screen bg-surface-0 flex flex-col items-center p-4 pt-10">
      <Seo title={fullTitle} description={description} path={path} />

      <div className="w-full max-w-2xl">
        <Breadcrumbs items={[{ label: fullTitle }]} />

        <div className="text-center mb-7 mt-4">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-accent-wash text-accent mb-4">
            <AudioLines size={22} strokeWidth={1.75} />
          </div>
          <h1 className="font-display italic text-3xl text-text-primary tracking-tight">
            {title} <span className="text-accent not-italic">{accentWord}</span>
          </h1>
          <p className="text-xs text-text-tertiary mt-2">Last updated {updated}</p>
        </div>

        <div className="bg-surface-1 border border-border-subtle rounded-[var(--radius-lg)] p-6 sm:p-8 space-y-6">
          {sections.map((section) => (
            <div key={section.heading}>
              <h2 className="text-sm font-semibold text-text-primary mb-1.5">{section.heading}</h2>
              <p className="text-sm text-text-tertiary leading-relaxed">{section.body}</p>
              {section.links && (
                <ul className="mt-2 space-y-1 text-sm">
                  {section.links.map((link) => (
                    <li key={link.href}>
                      <a href={link.href} target="_blank" rel="noreferrer" className={linkClass}>
                        {link.label}
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
          <div>
            <h2 className="text-sm font-semibold text-text-primary mb-1.5">Contact</h2>
            <p className="text-sm text-text-tertiary leading-relaxed">
              Questions can be sent to{' '}
              <a href={SUPPORT.href} className={linkClass}>
                {SUPPORT.label}
              </a>
              .
            </p>
          </div>
        </div>
      </div>

      <PublicFooter />
    </main>
  );
};
