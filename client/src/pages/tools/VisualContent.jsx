import { useState, useCallback, useEffect } from 'react';
import { Search, Play, ExternalLink, Clock, Eye, AlertCircle } from 'lucide-react';
import { edvantaAPI } from '../../lib/api';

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
    <div className="py-2 sm:py-4">
      <div className="max-w-6xl mx-auto">
        <div className="w-full">
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-gray-800 mb-6 text-center">
            Visual Content Explorer
          </h1>

          {!isOnline && (
            <div className="p-4 bg-orange-50 border border-orange-200 rounded-lg text-orange-800 flex items-start gap-3 text-sm mb-6">
              <AlertCircle className="w-5 h-5 flex-shrink-0 text-orange-500 mt-0.5" />
              <div>
                <span className="font-semibold block">Offline Mode</span>
                <span>YouTube Search and Video Playback require an active internet connection. Please reconnect to explore visual content.</span>
              </div>
            </div>
          )}

          {/* Search Section */}
          <div className="bg-white rounded-lg shadow-lg p-4 sm:p-6 mb-8">
            <div className="flex flex-col sm:flex-row gap-3 sm:gap-4">
              <div className="flex-1 relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={handleSearchQueryChange}
                  onKeyPress={handleKeyPress}
                  placeholder={isOnline ? "Search for educational videos, tutorials, lectures..." : "YouTube search is unavailable offline"}
                  disabled={!isOnline}
                  className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none text-sm sm:text-base disabled:bg-gray-100 disabled:cursor-not-allowed"
                />
              </div>
              <button
                onClick={searchVideos}
                disabled={loading || !isOnline}
                className="w-full sm:w-auto px-6 py-3 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-200 flex items-center justify-center gap-2 text-sm sm:text-base"
              >
                {loading ? (
                  <>
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    <span className="hidden sm:inline">Searching...</span>
                    <span className="sm:hidden">Search...</span>
                  </>
                ) : (
                  <>
                    <Search className="w-5 h-5" />
                    Search
                  </>
                )}
              </button>
            </div>

            {error && (
              <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700">
                {error}
              </div>
            )}

            {notice && !error && (
              <div className="mt-4 p-3 bg-purple-50 border border-purple-200 rounded-lg text-purple-800 text-xs sm:text-sm flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-purple-600 flex-shrink-0" />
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
                  className="px-2.5 py-1 text-xs font-medium rounded-full bg-purple-50 text-purple-700 hover:bg-purple-100 border border-purple-200/70 transition-colors cursor-pointer"
                >
                  {topic}
                </button>
              ))}
            </div>
          </div>

          {/* Video Grid */}
          {videos.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {videos.map((video) => (
                <div
                  key={video.id.videoId}
                  className={`bg-white rounded-lg shadow-lg overflow-hidden transition-shadow duration-300 ${isOnline ? 'hover:shadow-xl cursor-pointer' : 'opacity-75 cursor-not-allowed'
                    }`}
                  onClick={() => {
                    if (!isOnline) return;
                    setSelectedVideo(video);
                  }}
                >
                  {/* Thumbnail */}
                  <div className="relative group">
                    <img
                      src={video.snippet?.thumbnails?.medium?.url || '/edvanta-logo.png'}
                      alt={video.snippet?.title || 'Educational video'}
                      className="w-full h-48 object-cover"
                    />
                    <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-30 transition-opacity duration-200 flex items-center justify-center">
                      <Play className="w-12 h-12 text-white opacity-0 group-hover:opacity-100 transition-opacity duration-200" />
                    </div>

                    {/* Duration */}
                    {video.contentDetails?.duration && (
                      <div className="absolute bottom-2 right-2 bg-black bg-opacity-75 text-white px-2 py-1 rounded text-xs flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {formatDuration(video.contentDetails.duration)}
                      </div>
                    )}
                  </div>

                  {/* Content */}
                  <div className="p-4">
                    <h3 className="font-semibold text-gray-800 mb-2 line-clamp-2 text-sm">
                      {video.snippet.title}
                    </h3>
                    <p className="text-gray-600 text-sm mb-2">{video.snippet.channelTitle}</p>

                    {/* Stats */}
                    <div className="flex items-center justify-between text-xs text-gray-500">
                      <div className="flex items-center gap-1">
                        <Eye className="w-3 h-3" />
                        {formatViews(video.statistics?.viewCount)} views
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!isOnline) return;
                          openVideoInNewTab(video.id.videoId);
                        }}
                        disabled={!isOnline}
                        className="text-purple-600 hover:text-purple-800 flex items-center gap-1 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <ExternalLink className="w-3 h-3" />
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
            <div className="bg-white rounded-lg shadow-lg p-12 text-center">
              <div className="text-gray-400 mb-4">
                <svg
                  className="w-16 h-16 mx-auto mb-4"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z"
                  />
                </svg>
              </div>
              <h2 className="text-2xl font-semibold text-gray-700 mb-4">
                Discover Educational Content
              </h2>
              <p className="text-gray-500">
                Search for educational videos, tutorials and learning content from YouTube
              </p>
            </div>
          )}
        </div>

        {/* Video Modal */}
        {selectedVideo && (
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-xs flex items-center justify-center z-[100] p-4 sm:p-6"
            onClick={(e) => {
              if (e.target === e.currentTarget) setSelectedVideo(null);
            }}
          >
            <div className="bg-white max-w-4xl w-full max-h-[90dvh] overflow-y-auto relative z-[100] rounded-2xl shadow-2xl">
              <div>
                <div className="flex justify-between sticky top-0 bg-white z-[100] p-4 border-b items-center gap-3">
                  <h2 className="text-sm sm:text-base font-bold text-gray-800 line-clamp-2">
                    {selectedVideo.snippet.title}
                  </h2>
                  <button
                    type="button"
                    aria-label="Close video modal"
                    onClick={() => setSelectedVideo(null)}
                    className="text-gray-500 hover:text-gray-800 w-8 h-8 rounded-lg hover:bg-gray-100 flex items-center justify-center text-2xl flex-shrink-0 cursor-pointer"
                  >
                    ×
                  </button>
                </div>

                {/* Video Embed */}
                <div className="aspect-video mb-4 bg-black">
                  <iframe
                    src={`https://www.youtube.com/embed/${selectedVideo.id.videoId}`}
                    title={selectedVideo.snippet.title}
                    className="w-full h-full"
                    allowFullScreen
                  ></iframe>
                </div>

                {/* Video Info */}
                <div className="space-y-2 p-4">
                  <div>
                    <span className="font-semibold text-gray-700">Channel: </span>
                    <span className="text-gray-600">{selectedVideo.snippet.channelTitle}</span>
                  </div>
                  <div>
                    <span className="font-semibold text-gray-700">Description: </span>
                    <p className="text-gray-600 text-sm mt-1">
                      {(selectedVideo.snippet?.description || '').slice(0, 300)}
                      {(selectedVideo.snippet?.description || '').length > 300 && '...'}
                    </p>
                  </div>
                  <div className="flex gap-4 text-sm text-gray-500">
                    <span className="flex items-center gap-1">
                      <Eye className="w-4 h-4" />
                      {formatViews(selectedVideo.statistics?.viewCount)} views
                    </span>
                    {selectedVideo.contentDetails?.duration && (
                      <span className="flex items-center gap-1">
                        <Clock className="w-4 h-4" />
                        {formatDuration(selectedVideo.contentDetails.duration)}
                      </span>
                    )}
                  </div>

                  <div className="pt-4">
                    <button
                      onClick={() => openVideoInNewTab(selectedVideo.id.videoId)}
                      className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors duration-200 flex items-center gap-2"
                    >
                      <ExternalLink className="w-4 h-4" />
                      Open in YouTube
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default VisualContent;