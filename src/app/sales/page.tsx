'use client'

import { Suspense } from 'react'
import CategoryPage from '@/components/pages/CategoryPage'

export default function Sales() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <CategoryPage category="Sales" />
    </Suspense>
  )
} 