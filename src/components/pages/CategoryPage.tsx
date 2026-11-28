'use client'

import { Suspense } from 'react'
import ProductCard from '@/components/features/ProductCard'
import { products } from '@/data/products'
import { useSearchParams } from 'next/navigation'

interface CategoryPageProps {
  category: string
}

function CategoryPageContent({ category }: CategoryPageProps) {
  const searchParams = useSearchParams()
  const searchQuery = searchParams.get('query')?.toLowerCase() || ''
  const selectedTags = searchParams.get('tags')?.split(',').filter(Boolean) || []
  const minRating = Number(searchParams.get('rating')) || 0

  // First filter by category
  const categoryFilteredProducts = category === 'Featured' || category === 'All Tools'
    ? products 
    : products.filter(product => product.categories.includes(category))

  // Then apply all filters (search, tags, rating)
  const filteredProducts = categoryFilteredProducts.filter(product => {
    // Search query filter
    const matchesSearch = !searchQuery || 
      product.name.toLowerCase().includes(searchQuery) ||
      product.description.toLowerCase().includes(searchQuery) ||
      product.tags.some(tag => tag.toLowerCase().includes(searchQuery))

    // Tags filter
    const matchesTags = selectedTags.length === 0 ||
      selectedTags.every(tag => product.tags.includes(tag))

    // Rating filter
    const matchesRating = product.rating >= minRating

    return matchesSearch && matchesTags && matchesRating
  })

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-foreground mb-2">{category}</h1>
        <p className="text-gray-400">
          {category === 'Featured' 
            ? 'Discover our top-rated AI tools and solutions'
            : category === 'All Tools'
            ? 'Browse our complete collection of AI tools and solutions'
            : `Explore our ${category.toLowerCase()} tools and solutions`}
        </p>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredProducts.map((product) => (
          <ProductCard
            key={product.name}
            {...product}
          />
        ))}
      </div>

      {filteredProducts.length === 0 && (
        <div className="text-center py-8">
          <p className="text-gray-400">No tools found matching your search criteria.</p>
        </div>
      )}
    </div>
  )
}

function LoadingState() {
  return (
    <div>
      <div className="mb-8">
        <div className="h-8 w-48 bg-gray-800 animate-pulse rounded mb-2"></div>
        <div className="h-4 w-96 bg-gray-800 animate-pulse rounded"></div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {[...Array(6)].map((_, i) => (
          <div key={i} className="bg-secondary border border-border rounded-lg p-4 h-48 animate-pulse">
            <div className="flex items-start gap-4 mb-4">
              <div className="w-[60px] h-[60px] bg-gray-800 rounded-lg"></div>
              <div className="flex-1">
                <div className="h-6 w-3/4 bg-gray-800 rounded mb-2"></div>
                <div className="h-4 w-1/2 bg-gray-800 rounded"></div>
              </div>
            </div>
            <div className="h-4 w-full bg-gray-800 rounded mb-4"></div>
            <div className="flex gap-2">
              <div className="h-6 w-20 bg-gray-800 rounded"></div>
              <div className="h-6 w-20 bg-gray-800 rounded"></div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export default function CategoryPage(props: CategoryPageProps) {
  return (
    <Suspense fallback={<LoadingState />}>
      <CategoryPageContent {...props} />
    </Suspense>
  )
} 