import { useState, useCallback, useEffect } from 'react';
import { Search, Play, ExternalLink, Clock, Eye, AlertCircle, Video } from 'lucide-react';
import { edvantaAPI } from '../../lib/api';
import { PageHeader } from '../../components/ui/PageHeader';
import { Button } from '../../components/ui/button';

const VisualContent = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [selectedVideo, setSelectedVideo] = useState(null);
  const [hasSearched, setHasSearched] = useState(false);

  // Network connectivity state
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Close video modal on Escape key or when going offline
  useEffect(() => {
    if (!isOnline) {
      setSelectedVideo(null);
    }
  }, [isOnline]);

  useEffect(() => {
    if (!selectedVideo) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setSelectedVideo(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedVideo]);

  const searchVideos = useCallback(async (overrideQuery) => {
    const queryToUse = typeof overrideQuery === 'string' ? overrideQuery : searchQuery;

    if (!navigator.onLine) {
      setError('Search is not available in offline mode.');
      setNotice('');
      setHasSearched(true);
      return;
    }

    if (!queryToUse.trim()) {
      setError('Please enter a search query');
      setNotice('');
      setHasSearched(true);
      return;
    }

    setLoading(true);
    setError('');
    setNotice('');
    setHasSearched(true);

    try {
      const response = await edvantaAPI.searchVideos(queryToUse);

      if (!response.success) {
        throw new Error(response.error?.message || response.error || 'Failed to search videos');
      }

      const items = response.data?.items || [];
      setVideos(items);
      if (response.data?.notice) {
        setNotice(response.data.notice);
      }
    } catch (err) {
      setError(err.message || 'Failed to search videos. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [searchQuery]);


  const formatViews = (views) => {
    if (!views) return '0';
    const num = parseInt(views);
    if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
    if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
    return num.toString();
  };

  const formatDuration = (duration) => {
    if (!duration) return '';
    const match = duration.match(/PT(\d+H)?(\d+M)?(\d+S)?/);
    if (!match) return '';

    const hours = match[1] ? parseInt(match[1].slice(0, -1)) : 0;
    const minutes = match[2] ? parseInt(match[2].slice(0, -1)) : 0;
    const seconds = match[3] ? parseInt(match[3].slice(0, -1)) : 0;

    if (hours > 0) {
      return `${hours}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    }
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter') {
      searchVideos();
    }
  };

  // Clear error and reset search state when search query changes
  const handleSearchQueryChange = (e) => {
    const value = e.target.value;
    setSearchQuery(value);

    // Clear error and reset search state when user starts typing
    if (error && value.trim()) {
      setError('');
      setHasSearched(false);
    }

    // If search query becomes empty, clear videos and reset to original state
    if (!value.trim()) {
      setVideos([]);
      setError('');
      setHasSearched(false);
    }
  };

  const openVideoInNewTab = (videoId) => {
    window.open(`https://www.youtube.com/watch?v=${videoId}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <PageHeader
        icon={Video}
        title="Visual Content Explorer"
        description="Search curated educational videos, lectures, and tutorials from YouTube"
      />

      {!isOnline && (
        <div className="p-4 bg-orange-50 border border-orange-200 rounded-xl text-orange-800 flex items-start gap-3 text-sm">
          <AlertCircle className="w-5 h-5 flex-shrink-0 text-orange-600 mt-0.5" aria-hidden="true" />
          <div>
            <span className="font-semibold block">Offline Mode</span>
            <span>YouTube Search and Video Playback require an active internet connection. Please reconnect to explore visual content.</span>
          </div>
        </div>
      )}

      {/* Search Section */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-soft p-4 sm:p-6">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1 relative min-w-0">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" aria-hidden="true" />
            <input
              type="text"
              aria-label="Search educational videos"
              value={searchQuery}
              onChange={handleSearchQueryChange}
              onKeyPress={handleKeyPress}
              placeholder={isOnline ? "Search for educational videos, tutorials, lectures..." : "YouTube search is unavailable offline"}
              disabled={!isOnline}
              className="w-full h-11 pl-11 pr-4 border border-gray-300 rounded-lg text-base sm:text-sm focus:ring-2 focus:ring-primary focus:border-primary outline-none disabled:bg-gray-100 disabled:cursor-not-allowed"
            />
          </div>
          <Button
            type="button"
            onClick={searchVideos}
            disabled={loading || !isOnline}
            className="w-full sm:w-auto h-11 px-6 gap-2"
          >
            {loading ? (
              <>
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" aria-hidden="true" />
                <span>Searching...</span>
              </>
            ) : (
              <>
                <Search className="w-4 h-4" aria-hidden="true" />
                <span>Search</span>
              </>
            )}
          </Button>
        </div>

        {error && (
          <div role="alert" className="mt-4 p-3.5 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
            {error}
          </div>
        )}

        {notice && !error && (
          <div className="mt-4 p-3 bg-primary-50 border border-primary-200 rounded-lg text-primary-800 text-xs sm:text-sm flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-primary-600 flex-shrink-0" aria-hidden="true" />
            <span>{notice}</span>
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-gray-500">Quick topics:</span>
          {['Python', 'React', 'Data Structures', 'Machine Learning', 'SQL'].map((topic) => (
            <button
              key={topic}
              type="button"
              onClick={() => {
                setSearchQuery(topic);
                if (isOnline) {
                  searchVideos(topic);
                }
              }}
              className="px-3 py-1.5 text-xs font-medium rounded-full bg-primary-50 text-primary-700 hover:bg-primary-100 border border-primary-200/80 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              {topic}
            </button>
          ))}
        </div>
      </div>

      {/* Video Grid */}
      {videos.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
          {videos.map((video) => (
            <div
              key={video.id.videoId}
              role="button"
              tabIndex={isOnline ? 0 : -1}
              aria-disabled={!isOnline}
              className={`bg-white rounded-xl border border-gray-200 shadow-soft overflow-hidden transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${isOnline ? 'hover:shadow-lg hover:-translate-y-0.5 cursor-pointer' : 'opacity-75 cursor-not-allowed'
                }`}
              onClick={() => {
                if (!isOnline) return;
                setSelectedVideo(video);
              }}
              onKeyDown={(e) => {
                if ((e.key === 'Enter' || e.key === ' ') && isOnline) {
                  e.preventDefault();
                  setSelectedVideo(video);
                }
              }}
            >
              {/* Thumbnail */}
              <div className="relative group bg-gray-100">
                <img
                  src={video.snippet?.thumbnails?.medium?.url || '/edvanta-logo.png'}
                  alt={video.snippet?.title || 'Educational video'}
                  className="w-full aspect-video object-cover"
                />
                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors duration-200 flex items-center justify-center">
                  <div className="w-12 h-12 rounded-full bg-white/90 text-primary-600 flex items-center justify-center shadow-lg opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                    <Play className="w-5 h-5 fill-current ml-0.5" aria-hidden="true" />
                  </div>
                </div>

                {/* Duration */}
                {video.contentDetails?.duration && (
                  <div className="absolute bottom-2 right-2 bg-black/75 text-white px-2 py-1 rounded text-xs font-medium flex items-center gap-1">
                    <Clock className="w-3 h-3" aria-hidden="true" />
                    {formatDuration(video.contentDetails.duration)}
                  </div>
                )}
              </div>

              {/* Content */}
              <div className="p-4">
                <h3 className="font-semibold text-gray-900 mb-1.5 line-clamp-2 text-sm sm:text-base break-words">
                  {video.snippet.title}
                </h3>
                <p className="text-gray-600 text-xs sm:text-sm mb-3 truncate">{video.snippet.channelTitle}</p>

                {/* Stats */}
                <div className="flex items-center justify-between gap-2 text-xs text-gray-500 pt-2 border-t border-gray-100">
                  <div className="flex items-center gap-1 min-w-0 truncate">
                    <Eye className="w-3.5 h-3.5 flex-shrink-0" aria-hidden="true" />
                    <span>{formatViews(video.statistics?.viewCount)} views</span>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!isOnline) return;
                      openVideoInNewTab(video.id.videoId);
                    }}
                    disabled={!isOnline}
                    className="text-primary-700 hover:text-primary-800 font-medium px-2 py-1.5 -my-1 rounded-md hover:bg-primary-50 flex items-center gap-1 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary flex-shrink-0"
                  >
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    Watch
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Empty State */}
      {!loading && videos.length === 0 && (!error || !hasSearched) && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-soft p-6 sm:p-12 text-center">
          <div className="text-primary-500 mb-4">
            <Video className="w-14 h-14 mx-auto" aria-hidden="true" />
          </div>
          <h2 className="text-xl sm:text-2xl font-semibold text-gray-800 mb-2">
            Discover Educational Content
          </h2>
          <p className="text-sm sm:text-base text-gray-600 max-w-md mx-auto">
            Search for educational videos, tutorials and learning content from YouTube
          </p>
        </div>
      )}

      {/* Video Modal */}
      {selectedVideo && (
        <div
          className="fixed inset-0 bg-black/75 backdrop-blur-xs flex items-center justify-center z-[200] p-3 sm:p-6"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedVideo(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="video-modal-title"
            className="bg-white max-w-4xl w-full max-h-[90dvh] flex flex-col overflow-hidden rounded-2xl shadow-2xl"
          >
            <div className="flex justify-between items-center gap-3 p-4 border-b bg-white flex-shrink-0">
              <h2 id="video-modal-title" className="text-sm sm:text-base font-bold text-gray-900 line-clamp-2 min-w-0 flex-1 break-words">
                {selectedVideo.snippet.title}
              </h2>
              <button
                type="button"
                aria-label="Close video modal"
                onClick={() => setSelectedVideo(null)}
                className="text-gray-500 hover:text-gray-800 w-9 h-9 rounded-lg hover:bg-gray-100 flex items-center justify-center text-2xl flex-shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                ×
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto">
              {/* Video Embed */}
              <div className="aspect-video bg-black">
                <iframe
                  src={`https://www.youtube.com/embed/${selectedVideo.id.videoId}`}
                  title={selectedVideo.snippet.title}
                  className="w-full h-full border-0"
                  allowFullScreen
                ></iframe>
              </div>

              {/* Video Info */}
              <div className="space-y-3 p-4 sm:p-6">
                <div className="text-sm">
                  <span className="font-semibold text-gray-800">Channel: </span>
                  <span className="text-gray-600 break-words">{selectedVideo.snippet.channelTitle}</span>
                </div>
                <div>
                  <span className="font-semibold text-gray-800 text-sm">Description: </span>
                  <p className="text-gray-600 text-sm mt-1 break-words [overflow-wrap:anywhere]">
                    {(selectedVideo.snippet?.description || '').slice(0, 300)}
                    {(selectedVideo.snippet?.description || '').length > 300 && '...'}
                  </p>
                </div>
                <div className="flex flex-wrap gap-4 text-sm text-gray-600">
                  <span className="flex items-center gap-1.5">
                    <Eye className="w-4 h-4" aria-hidden="true" />
                    {formatViews(selectedVideo.statistics?.viewCount)} views
                  </span>
                  {selectedVideo.contentDetails?.duration && (
                    <span className="flex items-center gap-1.5">
                      <Clock className="w-4 h-4" aria-hidden="true" />
                      {formatDuration(selectedVideo.contentDetails.duration)}
                    </span>
                  )}
                </div>

                <div className="pt-2">
                  <Button
                    type="button"
                    variant="destructive"
                    onClick={() => openVideoInNewTab(selectedVideo.id.videoId)}
                    className="gap-2"
                  >
                    <ExternalLink className="w-4 h-4" aria-hidden="true" />
                    Open in YouTube
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default VisualContent;