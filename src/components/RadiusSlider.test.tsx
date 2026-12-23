import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { RadiusSlider } from './RadiusSlider';

describe('RadiusSlider', () => {
  it('shows the chosen radius and offers 500 m to 10 km in 100 m steps', () => {
    render(<RadiusSlider value={1_300} onChange={() => undefined} />);
    const slider = screen.getByRole('slider', { name: 'Distance' });
    expect(slider).toHaveAttribute('min', '500');
    expect(slider).toHaveAttribute('max', '10000');
    expect(slider).toHaveAttribute('step', '100');
    expect(slider).toHaveAttribute('aria-valuetext', '1.3 km');
    expect(screen.getByText('1.3 km')).toBeInTheDocument();
  });

  it('reports values the backend accepts', () => {
    const onChange = vi.fn();
    render(<RadiusSlider value={5_000} onChange={onChange} />);
    fireEvent.change(screen.getByRole('slider'), { target: { value: '2700' } });
    expect(onChange).toHaveBeenCalledWith(2_700);
  });
});
