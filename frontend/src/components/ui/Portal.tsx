'use client';

import { createPortal } from 'react-dom';
import { useId } from 'react';

interface PortalProps {
  children: React.ReactNode;
  containerId?: string;
}

export function Portal({ children, containerId }: PortalProps) {
  const id = useId();
  const portalId = containerId || `portal-${id}`;

  // Create container on first render
  const containerRef = typeof document !== 'undefined' ? document.getElementById(portalId) : null;

  if (!containerRef) {
    const container = document.createElement('div');
    container.id = portalId;
    document.body.appendChild(container);
    return createPortal(children, container);
  }

  return createPortal(children, containerRef);
}

// Singleton portal for modals/sheets
let modalContainer: HTMLDivElement | null = null;

export function ModalPortal({ children }: { children: React.ReactNode }) {
  if (typeof window === 'undefined') return null;

  if (!modalContainer) {
    modalContainer = document.createElement('div');
    modalContainer.id = 'modal-portal';
    document.body.appendChild(modalContainer);
  }

  return createPortal(children, modalContainer);
}