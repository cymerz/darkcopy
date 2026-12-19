import http from 'node:http';
import { once } from 'node:events';
import handler from '../pages/api/[...path]';

it('closes the upstream request when a client disconnects mid-upload', async () => {
  const backend = http.createServer();
  const proxy = http.createServer(handler);
  const previousBackend = process.env.BACKEND_URL;
  const port = (server: http.Server) => (server.address() as { port: number }).port;
  try {
    await Promise.all([backend, proxy].map(async (server) => {
      server.listen(0, '127.0.0.1');
      await once(server, 'listening');
    }));
    process.env.BACKEND_URL = `http://127.0.0.1:${port(backend)}`;
    const upstreamRequest = once(backend, 'request') as Promise<[http.IncomingMessage]>;
    const client = http.request(`http://127.0.0.1:${port(proxy)}/api/upload`, {
      method: 'POST', headers: { 'Content-Length': 1024 },
    });
    client.on('error', () => {});
    client.write('partial upload');
    const [upstream] = await upstreamRequest;
    await once(upstream, 'data');
    const timer = AbortSignal.timeout(700);
    const closed = once(upstream, 'aborted', { signal: timer });
    upstream.on('error', () => {});
    client.destroy();
    await closed;
    expect(upstream.complete).toBe(false);
  } finally {
    if (previousBackend === undefined) delete process.env.BACKEND_URL;
    else process.env.BACKEND_URL = previousBackend;
    await Promise.all([proxy, backend].map((server) => new Promise<void>((resolve) => {
      server.close(() => resolve());
      server.closeAllConnections();
    })));
  }
});