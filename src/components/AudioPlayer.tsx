'use client'

import React, { useState, useRef, useEffect } from 'react';
import { Play, Pause, SkipBack, SkipForward, Volume2, VolumeX } from 'lucide-react';

interface AudioPlayerProps {
  src: string;
  title?: string;
}

export function AudioPlayer({ src, title }: AudioPlayerProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const audioRef = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    // Ses URL'i değiştiğinde yeni ses yükle
    setIsLoading(true);
    setHasError(false);
    setErrorMessage('');
    setIsPlaying(false);
    setProgress(0);
    setCurrentTime(0);
    setDuration(0);
    
    const audio = audioRef.current;
    if (!audio) return;

    const handleLoadedData = () => {
      setDuration(audio.duration);
      setIsLoading(false);
    };

    const handleTimeUpdate = () => {
      setCurrentTime(audio.currentTime);
      setProgress((audio.currentTime / audio.duration) * 100);
    };

    const handleEnded = () => {
      setIsPlaying(false);
      setProgress(0);
      setCurrentTime(0);
      audio.currentTime = 0;
    };
    
    const handleError = (e: ErrorEvent) => {
      console.error('Ses dosyası yükleme hatası:', e);
      setHasError(true);
      setIsLoading(false);
      setErrorMessage('Ses dosyası yüklenemedi. Lütfen daha sonra tekrar deneyin.');
    };

    audio.addEventListener('loadeddata', handleLoadedData);
    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('ended', handleEnded);
    audio.addEventListener('error', handleError as EventListener);

    return () => {
      audio.removeEventListener('loadeddata', handleLoadedData);
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('ended', handleEnded);
      audio.removeEventListener('error', handleError as EventListener);
    };
  }, [src]);

  const togglePlay = () => {
    if (hasError) return;
    
    const audio = audioRef.current;
    if (!audio) return;

    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      audio.play().catch(e => {
        console.error('Ses dosyası oynatma hatası:', e);
        setHasError(true);
        setErrorMessage('Ses dosyası oynatılamadı. Tarayıcınız bu ses formatını desteklemiyor olabilir.');
      });
      setIsPlaying(true);
    }
  };

  const toggleMute = () => {
    const audio = audioRef.current;
    if (!audio) return;

    audio.muted = !audio.muted;
    setIsMuted(audio.muted);
  };

  const handleProgressChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (hasError) return;
    
    const audio = audioRef.current;
    if (!audio) return;

    const value = parseFloat(e.target.value);
    audio.currentTime = (value / 100) * audio.duration;
  };
  
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };
  
  const skipForward = () => {
    if (hasError) return;
    
    const audio = audioRef.current;
    if (!audio) return;
    
    audio.currentTime = Math.min(audio.currentTime + 10, audio.duration);
  };
  
  const skipBackward = () => {
    if (hasError) return;
    
    const audio = audioRef.current;
    if (!audio) return;
    
    audio.currentTime = Math.max(audio.currentTime - 10, 0);
  };

  return (
    <div className="bg-black/30 rounded-lg p-4">
      <audio ref={audioRef} src={src} preload="metadata" />
      
      {title && <h3 className="text-lg font-medium mb-2">{title}</h3>}
      
      {isLoading ? (
        <div className="flex justify-center items-center py-4">
          <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-primary"></div>
          <span className="ml-2 text-sm text-gray-400">Yükleniyor...</span>
        </div>
      ) : hasError ? (
        <div className="bg-red-500/10 border border-red-400 rounded p-3 my-2 text-center">
          <p className="text-red-400 text-sm">{errorMessage}</p>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-center gap-4 mb-3">
            <button 
              onClick={skipBackward}
              className="text-gray-400 hover:text-primary transition-colors"
            >
              <SkipBack size={20} />
            </button>
            
            <button 
              onClick={togglePlay}
              className="bg-primary rounded-full w-12 h-12 flex items-center justify-center text-primary-foreground hover:bg-primary/90 transition-colors"
            >
              {isPlaying ? <Pause size={20} /> : <Play size={20} />}
            </button>
            
            <button 
              onClick={skipForward}
              className="text-gray-400 hover:text-primary transition-colors"
            >
              <SkipForward size={20} />
            </button>
            
            <button 
              onClick={toggleMute}
              className="text-gray-400 hover:text-primary transition-colors"
            >
              {isMuted ? <VolumeX size={20} /> : <Volume2 size={20} />}
            </button>
          </div>
          
          <div className="flex items-center gap-3">
            <span className="text-xs text-gray-400 w-10 text-right">{formatTime(currentTime)}</span>
            <input
              type="range"
              min={0}
              max={100}
              value={progress}
              onChange={handleProgressChange}
              className="flex-1 accent-primary h-2 bg-gray-800 rounded-full overflow-hidden cursor-pointer"
            />
            <span className="text-xs text-gray-400 w-10">{formatTime(duration)}</span>
          </div>
        </>
      )}
    </div>
  );
} 