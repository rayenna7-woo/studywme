// The whole API as one Vercel function. vercel.json sends every /api/* request
// here; the same routes run locally through server/index.ts.
import type { IncomingMessage, ServerResponse } from 'node:http'
import { handleApi } from '../server/app.ts'

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const url = new URL(req.url ?? '/', 'http://local')
  // vercel.json passes the original path along in case the rewrite changes req.url.
  const original = url.searchParams.get('__path')
  const path = url.pathname.startsWith('/api/') ? url.pathname : original !== null ? `/api/${original}` : url.pathname
  await handleApi(req, res, path)
}
