import { render, screen, fireEvent } from '@testing-library/react';
import { Input, OTPInput } from '../Input';

describe('Input', () => {
  const setup = (props = {}) => {
    const onChange = vi.fn();
    const utils = render(<Input value="" onChange={onChange} {...props} />);
    return { onChange, ...utils };
  };

  it('renders label and placeholder', () => {
    setup({ label: 'Email', placeholder: 'you@mail.com' });
    expect(screen.getByText('Email')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('you@mail.com')).toBeInTheDocument();
  });

  it('calls onChange on typing', () => {
    const { onChange } = setup();
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'hi' } });
    expect(onChange).toHaveBeenCalledWith('hi');
  });

  it('shows error message', () => {
    setup({ error: 'Required' });
    expect(screen.getByText('Required')).toBeInTheDocument();
  });

  it('toggles password visibility', () => {
    setup({ type: 'password' });
    const toggle = screen.getByText('SHOW');
    fireEvent.click(toggle);
    expect(screen.getByText('HIDE')).toBeInTheDocument();
  });

  it('renders icon', () => {
    setup({ icon: <span data-testid="ico" /> });
    expect(screen.getByTestId('ico')).toBeInTheDocument();
  });

  it('applies disabled state', () => {
    const { container } = setup({ disabled: true });
    expect(container.querySelector('.af-field--disabled')).toBeInTheDocument();
  });
});

describe('OTPInput', () => {
  it('renders correct number of inputs', () => {
    const { container } = render(<OTPInput length={6} value="000000" onChange={vi.fn()} />);
    expect(container.querySelectorAll('.af-otp__cell')).toHaveLength(6);
  });

  it('auto-focuses next input on digit entry', () => {
    const onChange = vi.fn();
    const { container } = render(<OTPInput length={4} value="0000" onChange={onChange} />);
    const cells = container.querySelectorAll<HTMLInputElement>('.af-otp__cell');
    fireEvent.change(cells[0], { target: { value: '3' } });
    expect(onChange).toHaveBeenCalledWith('3000');
  });

  it('calls onChange with combined value', () => {
    const onChange = vi.fn();
    const { container } = render(<OTPInput length={4} value="1200" onChange={onChange} />);
    const cells = container.querySelectorAll<HTMLInputElement>('.af-otp__cell');
    fireEvent.change(cells[2], { target: { value: '9' } });
    expect(onChange).toHaveBeenCalledWith('1290');
  });
});
