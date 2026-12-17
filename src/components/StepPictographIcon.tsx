import React from 'react';
import type { StepPictograph } from '../types';

interface Props {
  type: StepPictograph;
  className?: string;
}

export const StepPictographIcon: React.FC<Props> = ({ type, className = 'w-6 h-6' }) => {
  switch (type) {
    case 'chop':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <path d="M5 21h18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M18.5 5.5L8.5 15.5l2.5 2.5L21 8a1.8 1.8 0 00-2.5-2.5z" fill="#FFEDD5" stroke="#EA580C" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M7 18l3-1.5" stroke="#EA580C" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'heat':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <path d="M14 4c1.8 3.2 5 5.2 5 9.5a5 5 0 11-10 0c0-2.2 1.1-4.3 2.3-5.8.3 1.4 1.3 2.3 2.1 2.3.8 0 .6-3.1.6-6z" fill="#FED7AA" stroke="#EA580C" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M7 22h14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'pan':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <rect x="4" y="13" width="13" height="6" rx="2.5" fill="#FFEDD5" stroke="#EA580C" strokeWidth="1.6" />
          <path d="M17 15.5h7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <path d="M8 9.5c0-1.2 1-1.6 1-2.8M12.5 9.5c0-1.2 1-1.6 1-2.8" stroke="#EA580C" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'boil':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <path d="M6 12h16v7a3 3 0 01-3 3H9a3 3 0 01-3-3v-7z" fill="#E0F2FE" stroke="#0284C7" strokeWidth="1.6" />
          <path d="M4 12h20" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="11" cy="8" r="1.3" fill="#0284C7" />
          <circle cx="16.5" cy="6.5" r="1.6" fill="#0284C7" />
          <circle cx="14" cy="16" r="1.2" fill="#0284C7" />
        </svg>
      );
    case 'mix':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <path d="M5 14h18a9 9 0 01-18 0z" fill="#DCFCE7" stroke="#16A34A" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M15 14l4.5-8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M9.5 17.5c1.5 1.2 7.5 1.2 9 0" stroke="#16A34A" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
    case 'season':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <path d="M10 9h8l1.2 11H8.8L10 9z" fill="#FEF3C7" stroke="#D97706" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M10.5 9a3.5 3.5 0 017 0" stroke="currentColor" strokeWidth="1.6" />
          <circle cx="12" cy="23" r="1" fill="#D97706" />
          <circle cx="15.5" cy="24" r="1" fill="#D97706" />
          <circle cx="17.5" cy="22" r="0.9" fill="#D97706" />
        </svg>
      );
    case 'bake':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <rect x="4.5" y="5.5" width="19" height="17" rx="2.5" fill="#FFEDD5" stroke="#EA580C" strokeWidth="1.6" />
          <rect x="7.5" y="10.5" width="13" height="8.5" rx="1.2" fill="#FFFFFF" stroke="currentColor" strokeWidth="1.4" />
          <circle cx="9.5" cy="8" r="0.9" fill="currentColor" />
          <circle cx="14" cy="8" r="0.9" fill="currentColor" />
          <circle cx="18.5" cy="8" r="0.9" fill="currentColor" />
        </svg>
      );
    case 'plate':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <circle cx="14" cy="14" r="9.5" fill="#F1F5F9" stroke="currentColor" strokeWidth="1.6" />
          <circle cx="14" cy="14" r="5.5" fill="#DCFCE7" stroke="#16A34A" strokeWidth="1.5" />
          <path d="M11.5 14l1.8 1.8 3.5-3.6" stroke="#16A34A" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'chill':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <path d="M14 4v20M5.5 9l17 10M22.5 9l-17 10" stroke="#0284C7" strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="14" cy="14" r="2.5" fill="#E0F2FE" stroke="#0284C7" strokeWidth="1.4" />
        </svg>
      );
    case 'whisk':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <path d="M14 14v9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <ellipse cx="14" cy="9.5" rx="4.8" ry="5.5" fill="#FEF3C7" stroke="#D97706" strokeWidth="1.5" />
          <ellipse cx="14" cy="9.5" rx="2.1" ry="5.5" stroke="#D97706" strokeWidth="1.3" />
        </svg>
      );
    case 'drain':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <path d="M5 10h18a8 8 0 01-16 0z" fill="#E0F2FE" stroke="#0284C7" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M10.5 21.5v2M14 22v2.5M17.5 21.5v2" stroke="#0284C7" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'drizzle':
    default:
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <path d="M15 4.5l4.5 4.5-6.5 6.5L8.5 11 15 4.5z" fill="#FEF3C7" stroke="#D97706" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M7.5 19.5c2-1.5 3.5 1.5 5.5 0s3.5 1.5 5.5 0" stroke="#EA580C" strokeWidth="1.7" strokeLinecap="round" />
        </svg>
      );
  }
};
