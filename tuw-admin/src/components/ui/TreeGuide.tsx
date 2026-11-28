'use client';

import React from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';

export interface TreeGuideProps {
  depth: number;
  ancestorHasNextSibling: boolean[];
  hasChildren: boolean;
  hasVisibleChildren: boolean;
  expanded: boolean;
  label: string;
  kind: 'item' | 'column' | 'link' | 'feature' | 'shopAll';
  onToggle: () => void;
}

const vars = {
  '--tree-step': '24px',
  '--chevron-size': '18px',
  '--row-gap': '0px',
  '--tree-elbow': '24px',
} as React.CSSProperties;

const railX = (level: number): React.CSSProperties => ({
  left: `calc(var(--tree-step) * ${level} + var(--chevron-size) / 2)`,
});

const dotColor: Record<TreeGuideProps['kind'], string> = {
  item: 'var(--tuw-action-primary, #7539FF)',
  column: 'var(--tuw-text-info, #175CD3)',
  link: 'var(--tuw-text-secondary, #5D6772)',
  feature: 'var(--tuw-text-warning, #856300)',
  shopAll: 'var(--tuw-text-success, #187343)',
};

export default function TreeGuide({
  depth,
  ancestorHasNextSibling,
  hasChildren,
  hasVisibleChildren,
  expanded,
  label,
  kind,
  onToggle,
}: TreeGuideProps) {
  const guideWidth = `calc(var(--tree-step) * ${depth} + var(--chevron-size) + 14px)`;

  return (
    <>
      <div
        aria-hidden="true"
        style={{
          ...vars,
          position: 'absolute',
          left: 16,
          top: 0,
          bottom: 0,
          width: guideWidth,
          pointerEvents: 'none',
          zIndex: 2,
        }}
      >
        {Array.from({ length: depth }, (_, level) =>
          ancestorHasNextSibling[level] ? (
            <span key={level} className="tuw-tree-line tuw-tree-line-through" style={railX(level)} />
          ) : null,
        )}
        {depth > 0 ? <span className="tuw-tree-elbow" style={railX(depth - 1)} /> : null}
        {hasVisibleChildren && expanded ? (
          <span className="tuw-tree-line tuw-tree-line-parent" style={railX(depth)} />
        ) : null}
        <span className="tuw-tree-node" style={railX(depth)}>
          <span style={{ backgroundColor: dotColor[kind] }} />
        </span>
      </div>

      {hasChildren ? (
        <button
          type="button"
          onClick={onToggle}
          aria-label={`${expanded ? 'Collapse' : 'Expand'} ${label}`}
          aria-expanded={expanded}
          style={{
            ...vars,
            marginLeft: `calc(var(--tree-step) * ${depth} + 12px)`,
            width: 'var(--chevron-size)',
            height: 'var(--chevron-size)',
            flexShrink: 0,
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 0,
            color: 'var(--tuw-text-secondary, #5D6772)',
          }}
        >
          {expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
        </button>
      ) : (
        <span
          style={{
            ...vars,
            display: 'inline-block',
            marginLeft: `calc(var(--tree-step) * ${depth} + 12px)`,
            width: 'var(--chevron-size)',
            flexShrink: 0,
          }}
        />
      )}
    </>
  );
}
