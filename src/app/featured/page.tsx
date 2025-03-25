'use client'

import { Suspense } from 'react'
import CategoryPage from '@/components/pages/CategoryPage'

export default function Featured() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <CategoryPage category="Featured" />
    </Suspense>
  )
} 