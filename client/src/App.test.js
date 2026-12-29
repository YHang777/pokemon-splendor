import { render, screen } from '@testing-library/react';
import App from './App';

jest.mock('socket.io-client', () => () => ({ on: jest.fn(), off: jest.fn(), close: jest.fn(), emit: jest.fn() }));

test('opens on the name form', () => {
  render(<App />);
  expect(screen.getByRole('heading', { name: 'Pokemon Splendor' })).toBeInTheDocument();
  expect(screen.getByLabelText('Your name')).toBeInTheDocument();
});
