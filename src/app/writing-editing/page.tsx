'use client'

import { Suspense } from 'react'
import CategoryPage from '@/components/pages/CategoryPage'

export default function WritingEditing() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <CategoryPage category="Writing & Editing" />
    </Suspense>
  )
} 