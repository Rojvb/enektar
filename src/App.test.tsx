import { render, screen } from '@testing-library/react';
import App from './App';

test('renders the app shell with navigation', () => {
  render(<App />);
  expect(screen.getByRole('link', { name: 'Énekek' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Próbalisták' })).toBeInTheDocument();
});
