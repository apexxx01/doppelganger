import { afterEach } from 'vitest'
import { cleanup } from '@testing-library/react'
import axe from 'axe-core'

axe.configure({ allowedOrigins: ['<unsafe_all_origins>'] })

// vitest runs with globals: false, so Testing Library cannot register its own cleanup
afterEach(() => {
  cleanup()
})
