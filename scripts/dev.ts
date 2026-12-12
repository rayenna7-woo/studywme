// Runs the API server and the Vite dev server together: `npm run dev`.
import { spawn, type ChildProcess } from 'node:child_process'

const children: ChildProcess[] = [
  spawn(process.execPath, ['--env-file-if-exists=.env', '--watch-path=server', 'server/index.ts'], { stdio: 'inherit' }),
  spawn('npx vite', { stdio: 'inherit', shell: true }),
]

function stopAll(code = 0): void {
  for (const child of children) if (child.exitCode === null) child.kill()
  process.exit(code)
}

for (const child of children) child.on('exit', (code) => stopAll(code ?? 0))
process.on('SIGINT', () => stopAll())
process.on('SIGTERM', () => stopAll())
