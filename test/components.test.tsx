import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import {
  BuyButton,
  CatalogGrid,
  CrosslyProvider,
  PriceIndex,
  PriceMark,
  createCrosslyClient,
  CrosslyApiError,
  formatMove,
  formatPrice,
} from '../src/index';

const PK = 'crossly_pk_test_fixture';
const API = 'https://api.crossly.test/api';
const LISTING = {
  id: 'lst_1',
  title: "Levi's 501",
  description: null,
  priceCents: 4599,
  imageUrl: null,
  brand: "Levi's",
  size: '32',
  condition: 'good',
  available: true,
};
const SOLD = { ...LISTING, id: 'lst_2', title: 'Sold tee', available: false };

type Reply = { status?: number; body: unknown };
let fetchMock: jest.Mock;
function mockFetch(reply: (url: string, init: RequestInit) => Reply) {
  fetchMock = jest.fn(async (input: string, init: RequestInit = {}) => {
    const { status = 200, body } = reply(String(input), init);
    return { ok: status >= 200 && status < 300, status, json: async () => body };
  });
  (globalThis as { fetch: unknown }).fetch = fetchMock;
  return fetchMock;
}

describe('client', () => {
  it('calls the embed endpoints with the publishable key and no credentials', async () => {
    const fetch = mockFetch((url) => ({ body: { data: url.includes('checkout') ? { checkoutUrl: 'https://x', mode: 'redirect' } : [] } }));
    const client = createCrosslyClient({ pk: PK, api: `${API}/` });
    await client.catalog({ limit: 24 });
    await client.priceIndex('crossly-50');
    await client.priceMark('var_1:nm:psa10', { range: '3m' });
    await client.checkout({ items: [{ listingId: 'lst_1' }], returnUrl: 'https://shop.example/thanks' });

    expect(fetch.mock.calls.map((c) => c[0])).toEqual([
      `${API}/embed/v1/catalog?limit=24`,
      `${API}/embed/v1/vault/index/crossly-50?range=1y`,
      `${API}/embed/v1/vault/mark?bookKey=var_1%3Anm%3Apsa10&range=3m`,
      `${API}/embed/v1/checkout`,
    ]);
    for (const [, init] of fetch.mock.calls) {
      expect(init.headers['x-crossly-key']).toBe(PK);
      expect(init.credentials).toBe('omit');
    }
    const post = fetch.mock.calls[3][1];
    expect(post.method).toBe('POST');
    expect(post.headers['content-type']).toBe('application/json');
    expect(JSON.parse(post.body)).toEqual({
      items: [{ listingId: 'lst_1', quantity: 1 }],
      returnUrl: 'https://shop.example/thanks',
    });
  });

  it('throws CrosslyApiError from the error envelope', async () => {
    mockFetch(() => ({ status: 403, body: { error: { code: 'forbidden', message: 'This key is not allowed.' } } }));
    const err = await createCrosslyClient({ pk: PK, api: API }).catalog().catch((e: unknown) => e);
    expect(err).toBeInstanceOf(CrosslyApiError);
    expect(err).toMatchObject({ status: 403, code: 'forbidden', message: 'This key is not allowed.' });
  });

  it('formats like the embed', () => {
    expect(formatPrice(4599, 'USD', 'en-US')).toBe('$45.99');
    expect(formatMove(431)).toBe('+4.31%');
    expect(formatMove(-5)).toBe('-0.05%');
    expect(formatMove(null)).toBe('');
  });
});

