import { render } from '@testing-library/react';
import * as Icons from '../Icons';

// Collect all named exports that are icon components (functions)
const iconEntries = Object.entries(Icons).filter(
  ([, value]) => typeof value === 'function',
);

describe('Icons', () => {
  it('exports at least 40 icon components', () => {
    expect(iconEntries.length).toBeGreaterThanOrEqual(40);
  });

  describe.each(iconEntries)('%s', (_name, Icon) => {
    it('renders without crashing', () => {
      const { container } = render(<Icon />);
      expect(container.querySelector('svg')).toBeInTheDocument();
    });

    it('renders with custom props', () => {
      const { container } = render(
        <Icon className="custom" data-testid="icon" />,
      );
      const svg = container.querySelector('svg');
      expect(svg).toHaveClass('custom');
      expect(svg).toHaveAttribute('data-testid', 'icon');
    });

    it('has correct default dimensions', () => {
      const { container } = render(<Icon />);
      const svg = container.querySelector('svg');
      expect(svg).toHaveAttribute('width', '24');
      expect(svg).toHaveAttribute('height', '24');
    });
  });
});
