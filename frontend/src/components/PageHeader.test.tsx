import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { PageHeader } from './PageHeader';
import { Panel } from './Panel';

describe('PageHeader', () => {
  test('shows the title alone when that is all it has', () => {
    render(<PageHeader title="Deals" />, { wrapper: MemoryRouter });
    expect(screen.getByRole('heading', { level: 1, name: 'Deals' })).toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  test('shows the back link, badges, subtitle and actions', () => {
    render(
      <PageHeader
        title="Acme renewal"
        subtitle="Acme Corp"
        back={{ to: '/deals', label: 'Back to Deals' }}
        badges={<span>Late</span>}
      >
        <button type="button">Edit</button>
      </PageHeader>,
      { wrapper: MemoryRouter },
    );
    expect(screen.getByRole('link', { name: 'Back to Deals' })).toHaveAttribute('href', '/deals');
    expect(screen.getByText('Late')).toBeInTheDocument();
    expect(screen.getByText('Acme Corp')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Edit' })).toBeInTheDocument();
  });
});

describe('Panel', () => {
  test('a titled panel is a region with its heading, subtitle and action', () => {
    render(
      <Panel title="Follow-ups" sub="2 to do" action={<button type="button">More</button>}>
        <p>Body</p>
      </Panel>,
    );
    const region = screen.getByRole('region', { name: 'Follow-ups' });
    expect(region).toHaveTextContent('Follow-ups2 to doMoreBody');
    expect(screen.getByRole('heading', { level: 2, name: 'Follow-ups' })).toBeInTheDocument();
  });

  test('a panel with only an action has no heading', () => {
    render(
      <Panel action={<button type="button">More</button>} className="wide">
        <p>Body</p>
      </Panel>,
    );
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'More' })).toBeInTheDocument();
  });

  test('a bare panel shows only its content', () => {
    render(
      <Panel>
        <p>Body</p>
      </Panel>,
    );
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
    expect(screen.getByText('Body')).toBeInTheDocument();
  });
});
