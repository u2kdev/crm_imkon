'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import styles from './PlatinumCardStack.module.css';

export interface PlatinumCardStackProps {
  /** Brand wordmark printed on every card. */
  brand?: string;
  /** Tier label shown below the stack. */
  tier?: string;
  /** Headline under the tier. */
  title?: string;
  /** Member metadata line. */
  member?: string;
  /** Loop the reveal automatically when reduced motion is not requested. */
  autoReveal?: boolean;
  className?: string;
}

const CARD_COUNT = 5;
const AUTO_CYCLE_MS = 4200;

/**
 * Open UI reference 1442569173 — Plasma "Platinum Card Stack Reveal".
 * Built from scratch as an original CSS 3D interaction using the CRM tokens.
 */
export function PlatinumCardStack({
  brand = 'IMKON',
  tier = 'Platinum',
  title = "You're in rare company",
  member = 'Member #13 · Since Jun 2026',
  autoReveal = true,
  className,
}: PlatinumCardStackProps) {
  const [revealed, setRevealed] = useState(false);
  const [manual, setManual] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const rootRef = useRef<HTMLElement | null>(null);

  // Reduced motion: show the static, fully fanned-out state immediately.
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const apply = () => {
      setReducedMotion(query.matches);
      if (query.matches) {
        setRevealed(true);
        setManual(true);
      }
    };
    apply();
    query.addEventListener?.('change', apply);
    return () => query.removeEventListener?.('change', apply);
  }, []);

  // Auto reveal loop only until the user takes manual control.
  useEffect(() => {
    if (!autoReveal || reducedMotion || manual) return;
    const openTimer = window.setTimeout(() => setRevealed(true), 180);
    const loop = window.setInterval(() => {
      setRevealed((value) => !value);
    }, AUTO_CYCLE_MS);
    return () => {
      window.clearTimeout(openTimer);
      window.clearInterval(loop);
    };
  }, [autoReveal, reducedMotion, manual]);

  // Pause the loop while the pointer rests on the stack (desktop hover).
  useEffect(() => {
    const root = rootRef.current;
    if (!root || reducedMotion) return;
    const pause = () => setManual(true);
    root.addEventListener('pointerenter', pause);
    return () => root.removeEventListener('pointerenter', pause);
  }, [reducedMotion]);

  const toggle = useCallback(() => {
    setManual(true);
    setRevealed((value) => !value);
  }, []);

  return (
    <section
      ref={rootRef}
      className={cn(styles.root, revealed && styles.revealed, className)}
      aria-label={`${tier} card stack`}
      data-revealed={revealed ? 'true' : 'false'}
    >
      <div className={styles.scene} aria-hidden="true">
        <div className={styles.glow} />
        <div className={styles.stage}>
          <div className={styles.deck}>
            {Array.from({ length: CARD_COUNT }, (_, index) => {
              const isFront = index === CARD_COUNT - 1;
              const delay = isFront ? 0 : Math.max(0, CARD_COUNT - 1 - index) * 70;
              return (
                <div
                  key={index}
                  className={cn(styles.card, isFront && styles.front)}
                  style={
                    {
                      '--i': index,
                      '--delay': `${revealed ? delay : 0}ms`,
                      zIndex: index + 1,
                    } as React.CSSProperties
                  }
                >
                  <span className={styles.cardInner}>
                    <span className={styles.cardTop}>
                      <span className={styles.brand}>{brand}</span>
                      <span className={styles.tier}>{tier}</span>
                    </span>
                    <span className={styles.cardTop}>
                      <span className={styles.chip} />
                      <svg
                        className={styles.contactless}
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                      >
                        <path d="M8.5 7.5a7.5 7.5 0 0 1 0 9" />
                        <path d="M11.5 5.5a10.5 10.5 0 0 1 0 13" />
                        <path d="M14.5 3.5a13.5 13.5 0 0 1 0 17" />
                      </svg>
                    </span>
                    <span className={styles.cardBottom}>
                      <span className={styles.number}>5412 •••• •••• 2026</span>
                      <span className={styles.holder}>{tier}</span>
                    </span>
                  </span>
                  {isFront && <span className={styles.sheen} />}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className={styles.caption}>
        <span className={styles.tierRow}>
          <span className={styles.tierDot} aria-hidden="true" />
          {tier}
        </span>
        <h2 className={styles.title}>{title}</h2>
        <p className={styles.member}>{member}</p>
      </div>

      <button
        type="button"
        className={styles.toggle}
        onClick={toggle}
        aria-pressed={revealed}
        aria-label={revealed ? 'Kartalarni yig‘ish' : 'Kartalarni ochish'}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M12 5v14" />
          <path d="m6 13 6 6 6-6" />
        </svg>
      </button>
    </section>
  );
}

export default PlatinumCardStack;
