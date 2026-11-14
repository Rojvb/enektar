import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { KeyControl } from './KeyControl';

function Harness({ baseKey, initial = 0 }: { baseKey: string | null; initial?: number }) {
  const [value, setValue] = useState(initial);
  return <KeyControl baseKey={baseKey} value={value} onChange={setValue} />;
}

const label = () => screen.getByRole('group', { name: 'Hangnem' }).querySelector('.key-control__label')!.textContent;

describe('KeyControl', () => {
  test('shows just the key at 0 and no reset', () => {
    render(<Harness baseKey="C" />);
    expect(label()).toBe('C');
    expect(screen.queryByRole('button', { name: 'Eredeti' })).toBeNull();
  });

  test('+ / − update the label; reset returns to 0', async () => {
    const user = userEvent.setup();
    render(<Harness baseKey="C" />);
    await user.click(screen.getByRole('button', { name: 'Hangnem fel' }));
    await user.click(screen.getByRole('button', { name: 'Hangnem fel' }));
    expect(label()).toBe('C → D (+2)');
    await user.click(screen.getByRole('button', { name: 'Hangnem le' }));
    await user.click(screen.getByRole('button', { name: 'Hangnem le' }));
    await user.click(screen.getByRole('button', { name: 'Hangnem le' }));
    expect(label()).toBe('C → B (−1)');
    await user.click(screen.getByRole('button', { name: 'Eredeti' }));
    expect(label()).toBe('C');
    expect(screen.queryByRole('button', { name: 'Eredeti' })).toBeNull();
  });

  test('Hungarian base key is shown in international form', () => {
    render(<Harness baseKey="Esz" initial={2} />);
    expect(label()).toBe('Eb → F (+2)');
  });

  test('unknown base key shows only the offset', () => {
    const { unmount } = render(<Harness baseKey={null} initial={2} />);
    expect(label()).toBe('+2');
    unmount();
    render(<Harness baseKey={null} />);
    expect(label()).toBe('0');
  });

  test('clamps to −11..11 and disables the button at the limit', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const { rerender } = render(<KeyControl baseKey="C" value={11} onChange={onChange} />);
    expect(screen.getByRole('button', { name: 'Hangnem fel' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Hangnem le' }));
    expect(onChange).toHaveBeenLastCalledWith(10);
    rerender(<KeyControl baseKey="C" value={-11} onChange={onChange} />);
    expect(screen.getByRole('button', { name: 'Hangnem le' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Hangnem fel' })).toBeEnabled();
  });

  test('reset calls onChange(0)', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<KeyControl baseKey="G" value={-3} onChange={onChange} />);
    expect(label()).toBe('G → E (−3)');
    await user.click(screen.getByRole('button', { name: 'Eredeti' }));
    expect(onChange).toHaveBeenCalledWith(0);
  });
});
