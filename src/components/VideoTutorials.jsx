import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  Play,
  ExternalLink,
  X,
  Youtube,
  Film,
  PictureInPicture2,
  Maximize2
} from 'lucide-react';
import { fetchRecipeVideosApi } from '../lib/api';

function formatDuration(seconds) {
  if (typeof seconds !== 'number' || seconds <= 0) return null;
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export default function VideoTutorials({ recipeTitle }) {
  const [source, setSource] = useState('youtube');
  const [videos, setVideos] = useState([]);
  const [mode, setMode] = useState('embed');
  const [youtubeConfigured, setYoutubeConfigured] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [activeVideoId, setActiveVideoId] = useState(null);
  const [isPip, setIsPip] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  const prevTitleRef = useRef(recipeTitle);

  useEffect(() => {
    if (!recipeTitle) return;
    if (prevTitleRef.current !== recipeTitle && source !== 'youtube') {
      setSource('youtube');
      return;
    }
    prevTitleRef.current = recipeTitle;

    const controller = new AbortController();
    setLoading(true);
    setError(false);
    setActiveVideoId(null);
    setIsPip(false);

    fetchRecipeVideosApi(recipeTitle, source, controller.signal)
      .then((res) => {
        setVideos(Array.isArray(res.videos) ? res.videos : []);
        setMode(res.mode || 'embed');
        setYoutubeConfigured(res.youtubeEmbedConfigured !== false);
      })
      .catch((err) => {
        if (err.name === 'AbortError') return;
        setVideos([]);
        setError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [recipeTitle, source, retryKey]);

  useEffect(() => {
    if (!activeVideoId) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setActiveVideoId(null);
        setIsPip(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeVideoId]);

  if (!recipeTitle) {
    return null;
  }

  const alternateSource = source === 'youtube' ? 'dailymotion' : 'youtube';
  const alternateLabel = alternateSource === 'youtube' ? 'YouTube' : 'Dailymotion';
  const activeVideo = videos.find((v) => v.id === activeVideoId && v.embedUrl);

  const closePlayer = () => {
    setActiveVideoId(null);
    setIsPip(false);
  };

  const playerNode = activeVideo ? (
    <div className={`video-player-wrapper ${isPip ? 'pip-mode' : ''}`}>
      <div className="video-player-bar">
        <span className="video-player-title">{activeVideo.title}</span>
        <div className="video-player-actions">
          <button
            type="button"
            className={`video-pip-btn ${isPip ? 'active' : ''}`}
            onClick={() => setIsPip((prev) => !prev)}
            aria-label={isPip ? 'Exit mini PiP mode' : 'Play in mini PiP mode'}
            title={isPip ? 'Back inline' : 'Mini PiP mode'}
          >
            {isPip ? <Maximize2 size={13} /> : <PictureInPicture2 size={13} />}
            <span>{isPip ? 'Inline' : 'PiP'}</span>
          </button>
          <a
            href={activeVideo.url}
            target="_blank"
            rel="noopener noreferrer"
            className="video-external-link"
            title={`Open on ${activeVideo.platform}`}
          >
            <span>{isPip ? 'Open' : `Watch on ${activeVideo.platform}`}</span>
            <ExternalLink size={12} />
          </a>
          <button
            type="button"
            className="video-close-btn"
            onClick={closePlayer}
            aria-label="Close video player"
            title="Close player"
          >
            <X size={15} />
          </button>
        </div>
      </div>
      <div className="video-iframe-container">
        <iframe
          src={activeVideo.embedUrl}
          title={activeVideo.title}
          allow="autoplay; fullscreen; picture-in-picture"
          allowFullScreen
        />
      </div>
    </div>
  ) : null;

  return (
    <section className="video-tutorials-section" aria-label="Recipe video tutorials">
      <div className="section-header video-section-header">
        <div className="video-header-title">
          <Film size={18} className="video-header-icon" />
          <h3 className="section-title">Video Tutorials</h3>
        </div>

        <div className="video-header-controls">
          <div className="video-source-switcher" role="group" aria-label="Video platform">
            <button
              type="button"
              className={`video-source-btn ${source === 'youtube' ? 'active' : ''}`}
              onClick={() => setSource('youtube')}
            >
              <Youtube size={13} />
              <span>YouTube</span>
            </button>
            <button
              type="button"
              className={`video-source-btn ${source === 'dailymotion' ? 'active' : ''}`}
              onClick={() => setSource('dailymotion')}
            >
              <Film size={13} />
              <span>Dailymotion</span>
            </button>
          </div>

          <span className="checklist-progress">
            {loading ? 'Searching...' : error ? 'Unavailable' : `${videos.length} videos`}
          </span>
        </div>
      </div>

      {!loading && !error && source === 'youtube' && mode === 'search' && !youtubeConfigured && (
        <div className="video-hint-banner">
          <span>
            YouTube links open directly on YouTube. Add <code>YOUTUBE_API_KEY</code> in{' '}
            <code>server/.env</code> for inline &amp; PiP playback, or switch to{' '}
            <button
              type="button"
              className="video-inline-switch"
              onClick={() => setSource('dailymotion')}
            >
              Dailymotion
            </button>
            .
          </span>
        </div>
      )}

      {loading ? (
        <div className="video-grid">
          {[1, 2, 3].map((slot) => (
            <div key={slot} className="video-skeleton-card">
              <div className="skeleton video-skeleton-thumb" />
              <div className="skeleton video-skeleton-line" />
              <div className="skeleton video-skeleton-line short" />
            </div>
          ))}
        </div>
      ) : error || videos.length === 0 ? (
        <div className="video-hint-banner">
          <span>
            {error
              ? `Unable to load ${source === 'youtube' ? 'YouTube' : 'Dailymotion'} tutorials right now.`
              : `No tutorials found on ${source === 'youtube' ? 'YouTube' : 'Dailymotion'}.`}{' '}
            <button
              type="button"
              className="video-inline-switch"
              onClick={() => setRetryKey((k) => k + 1)}
            >
              Try again
            </button>{' '}
            or switch to{' '}
            <button
              type="button"
              className="video-inline-switch"
              onClick={() => setSource(alternateSource)}
            >
              {alternateLabel}
            </button>
            .
          </span>
        </div>
      ) : (
        <>
          {playerNode && (isPip ? createPortal(playerNode, document.body) : playerNode)}

          <div className="video-grid">
            {videos.map((video) => {
              const isPlaying = activeVideo?.id === video.id;
              const durationText = formatDuration(video.durationSeconds);

              const cardMedia = (
                <div className="video-thumb-wrapper">
                  {video.thumbnail ? (
                    <img
                      src={video.thumbnail}
                      alt={video.title}
                      className="video-thumb-img"
                      loading="lazy"
                    />
                  ) : (
                    <div className="video-thumb-placeholder">
                      {video.platform.includes('YouTube') ? (
                        <Youtube size={28} className="video-placeholder-icon" />
                      ) : (
                        <Film size={24} className="video-placeholder-icon" />
                      )}
                    </div>
                  )}
                  {(video.thumbnail || video.embedUrl) && (
                    <span className="video-play-overlay" aria-hidden="true">
                      <Play size={18} fill="currentColor" />
                    </span>
                  )}
                  {durationText && (
                    <span className="video-duration-badge">{durationText}</span>
                  )}
                </div>
              );

              if (!video.embedUrl) {
                return (
                  <a
                    key={video.id}
                    href={video.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="video-card video-card-link"
                  >
                    {cardMedia}
                    <div className="video-card-body">
                      <p className="video-card-title">{video.title}</p>
                      <span className="video-card-channel">
                        {video.channel} <ExternalLink size={11} />
                      </span>
                    </div>
                  </a>
                );
              }

              return (
                <button
                  key={video.id}
                  type="button"
                  className={`video-card ${isPlaying ? 'active' : ''}`}
                  onClick={() => {
                    if (isPlaying) {
                      closePlayer();
                    } else {
                      setActiveVideoId(video.id);
                    }
                  }}
                >
                  {cardMedia}
                  <div className="video-card-body">
                    <p className="video-card-title">{video.title}</p>
                    <span className="video-card-channel">{video.channel}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
