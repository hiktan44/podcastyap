'use client'

import React, { createContext, useContext, useState, ReactNode } from 'react'
import type { PodcastAudioRun } from '@/lib/wav'

export interface HostPersonality {
  gender: 'male' | 'female'
  description: string
}

export interface VoiceSelection {
  maleVoiceId: string
  femaleVoiceId: string
}

export interface VoiceSettings {
  speed: number
  pitch: number
  emphasis: number
}

export interface ContentSource {
  type: 'file' | 'url' | 'text'
  files?: FileList | null
  url?: string
  text?: string
}

export interface AIModel {
  id: string
  name: string
}

export interface PodcastState {
  step: number
  duration: number
  hostPersonalities: {
    male: string
    female: string
  }
  voices: {
    maleVoiceId: string
    femaleVoiceId: string
  }
  voiceSettings: VoiceSettings
  contentSource: ContentSource
  aiModel: string
  podcastText?: string
  podcastAudioUrl?: string
  podcastAudioRuns?: PodcastAudioRun[]
  podcastAudioText?: string
}

interface PodcastContextType {
  state: PodcastState
  setStep: (step: number) => void
  setDuration: (duration: number) => void
  setHostPersonalities: (hostPersonalities: { male: string; female: string }) => void
  setVoices: (voices: { maleVoiceId: string; femaleVoiceId: string }) => void
  setVoiceSettings: (settings: VoiceSettings) => void
  setContentSource: (contentSource: ContentSource) => void
  setAIModel: (modelId: string) => void
  setPodcastText: (text: string) => void
  setPodcastAudioUrl: (url: string, runs?: PodcastAudioRun[]) => void
  resetState: () => void
}

const defaultState: PodcastState = {
  step: 1,
  duration: 10,
  hostPersonalities: {
    male: '30 yıllık teknoloji gazetecisi, derin teknoloji bilgisi ve analitik bakış açısı',
    female: 'Yenilikçi teknoloji yorumcusu, güncel trendler konusunda uzman'
  },
  voices: {
    maleVoiceId: '',
    femaleVoiceId: ''
  },
  voiceSettings: {
    speed: 1.0,
    pitch: 0,
    emphasis: 1.0
  },
  contentSource: {
    type: 'text',
    text: ''
  },
  aiModel: 'gemini',
}

export const PodcastContext = createContext<PodcastContextType | undefined>(undefined)

export function PodcastProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<PodcastState>({ ...defaultState })

  const setStep = (step: number) => {
    setState(prev => ({ ...prev, step }))
  }

  const setDuration = (duration: number) => {
    console.log('Hedef süre ayarlandı:', duration, 'dakika');
    setState(prev => ({ ...prev, duration }))
  }

  const setHostPersonalities = (hostPersonalities: { male: string; female: string }) => {
    setState(prev => ({ ...prev, hostPersonalities }))
  }

  const setVoices = (voices: { maleVoiceId: string; femaleVoiceId: string }) => {
    console.log('Sesler ayarlandı:', voices);
    setState(prev => ({ ...prev, voices }))
  }

  const setVoiceSettings = (voiceSettings: VoiceSettings) => {
    console.log('Ses ayarları güncellendi:', voiceSettings);
    setState(prev => ({ ...prev, voiceSettings }))
  }

  const setContentSource = (contentSource: ContentSource) => {
    setState(prev => ({ ...prev, contentSource }))
  }

  const setAIModel = (aiModel: string) => {
    setState(prev => ({ ...prev, aiModel }))
  }

  const setPodcastText = (podcastText: string) => {
    setState(prev => ({ ...prev, podcastText }))
  }

  const setPodcastAudioUrl = (podcastAudioUrl: string, podcastAudioRuns?: PodcastAudioRun[]) => {
    console.log('Podcast ses URL\'i ayarlandı:', podcastAudioUrl);
    setState(prev => ({ ...prev, podcastAudioUrl, podcastAudioRuns, podcastAudioText: prev.podcastText }))
  }

  const resetState = () => {
    setState({ ...defaultState })
  }

  return (
    <PodcastContext.Provider
      value={{
        state,
        setStep,
        setDuration,
        setHostPersonalities,
        setVoices,
        setVoiceSettings,
        setContentSource,
        setAIModel,
        setPodcastText,
        setPodcastAudioUrl,
        resetState
      }}
    >
      {children}
    </PodcastContext.Provider>
  )
}

export function usePodcastContext() {
  const context = useContext(PodcastContext)
  
  if (context === undefined) {
    throw new Error('usePodcastContext must be used within a PodcastProvider')
  }
  
  return context
} 