describe('<CatalogGrid>', () => {
  it('renders listings with price or "Sold" and reports them', async () => {
    mockFetch(() => ({ body: { data: [LISTING, SOLD] } }));
    const onLoaded = jest.fn();
    await render(
      <CrosslyProvider pk={PK} api={API}>
        <CatalogGrid limit={2} onLoaded={onLoaded} />
      </CrosslyProvider>,
    );
    expect(await screen.findByText("Levi's 501")).toBeTruthy();
    expect(screen.getByText('$45.99')).toBeTruthy();
    expect(screen.getByText('Sold')).toBeTruthy();
    expect(screen.getAllByText("Levi's · 32 · good")).toHaveLength(2);
    expect(onLoaded).toHaveBeenCalledWith({ listings: [LISTING, SOLD] });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe(`${API}/embed/v1/catalog?limit=2`);
  });

  it('shows the empty state and does not report loaded', async () => {
    mockFetch(() => ({ body: { data: [] } }));
    const onLoaded = jest.fn();
    await render(<CatalogGrid pk={PK} api={API} onLoaded={onLoaded} />);
    expect(await screen.findByText('Nothing listed right now.')).toBeTruthy();
    expect(onLoaded).not.toHaveBeenCalled();
  });

  it('shows and reports the API error', async () => {
    mockFetch(() => ({ status: 401, body: { error: { code: 'unauthorized', message: 'A valid Crossly publishable key is required.' } } }));
    const onError = jest.fn();
    await render(<CatalogGrid pk={PK} api={API} onError={onError} />);
    expect(await screen.findByText('A valid Crossly publishable key is required.')).toBeTruthy();
    expect(onError).toHaveBeenCalledWith({ message: 'A valid Crossly publishable key is required.' });
  });

  it('says so when there is no key, without a request', async () => {
    mockFetch(() => ({ body: { data: [] } }));
    await render(<CatalogGrid />);
    expect(await screen.findByText(/Missing pk/)).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('can render buy buttons in available cards only', async () => {
    mockFetch(() => ({ body: { data: [LISTING, SOLD] } }));
    await render(<CatalogGrid pk={PK} api={API} showBuyButtons />);
    await screen.findByText("Levi's 501");
    expect(screen.getAllByText('Buy now')).toHaveLength(1);
  });
});

describe('<BuyButton>', () => {
  const checkoutUrl = 'https://crossly.net/checkout?item=lst_1%3A2&src=embed';

  it('starts the checkout and opens the hosted URL', async () => {
    mockFetch(() => ({ body: { data: { checkoutUrl, mode: 'redirect' } } }));
    const openUrl = jest.fn();
    const onCheckout = jest.fn();
    await render(<BuyButton pk={PK} api={API} listing="lst_1" quantity={2} label="Get it" openUrl={openUrl} onCheckout={onCheckout} />);
    await fireEvent.press(screen.getByText('Get it'));
    await waitFor(() => expect(openUrl).toHaveBeenCalledWith(checkoutUrl));
    expect(onCheckout.mock.calls[0][0]).toEqual({ checkoutUrl });
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ items: [{ listingId: 'lst_1', quantity: 2 }] });
  });

  it('honours preventDefault()', async () => {
    mockFetch(() => ({ body: { data: { checkoutUrl, mode: 'redirect' } } }));
    const openUrl = jest.fn();
    const onCheckout = jest.fn((_d, e: { preventDefault(): void }) => e.preventDefault());
    await render(<BuyButton pk={PK} api={API} listing="lst_1" openUrl={openUrl} onCheckout={onCheckout} />);
    await fireEvent.press(screen.getByText('Buy now'));
    await waitFor(() => expect(onCheckout).toHaveBeenCalledTimes(1));
    expect(openUrl).not.toHaveBeenCalled();
  });

  it('reports a failed checkout', async () => {
    mockFetch(() => ({ status: 404, body: { error: { code: 'not_found', message: 'Not available: lst_1.' } } }));
    const onError = jest.fn();
    const openUrl = jest.fn();
    await render(<BuyButton pk={PK} api={API} listing="lst_1" openUrl={openUrl} onError={onError} />);
    await fireEvent.press(screen.getByText('Buy now'));
    await waitFor(() => expect(onError).toHaveBeenCalledWith({ message: 'Not available: lst_1.' }));
    expect(openUrl).not.toHaveBeenCalled();
    expect(screen.getByText('Buy now')).toBeTruthy();
  });

  it('is disabled without a key', async () => {
    mockFetch(() => ({ body: {} }));
    await render(<BuyButton listing="lst_1" />);
    await fireEvent.press(screen.getByText('Buy now'));
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('<PriceIndex> and <PriceMark>', () => {
  it('renders an index like <crossly-index>', async () => {
    mockFetch(() => ({
      body: {
        data: {
          slug: 'crossly-50', name: 'Crossly 50', level: 104.2, changeBps: 431, points: [],
          quality: 'A', n: 50, asOf: '2026-11-26', insufficient: false, href: 'https://crossly.net/vault/index/crossly-50',
        },
      },
    }));
    const openUrl = jest.fn();
    await render(<PriceIndex pk={PK} api={API} slug="crossly-50" openUrl={openUrl} />);
    expect(await screen.findByText('104.20')).toBeTruthy();
    expect(screen.getByText('+4.31%')).toBeTruthy();
    expect(screen.getByText(/Quality A · n 50 markets · as of 2026-11-26/)).toBeTruthy();
    await fireEvent.press(screen.getByText('Data: Crossly'));
    expect(openUrl).toHaveBeenCalledWith('https://crossly.net/vault/index/crossly-50');
  });

  it('renders "No market yet" for a thin mark', async () => {
    mockFetch(() => ({
      body: {
        data: {
          bookKey: 'v:nm:10', name: null, label: null, imageUrl: null,
          mark: { cents: null, quality: 'none', asOf: null }, trades30d: 1, insufficient: true, points: [],
          href: 'https://crossly.net/vault',
        },
      },
    }));
    await render(<PriceMark pk={PK} api={API} bookKey="v:nm:10" />);
    expect(await screen.findByText('No market yet')).toBeTruthy();
    expect(screen.getByText('Vault market')).toBeTruthy();
    expect(screen.getByText(/n 1 trade \(30 d\)/)).toBeTruthy();
    expect(fetchMock.mock.calls[0][0]).toBe(`${API}/embed/v1/vault/mark?bookKey=v%3Anm%3A10&range=1y`);
  });
});
