# VedooTV Web Player

A dedicated browser-based streaming experience for VedooTV, built as a separate product from the existing VedooTV Android and Android TV applications.

## Product direction

- VedooTV dark interface with the brand accent `#61E5FF`
- Live TV, movies and series browsing
- Responsive desktop, tablet and mobile layouts
- Keyboard and TV remote-friendly navigation
- Integrated HLS / MPEG-TS playback where browser codecs permit
- Secure account integration with the VedooTV SaaS backend (in progress)

## Development

Requirements: Node.js 22+ and pnpm 9+.

```powershell
corepack pnpm install
corepack pnpm dev
```

Frontend: http://localhost:5173
Development API: http://127.0.0.1:3001

## Build and quality checks

```powershell
corepack pnpm lint
corepack pnpm build
```

## Security notes

- Provider credentials must remain server-side and must never be placed in browser storage.
- The final customer experience will authenticate with VedooTV accounts; direct provider credential entry is only part of the inherited development scaffold and is not the intended production login flow.
- Keep `.env` and local session data out of Git.
- Do not expose the development API port publicly.

## Upstream attribution

This project currently adapts the MIT-licensed **Xtream Media Explorer** codebase by Ignacio Sanguina. See [LICENSE](./LICENSE) and [THIRD-PARTY-NOTICES.md](./THIRD-PARTY-NOTICES.md). The upstream copyright and license notice are retained.
