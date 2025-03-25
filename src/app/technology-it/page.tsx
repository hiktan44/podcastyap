'use client'

import { Suspense } from 'react'
import CategoryPage from '@/components/pages/CategoryPage'

export default function TechnologyIT() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <CategoryPage category="Technology & IT" />
    </Suspense>
  )
} 