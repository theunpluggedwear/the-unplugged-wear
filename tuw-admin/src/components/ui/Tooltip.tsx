'use client';

import React, { useId, useRef, useReducer } from 'react';
import { createPortal } from 'react-dom';
import { usePopoverAnimation } from '@/hooks/usePopoverAnimation';
import { tooltipReducer, initialTooltip } from '@/lib/tooltip-machine';
import { computeTooltipPosition } from '@/lib/tooltipPosition';
import type { TooltipPosition, TooltipSide } from '@/lib/tooltipPosition';

export interface TooltipProps {
  
  content: React.ReactNode;
  
  children: React.ReactNode;
  
  position?: TooltipSide;
  
  delay?: number;
  
  maxWidth?: number;
}






export default function Tooltip({
  content,
  children,
  position = 'top',
  delay = 120,
  maxWidth = 240,
}: TooltipProps) {
  const tooltipId = useId();
  const wrapRef = useRef<HTMLSpanElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const showTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [tooltip, dispatchTooltip] = useReducer(tooltipReducer, initialTooltip);
  const placement = tooltip.kind === 'visible' ? tooltip.placement : null;
  const anim = usePopoverAnimation(tooltip.kind === 'visible', undefined, 140);

  const clearShowTimer = () => {
    if (showTimer.current !== null) {
      clearTimeout(showTimer.current);
      showTimer.current = null;
    }
  };

  const openNow = (reason: 'hover' | 'focus' | 'pin') => {
    clearShowTimer();
    dispatchTooltip({ type: 'OPEN', reason });
  };

  const closeNow = () => {
    clearShowTimer();
    dispatchTooltip({ type: 'HIDE' });
  };

  const scheduleOpen = () => {
    clearShowTimer();
    showTimer.current = setTimeout(() => {
      showTimer.current = null;
      dispatchTooltip({ type: 'OPEN', reason: 'hover' });
    }, delay);
  };

  React.useEffect(() => () => clearShowTimer(), []);

  
  React.useEffect(() => {
    if (!anim.visible) return;
    if (typeof window === 'undefined') return;

    const measure = () => {
      const triggerEl = wrapRef.current;
      const tooltipEl = tooltipRef.current;
      if (!triggerEl || !tooltipEl) return;
      const triggerRect = triggerEl.getBoundingClientRect();
      const tooltipRect = tooltipEl.getBoundingClientRect();
      const nextPlacement = computeTooltipPosition({
          trigger: {
            top: triggerRect.top,
            bottom: triggerRect.bottom,
            left: triggerRect.left,
            width: triggerRect.width,
            height: triggerRect.height,
          },
          tooltip: { width: tooltipRect.width, height: tooltipRect.height },
          viewport: { width: window.innerWidth, height: window.innerHeight },
          preferred: position,
        });
      dispatchTooltip({ type: 'PLACE', placement: nextPlacement });
    };

    measure();
  }, [anim.visible, content, maxWidth, position]);

  
  React.useEffect(() => {
    if (!anim.visible) return;

    const dismiss = () => {
      clearShowTimer();
      dispatchTooltip({ type: 'HIDE' });
    };
    const handleScroll = () => dismiss();
    const handleResize = () => dismiss();
    const handlePointerDown = (event: PointerEvent) => {
      if (wrapRef.current?.contains(event.target as Node)) return;
      dismiss();
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') dismiss();
    };

    window.addEventListener('scroll', handleScroll, true);
    window.addEventListener('resize', handleResize);
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('scroll', handleScroll, true);
      window.removeEventListener('resize', handleResize);
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [anim.visible]);

  const handlePointerEnter = (event: React.PointerEvent<HTMLSpanElement>) => {
    if (event.pointerType !== 'touch') scheduleOpen();
  };

  const handlePointerLeave = () => {
    clearShowTimer();
    dispatchTooltip({ type: 'POINTER_LEAVE' });
  };

  const handleFocus = () => {
    openNow('focus');
  };

  const handleBlur = (event: React.FocusEvent<HTMLSpanElement>) => {
    if (
      event.relatedTarget instanceof Node &&
      event.currentTarget.contains(event.relatedTarget)
    ) {
      return;
    }
    dispatchTooltip({ type: 'BLUR' });
  };

  const handleClick = () => {
    dispatchTooltip({ type: 'CLICK' });
  };

  const handlePointerUp = (event: React.PointerEvent<HTMLSpanElement>) => {
    
    
    if (event.pointerType === 'touch') handleClick();
  };

  const child = React.isValidElement(children)
    ? React.cloneElement(
        children as React.ReactElement<{ 'aria-describedby'?: string | undefined }>,
        {
          'aria-describedby':
            [
              (children as React.ReactElement<{ 'aria-describedby'?: string | undefined }>).props[
                'aria-describedby'
              ],
              anim.visible ? tooltipId : undefined,
            ]
              .filter(Boolean)
              .join(' ') || undefined,
        }
      )
    : children;

  return (
    <>
      <span
        ref={wrapRef}
        style={{ display: 'inline-flex', verticalAlign: 'middle' }}
        onPointerEnter={handlePointerEnter}
        onPointerLeave={handlePointerLeave}
        onFocusCapture={handleFocus}
        onBlurCapture={handleBlur}
        onPointerUp={handlePointerUp}
      >
        {child}
      </span>
      {anim.visible && typeof document !== 'undefined'
        ? createPortal(
            <div
              ref={tooltipRef}
              id={tooltipId}
              role="tooltip"
              style={{
                position: 'fixed',
                top: placement?.top ?? 0,
                left: placement?.left ?? 0,
                visibility: placement ? 'visible' : 'hidden',
                zIndex: 1200,
                width: 'max-content',
                maxWidth,
                padding: '8px 10px',
                borderRadius: 'var(--tuw-radius-control, 8px)',
                border: '1px solid var(--tuw-border-control, #E9E9E9)',
                backgroundColor: 'var(--tuw-bg-surface, #FFFFFF)',
                color: 'var(--tuw-text-primary, #262626)',
                boxShadow: 'var(--shadow-popover, 0 8px 30px rgba(0, 0, 0, 0.12))',
                fontFamily: 'var(--font-main)',
                fontSize: 'var(--tuw-type-caption-default-size, 12px)',
                lineHeight: 'var(--tuw-type-caption-default-line-height, 18px)',
                fontWeight: 'var(--tuw-type-label-control-weight, 500)',
                textAlign: 'left',
                whiteSpace: 'normal',
                overflowWrap: 'break-word',
                pointerEvents: 'none',
                boxSizing: 'border-box',
                animation: placement
                  ? anim.phase === 'closing'
                    ? 'popoverOut 0.12s ease-in both'
                    : 'popoverIn 0.14s ease-out both'
                  : 'none',
                willChange: 'opacity',
              }}
            >
              {content}
            </div>,
            document.body
          )
        : null}
    </>
  );
}
