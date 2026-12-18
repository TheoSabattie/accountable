import { render, screen } from '@testing-library/react';
import { Avatar, LatePill, StagePill, StatusPill } from './Pills';

test('pills show the stage, the status and the late flag in words', () => {
  render(
    <>
      <StagePill stage="negotiation" />
      <StatusPill status="customer" />
      <LatePill />
    </>,
  );
  expect(screen.getByText('Negotiation')).toBeInTheDocument();
  expect(screen.getByText('Customer')).toBeInTheDocument();
  expect(screen.getByText('Late')).toBeInTheDocument();
});

test('an avatar shows up to two initials and is named after the person', () => {
  render(<Avatar name="  jane   van doe " />);
  expect(screen.getByLabelText('jane van doe')).toHaveTextContent('JV');
});

test('a one-word name gives one initial', () => {
  render(<Avatar name="Cher" />);
  expect(screen.getByLabelText('Cher')).toHaveTextContent(/^C$/);
});

test('no name, no avatar', () => {
  const { container } = render(<Avatar name={null} />);
  expect(container).toBeEmptyDOMElement();
});
