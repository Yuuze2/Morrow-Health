import { defineConfig } from 'eslint/config'
import nextVitals from 'eslint-config-next/core-web-vitals'
import nextTs from 'eslint-config-next/typescript'

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  { rules: { '@typescript-eslint/no-explicit-any': 'error' } },
  { ignores: ['tmp/**', 'output/**', '.next/**', 'next-env.d.ts', 'test-results/**', 'playwright-report/**'] },
])
