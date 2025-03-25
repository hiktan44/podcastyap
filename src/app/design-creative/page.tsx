'use client'

import { Suspense } from 'react'
import CategoryPage from '@/components/pages/CategoryPage'

export default function DesignCreative() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <CategoryPage category="Design & Creative" />
    </Suspense>
  )
} 