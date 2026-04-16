import { render, screen } from '@testing-library/react';
import { SkeletonCard, SkeletonGrid, SkeletonText, SkeletonAvatar } from '../Skeleton';

describe('SkeletonCard', () => {
  it('renders with skeleton and skeleton-card classes', () => {
    const { container } = render(<SkeletonCard />);
    const el = container.firstElementChild!;
    expect(el).toHaveClass('skeleton');
    expect(el).toHaveClass('skeleton-card');
  });

  it('appends custom className', () => {
    const { container } = render(<SkeletonCard className="extra" />);
    const el = container.firstElementChild!;
    expect(el).toHaveClass('skeleton-card');
    expect(el).toHaveClass('extra');
  });

  it('renders without custom className (no trailing space)', () => {
    const { container } = render(<SkeletonCard />);
    const el = container.firstElementChild!;
    expect(el.className).toBe('skeleton skeleton-card');
  });
});

describe('SkeletonGrid', () => {
  it('renders default count of 6 cards', () => {
    const { container } = render(<SkeletonGrid />);
    const cards = container.querySelectorAll('.skeleton-card');
    expect(cards).toHaveLength(6);
  });

  it('renders custom count of cards', () => {
    const { container } = render(<SkeletonGrid count={3} />);
    const cards = container.querySelectorAll('.skeleton-card');
    expect(cards).toHaveLength(3);
  });

  it('renders with skeleton-grid class', () => {
    const { container } = render(<SkeletonGrid />);
    expect(container.firstElementChild).toHaveClass('skeleton-grid');
  });

  it('appends custom className to grid', () => {
    const { container } = render(<SkeletonGrid className="my-grid" />);
    const el = container.firstElementChild!;
    expect(el).toHaveClass('skeleton-grid');
    expect(el).toHaveClass('my-grid');
  });

  it('renders without custom className (no trailing space)', () => {
    const { container } = render(<SkeletonGrid />);
    expect(container.firstElementChild!.className).toBe('skeleton-grid');
  });

  it('renders zero cards when count=0', () => {
    const { container } = render(<SkeletonGrid count={0} />);
    const cards = container.querySelectorAll('.skeleton-card');
    expect(cards).toHaveLength(0);
  });

  it('renders large count', () => {
    const { container } = render(<SkeletonGrid count={20} />);
    const cards = container.querySelectorAll('.skeleton-card');
    expect(cards).toHaveLength(20);
  });
});

describe('SkeletonText', () => {
  it('renders with default md size (no size class suffix)', () => {
    const { container } = render(<SkeletonText />);
    const el = container.firstElementChild!;
    expect(el).toHaveClass('skeleton');
    expect(el).toHaveClass('skeleton-text');
    // md is the default, so no skeleton-text--md class
    expect(el.className).not.toContain('skeleton-text--');
  });

  it('renders with sm size class', () => {
    const { container } = render(<SkeletonText size="sm" />);
    expect(container.firstElementChild).toHaveClass('skeleton-text--sm');
  });

  it('renders with lg size class', () => {
    const { container } = render(<SkeletonText size="lg" />);
    expect(container.firstElementChild).toHaveClass('skeleton-text--lg');
  });

  it('renders with xl size class', () => {
    const { container } = render(<SkeletonText size="xl" />);
    expect(container.firstElementChild).toHaveClass('skeleton-text--xl');
  });

  it('applies custom width as string', () => {
    const { container } = render(<SkeletonText width="80%" />);
    expect(container.firstElementChild).toHaveStyle({ width: '80%' });
  });

  it('applies custom width as number', () => {
    const { container } = render(<SkeletonText width={200} />);
    expect(container.firstElementChild).toHaveStyle({ width: '200px' });
  });

  it('has no inline width style when width is not provided', () => {
    const { container } = render(<SkeletonText />);
    expect(container.firstElementChild).not.toHaveAttribute('style');
  });

  it('appends custom className', () => {
    const { container } = render(<SkeletonText className="custom" />);
    const el = container.firstElementChild!;
    expect(el).toHaveClass('skeleton-text');
    expect(el).toHaveClass('custom');
  });

  it('renders without custom className (no trailing space)', () => {
    const { container } = render(<SkeletonText />);
    expect(container.firstElementChild!.className).toBe('skeleton skeleton-text');
  });
});

describe('SkeletonAvatar', () => {
  it('renders with default size of 52', () => {
    const { container } = render(<SkeletonAvatar />);
    const el = container.firstElementChild!;
    expect(el).toHaveClass('skeleton');
    expect(el).toHaveClass('skeleton-avatar');
    expect(el).toHaveStyle({ width: '52px', height: '52px' });
  });

  it('renders with custom size', () => {
    const { container } = render(<SkeletonAvatar size={80} />);
    expect(container.firstElementChild).toHaveStyle({ width: '80px', height: '80px' });
  });

  it('appends custom className', () => {
    const { container } = render(<SkeletonAvatar className="my-avatar" />);
    const el = container.firstElementChild!;
    expect(el).toHaveClass('skeleton-avatar');
    expect(el).toHaveClass('my-avatar');
  });

  it('renders without custom className (no trailing space)', () => {
    const { container } = render(<SkeletonAvatar />);
    expect(container.firstElementChild!.className).toBe('skeleton skeleton-avatar');
  });
});
