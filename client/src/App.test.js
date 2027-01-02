import { fireEvent, render, screen } from '@testing-library/react';
import App from './App';

jest.mock('socket.io-client', () => () => ({ on: jest.fn(), off: jest.fn(), close: jest.fn(), emit: jest.fn() }));
beforeEach(() => { window.scrollTo = jest.fn(); window.history.replaceState(null, '', '/'); });

test('opens on the list of games, and each game on its name form', () => {
  render(<App />);
  ['Pokemon Splendor', 'Tidehaven'].forEach((name) => {
    fireEvent.click(screen.getByRole('button', { name: new RegExp(name) }));
    expect(screen.getByRole('heading', { name })).toBeInTheDocument();
    expect(screen.getByLabelText('Your name')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /All games/ }));
  });
  expect(screen.getByRole('heading', { name: 'Board Games' })).toBeInTheDocument();
});

test.each([['?room=ABCD', 'Pokemon Splendor'], ['?game=tidehaven&room=ABCD', 'Tidehaven']])('an invitation %s opens its own game', (address, name) => {
  window.history.replaceState(null, '', `/${address}`);
  render(<App />);
  expect(screen.getByRole('heading', { name })).toBeInTheDocument();
  expect(screen.getByLabelText(/Your name/)).toBeInTheDocument();
});
