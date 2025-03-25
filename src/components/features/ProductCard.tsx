'use client'

import Image from 'next/image'
import { Star, Bookmark } from 'lucide-react'

interface ProductCardProps {
  name: string
  description: string
  image: string
  rating: number
  reviews: number
  bookmarks: number
  tags: string[]
  link: string
}

export default function ProductCard({
  name,
  description,
  image,
  rating,
  reviews,
  bookmarks,
  tags,
  link
}: ProductCardProps) {
  return (
    <div className="bg-white border border-[#E5E5E5] rounded-lg p-4 hover:shadow-lg transition-shadow">
      <div className="flex items-start gap-4">
        <Image
          src={image}
          alt={name}
          width={60}
          height={60}
          className="rounded-lg"
        />
        <div className="flex-1">
          <h3 className="text-lg font-semibold text-black">{name}</h3>
          <div className="flex items-center gap-2 mt-1">
            <div className="flex items-center">
              {[...Array(5)].map((_, i) => (
                <Star
                  key={i}
                  className={`w-4 h-4 ${
                    i < rating ? 'fill-[#FFD700] text-[#FFD700]' : 'text-gray-300'
                  }`}
                />
              ))}
            </div>
            <span className="text-sm text-gray-600">({reviews})</span>
          </div>
        </div>
        <button className="flex items-center gap-1 text-gray-600 hover:text-black">
          <Bookmark className="w-4 h-4" />
          <span className="text-sm">{bookmarks}</span>
        </button>
      </div>
      
      <p className="mt-3 text-sm text-gray-600">{description}</p>
      
      <div className="flex flex-wrap gap-2 mt-3">
        {tags.map((tag) => (
          <span
            key={tag}
            className="px-2 py-1 text-xs text-[#0066FF] bg-blue-50 rounded-full"
          >
            {tag}
          </span>
        ))}
      </div>
      
      <div className="flex gap-3 mt-4">
        <a 
          href={link}
          target="_blank"
          rel="noopener noreferrer"
          className="flex-1"
        >
          <button className="w-full px-4 py-2 text-sm font-medium text-white bg-black rounded-lg hover:bg-gray-800">
            Visit
          </button>
        </a>
        <button className="flex-1 px-4 py-2 text-sm font-medium text-black bg-white border border-[#E5E5E5] rounded-lg hover:bg-gray-50">
          Get Deal
        </button>
      </div>
    </div>
  )
} 