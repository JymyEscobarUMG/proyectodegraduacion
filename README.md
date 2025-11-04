# cefeco-json-finapp

MVP de gestión financiera/contable con persistencia en archivos JSON.

## Requisitos
- Node.js 20+
- PNPM o NPM

## Pasos para correr
```bash
pnpm install   # o npm install
pnpm dev       # o npm run dev
```

## Estructura
```
/data                  # JSON seeds y persistencia
/src/lib/jsondb.ts     # IO JSON seguro (backup + lockfile)
/src/app/api/*         # API REST
/src/app/*             # Páginas
/styles/globals.css    # Tailwind
```
