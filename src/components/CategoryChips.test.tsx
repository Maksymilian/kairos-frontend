import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { CategoryChips } from './CategoryChips';

const categories = [
  { categoryId: 'SPORT', activityTypeIds: ['PADEL'] },
  { categoryId: 'MUSIC', activityTypeIds: ['JAM_SESSION'] },
  { categoryId: 'NEW_CODE', activityTypeIds: [] },
];

describe('CategoryChips', () => {
  it('names categories in the interface language and shows the code when a text is missing', () => {
    render(<CategoryChips categories={categories} selected={['MUSIC']} onToggle={() => undefined} onClear={() => undefined} />);
    expect(screen.getByRole('button', { name: 'Sport' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('button', { name: 'Music' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'NEW_CODE' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'All' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('toggles any number of categories, and "All" clears them', async () => {
    const onToggle = vi.fn();
    const onClear = vi.fn();
    render(<CategoryChips categories={categories} selected={[]} onToggle={onToggle} onClear={onClear} />);
    await userEvent.click(screen.getByRole('button', { name: 'Sport' }));
    await userEvent.click(screen.getByRole('button', { name: 'Music' }));
    await userEvent.click(screen.getByRole('button', { name: 'All' }));
    expect(onToggle.mock.calls).toEqual([['SPORT'], ['MUSIC']]);
    expect(onClear).toHaveBeenCalledOnce();
  });
});
