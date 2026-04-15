import React from 'react';
import './Skeleton.scss';

interface SkeletonCardProps {
  className?: string;
}

export function SkeletonCard({ className }: SkeletonCardProps) {
  return <div className={`skeleton skeleton-card${className ? ` ${className}` : ''}`} />;
}

interface SkeletonGridProps {
  count?: number;
  className?: string;
}

export function SkeletonGrid({ count = 6, className }: SkeletonGridProps) {
  return (
    <div className={`skeleton-grid${className ? ` ${className}` : ''}`}>
      {Array.from({ length: count }, (_, i) => (
        <SkeletonCard key={i} />
      ))}
    </div>
  );
}

interface SkeletonTextProps {
  width?: string | number;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

export function SkeletonText({ width, size = 'md', className }: SkeletonTextProps) {
  const sizeClass = size !== 'md' ? ` skeleton-text--${size}` : '';
  return (
    <div
      className={`skeleton skeleton-text${sizeClass}${className ? ` ${className}` : ''}`}
      style={width ? { width } : undefined}
    />
  );
}

interface SkeletonAvatarProps {
  size?: number;
  className?: string;
}

export function SkeletonAvatar({ size = 52, className }: SkeletonAvatarProps) {
  return (
    <div
      className={`skeleton skeleton-avatar${className ? ` ${className}` : ''}`}
      style={{ width: size, height: size }}
    />
  );
}
