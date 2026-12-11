'use client';

import React, { useRef, useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { getSharedAudioContext } from '@/lib/shared-audio';

interface Item {
  value: string;
  label: string;
}

interface WheelPickerProps {
  items: Item[];
  value: string;
  onChange: (value: string) => void;
  itemHeight?: number;
}

// Use shared Audio Context for tick sound
const playTickSound = () => {
  try {
    const ctx = getSharedAudioContext();
    if (!ctx) return;

    const oscillator = ctx.createOscillator();
    const gainNode = ctx.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(ctx.destination);

    // Short, soft tick sound
    oscillator.frequency.setValueAtTime(1800, ctx.currentTime);
    oscillator.type = 'sine';

    gainNode.gain.setValueAtTime(0.08, ctx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.03);

    oscillator.start(ctx.currentTime);
    oscillator.stop(ctx.currentTime + 0.03);
  } catch (e) {
    // Silently fail if audio is not supported
  }
};

export function WheelPicker({
  items,
  value,
  onChange,
  itemHeight = 42,
}: WheelPickerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const scrollTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const lastIndexRef = useRef<number>(-1);
  const [activeIndex, setActiveIndex] = useState(
    Math.max(
      0,
      items.findIndex((i) => i.value === value),
    ),
  );

  const onScroll = useCallback(() => {
    if (!containerRef.current) return;
    const scrollTop = containerRef.current.scrollTop;
    const newIndex = Math.round(scrollTop / itemHeight);

    if (newIndex !== activeIndex && newIndex >= 0 && newIndex < items.length) {
      setActiveIndex(newIndex);

      // Play tick sound when index changes
      if (lastIndexRef.current !== newIndex) {
        lastIndexRef.current = newIndex;
        playTickSound();
      }
    }

    // Clear previous timeout
    if (scrollTimeoutRef.current) {
      clearTimeout(scrollTimeoutRef.current);
    }

    // Set new timeout for scroll end detection
    scrollTimeoutRef.current = setTimeout(() => {
      if (!containerRef.current) return;
      const finalIndex = Math.round(
        containerRef.current.scrollTop / itemHeight,
      );
      const clampedIndex = Math.max(0, Math.min(finalIndex, items.length - 1));

      // Snap to position
      containerRef.current.scrollTo({
        top: clampedIndex * itemHeight,
        behavior: 'smooth',
      });

      if (items[clampedIndex] && items[clampedIndex].value !== value) {
        onChange(items[clampedIndex].value);
      }
    }, 100);
  }, [activeIndex, itemHeight, items, value, onChange]);

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (scrollTimeoutRef.current) {
        clearTimeout(scrollTimeoutRef.current);
      }
    };
  }, []);

  // Scroll to selected value on mount and when value changes
  useEffect(() => {
    const idx = items.findIndex((i) => i.value === value);
    if (idx !== -1 && containerRef.current) {
      setActiveIndex(idx);
      containerRef.current.scrollTo({
        top: idx * itemHeight,
        behavior: 'auto',
      });
    }
  }, [value, items, itemHeight]);

  return (
    <div
      className="relative w-full max-w-[200px] mx-auto bg-transparent select-none touch-pan-y"
      style={{ height: itemHeight * 5 }}
    >
      <div className="absolute top-1/2 left-0 right-0 -translate-y-1/2 z-0 pointer-events-none">
        <div className="relative w-full h-full flex items-center justify-center">
          <div
            className="w-full bg-[var(--bg-surface)] rounded-lg border-y border-[var(--border-primary)]/60 shadow-sm"
            style={{ height: itemHeight }}
          />
        </div>
      </div>
      <div className="absolute top-0 left-0 right-0 h-1/3 bg-gradient-to-b from-white via-white/80 to-transparent z-20 pointer-events-none" />
      <div className="absolute bottom-0 left-0 right-0 h-1/3 bg-gradient-to-t from-white via-white/80 to-transparent z-20 pointer-events-none" />

      <div
        ref={containerRef}
        onScroll={onScroll}
        className="h-full overflow-y-scroll snap-y snap-mandatory no-scrollbar relative z-10"
        style={{ scrollbarWidth: 'none', WebkitOverflowScrolling: 'touch' }}
      >
        <div style={{ height: itemHeight * 2 }} />

        {items.map((item, index) => (
          <WheelItem
            key={item.value}
            label={item.label}
            isActive={index === activeIndex}
            distance={Math.abs(index - activeIndex)}
            itemHeight={itemHeight}
            onClick={() => {
              setActiveIndex(index);
              containerRef.current?.scrollTo({
                top: index * itemHeight,
                behavior: 'smooth',
              });
              if (items[index].value !== value) {
                onChange(items[index].value);
              }
            }}
          />
        ))}

        <div style={{ height: itemHeight * 2 }} />
      </div>
    </div>
  );
}

function WheelItem({ label, isActive, distance, itemHeight, onClick }: any) {
  // Vizual dinamika sozlamalari
  const scale = isActive ? 1.05 : distance === 1 ? 0.92 : 0.85;
  const opacity = isActive ? 1 : distance === 1 ? 0.5 : 0.2;
  const rotateX =
    distance === 0 ? 0 : distance === 1 ? (isActive ? 0 : 25) : 45;

  return (
    <motion.div
      animate={{
        scale,
        opacity,
        rotateX: distance * 15 * (isActive ? 0 : 1), // Yumshoq egilish
      }}
      transition={{ type: 'spring', stiffness: 400, damping: 35 }}
      style={{
        height: itemHeight,
        transformStyle: 'preserve-3d',
        perspective: '1000px',
      }}
      className="flex items-center justify-center snap-center cursor-pointer"
      onClick={onClick}
    >
      <span
        className={`text-[17px] tracking-tight transition-colors duration-300 ${
          isActive
            ? 'font-semibold text-[var(--text-primary)]'
            : 'font-normal text-[var(--text-dim)]'
        }`}
      >
        {label}
      </span>
    </motion.div>
  );
}
