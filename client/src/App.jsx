import React, { useState, useEffect,useRef } from 'react';
import { Music, Search, Heart, Zap, Frown, Smile, Play, ExternalLink, AlertCircle, CheckCircle, Loader2, Sparkles,VolumeX,Volume2 } from 'lucide-react';

const App = () => {
  const [trackInput, setTrackInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [moodData, setMoodData] = useState(null);
  const [recommendations, setRecommendations] = useState([]);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('analyzer');
  const [searchResults, setSearchResults] = useState([]);
  const [currentMood, setCurrentMood] = useState('default');
  const [currentlyPlaying, setCurrentlyPlaying] = useState(null);
  const audioRef = useRef(null);
  const API_BASE = 'http://localhost:8000/api';





  const playPreview = (url, trackId) => {
    if (!url) {
      setError("Preview not available for this track");
      return;
    }

    // If the same track is clicked again, pause it
    if (currentlyPlaying === trackId) {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      setCurrentlyPlaying(null);
      return;
    }
    
    // Stop any currently playing audio
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
      setCurrentlyPlaying(null);
    }
    
    // Create and play new audio
    try {
      const audio = new Audio(url);
      audioRef.current = audio;
      setCurrentlyPlaying(trackId);
      
      audio.play().catch(err => {
        console.error("Audio playback failed:", err);
        setError("Could not play audio preview - may be restricted by your browser or Spotify");
        setCurrentlyPlaying(null);
      });
      
      // Handle when audio finishes playing
      audio.onended = () => {
        setCurrentlyPlaying(null);
        audioRef.current = null;
      };
      
    } catch (err) {
      console.error("Audio error:", err);
      setError("Could not play audio preview");
    }
  };

  // Clean up audio on unmount
  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);
  // Update mood and background when mood data changes
  useEffect(() => {
    if (moodData?.mood) {
      setCurrentMood(moodData.mood);
    }
  }, [moodData]);

  // ---- SEARCH ----
  const searchTracks = async () => {
    if (!trackInput.trim()) return;
    setLoading(true);
    setError('');
    setSearchResults([]);

    try {
      const res = await fetch(`${API_BASE}/search?q=${encodeURIComponent(trackInput)}`);
      const data = await res.json();
      setSearchResults(data.results || []);
    } catch (err) {
      setError("Search failed: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  // ---- MOOD ANALYZER ----
  const analyzeMood = async (trackId) => {
    if (!trackId) {
      setError('Please select a track first');
      return;
    }

    setLoading(true);
    setError('');
    setMoodData(null);
    setRecommendations([]);

    try {
      // Analyze mood
      const moodResponse = await fetch(`${API_BASE}/mood`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ track_id: trackId })
      });

      if (!moodResponse.ok) throw new Error(`HTTP ${moodResponse.status}`);

      const moodResult = await moodResponse.json();
      setMoodData(moodResult);

      // Get recommendations
      const recsResponse = await fetch(`${API_BASE}/recs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          track_id: trackId,
          mood: moodResult.mood,
          limit: 8
        })
      });

      if (!recsResponse.ok) throw new Error(`Recommendations failed: HTTP ${recsResponse.status}`);

      const recsResult = await recsResponse.json();
      setRecommendations(recsResult.recommendations || []);

    } catch (err) {
      console.error('Analysis failed:', err);
      setError(`Failed to analyze track: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const testConnection = async () => {
    setLoading(true);
    setError('');

    try {
      const response = await fetch(`${API_BASE}/test-token`);
      const result = await response.json();

      if (result.success) {
        alert('✅ API connection successful!');
      } else {
        setError('API connection failed');
      }
    } catch (err) {
      setError(`Connection failed: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  // ---- UI HELPERS ----
  const getMoodIcon = (mood) => {
    switch (mood) {
      case 'happy': return <Smile className="w-6 h-6 text-amber-300" />;
      case 'sad': return <Frown className="w-6 h-6 text-blue-300" />;
      case 'energetic': return <Zap className="w-6 h-6 text-red-300" />;
      default: return <Heart className="w-6 h-6 text-purple-300" />;
    }
  };

  const getMoodGradient = (mood) => {
    switch (mood) {
      case 'happy': return 'from-amber-400 via-orange-500 to-yellow-600';
      case 'sad': return 'from-blue-500 via-indigo-600 to-slate-700';
      case 'energetic': return 'from-red-500 via-pink-500 to-rose-600';
      default: return 'from-purple-500 via-indigo-600 to-blue-700';
    }
  };

  const getBackgroundGradient = (mood) => {
    switch (mood) {
      case 'happy':
        return 'from-amber-900 via-orange-900 to-yellow-900';
      case 'sad':
        return 'from-slate-900 via-blue-900 to-indigo-900';
      case 'energetic':
        return 'from-rose-900 via-pink-900 to-red-900';
      default:
        return 'from-purple-900 via-blue-900 to-indigo-900';
    }
  };

  return (
    <div className={`min-h-screen bg-gradient-to-br transition-all duration-1000 ease-in-out ${getBackgroundGradient(currentMood)}`}>
      {/* Animated background elements */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className={`absolute top-20 left-20 w-72 h-72 bg-gradient-to-r ${getMoodGradient(currentMood)} rounded-full mix-blend-multiply filter blur-xl opacity-20 animate-pulse`}></div>
        <div className={`absolute top-40 right-20 w-96 h-96 bg-gradient-to-r ${getMoodGradient(currentMood)} rounded-full mix-blend-multiply filter blur-xl opacity-15 animate-pulse delay-700`}></div>
        <div className={`absolute bottom-20 left-1/3 w-80 h-80 bg-gradient-to-r ${getMoodGradient(currentMood)} rounded-full mix-blend-multiply filter blur-xl opacity-10 animate-pulse delay-1000`}></div>
      </div>

      {/* Header */}
      <div className="relative z-10 bg-black/20 backdrop-blur-xl border-b border-white/10 shadow-2xl">
        <div className="max-w-7xl mx-auto px-6 py-6 flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <div className="relative">
              <div className={`w-12 h-12 bg-gradient-to-r ${getMoodGradient(currentMood)} rounded-2xl flex items-center justify-center shadow-lg transition-all duration-500 rotate-12`}>
                <Music className="w-7 h-7 text-white" />
              </div>
              <Sparkles className="absolute -top-1 -right-1 w-4 h-4 text-yellow-300 animate-pulse" />
            </div>
            <div>
              <h1 className="text-3xl font-bold bg-gradient-to-r from-white to-gray-200 bg-clip-text text-transparent">
                VibeMatch
              </h1>
              <p className="text-sm text-gray-300/80 font-medium">AI-Powered Music Mood Intelligence</p>
            </div>
          </div>
          <button
            onClick={testConnection}
            disabled={loading}
            className="group px-3 py-1 bg-emerald-600/90 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-xl transition-all font-medium shadow-lg hover:shadow-emerald-500/25 hover:scale-105 backdrop-blur-sm border border-emerald-500/20"
          >
            <span className="flex items-center">
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4 group-hover:scale-110 transition-transform" />}
              <span>Test Connection</span>
            </span>
          </button>
        </div>
      </div>

      <div className="relative z-10 max-w-6xl mx-auto px-6 py-8">
        {/* Enhanced Tabs */}
        <div className="flex space-x-2 bg-white/5 p-2 rounded-2xl mb-8 backdrop-blur-xl border border-white/10 shadow-2xl">
          {[
            { id: 'analyzer', label: 'Mood Analyzer', icon: Search },
            { id: 'about', label: 'About', icon: AlertCircle }
          ].map(tab => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex-1 flex items-center justify-center space-x-3 py-4 px-6 rounded-xl transition-all duration-300 font-semibold ${activeTab === tab.id
                  ? 'bg-white/20 text-white shadow-xl backdrop-blur-sm transform scale-105 border border-white/20'
                  : 'text-white/70 hover:bg-white/10 hover:text-white'
                  }`}
              >
                <Icon className={`w-5 h-5 transition-transform ${activeTab === tab.id ? 'scale-110' : ''}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {activeTab === 'analyzer' && (
          <>
            {/* Enhanced Search Section */}
            <div className="bg-white/5 backdrop-blur-xl rounded-3xl p-8 mb-8 border border-white/10 shadow-2xl">
              <h2 className="text-2xl font-bold text-white mb-6 flex items-center space-x-3">
                <div className={`p-2 bg-gradient-to-r ${getMoodGradient(currentMood)} rounded-xl shadow-lg`}>
                  <Search className="w-6 h-6 text-white" />
                </div>
                <span>Discover Your Vibe</span>
              </h2>

              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:space-x-4 space-y-4 sm:space-y-0">
                  <div className="flex-1 relative group">
                    <input
                      type="text"
                      value={trackInput}
                      onChange={(e) => setTrackInput(e.target.value)}
                      placeholder="Search for any song (e.g., Blinding Lights, Bohemian Rhapsody)"
                      className="w-full px-6 py-4 bg-white/10 border border-white/20 rounded-2xl text-white placeholder-gray-300/80 focus:outline-none focus:ring-2 focus:ring-purple-400/50 focus:border-purple-400/50 backdrop-blur-sm transition-all duration-300 group-hover:bg-white/15 text-lg"
                      onKeyPress={(e) => e.key === 'Enter' && searchTracks()}
                    />
                    <div className="absolute inset-y-0 right-4 flex items-center pointer-events-none">
                      <Music className="w-5 h-5 text-gray-400" />
                    </div>
                  </div>

                  <button
                    onClick={searchTracks}
                    disabled={loading}
                    className={`px-8 py-4 bg-gradient-to-r ${getMoodGradient(currentMood)} hover:shadow-xl disabled:opacity-50 text-white rounded-2xl font-semibold transition-all duration-300 transform hover:scale-105 shadow-lg backdrop-blur-sm`}
                  >
                    {loading ? (
                      <Loader2 className="w-6 h-6 animate-spin" />
                    ) : (
                      <span className="flex items-center space-x-2">
                        <Search className="w-5 h-5" />
                        <span>Search</span>
                      </span>
                    )}
                  </button>
                </div>


                {/* Enhanced Search Results */}
                {searchResults.length > 0 && (
                  <div className="space-y-3 animate-in fade-in-50 slide-in-from-bottom-4">
                    <h3 className="text-lg font-semibold text-white/90 flex items-center space-x-2">
                      <Sparkles className="w-5 h-5 text-yellow-300" />
                      <span>Select a track to analyze</span>
                    </h3>
                    <div className="grid gap-3 max-h-96 overflow-y-auto custom-scrollbar">
                      {searchResults.map((track, index) => (
                        <div
                          key={track.id}
                          onClick={() => analyzeMood(track.id)}
                          className="group flex items-center p-4 bg-white/10 rounded-2xl hover:bg-white/20 cursor-pointer transition-all duration-300 transform hover:scale-[1.02] backdrop-blur-sm border border-white/10 hover:shadow-xl"
                          style={{ animationDelay: `${index * 50}ms` }}
                        >
                          {track.cover && (
                            <div className="relative mr-4">
                              <img
                                src={track.cover}
                                alt=""
                                className="w-16 h-16 rounded-xl shadow-lg group-hover:shadow-xl transition-shadow"
                              />
                              <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 rounded-xl transition-all duration-300 flex items-center justify-center">
                                <Play className="w-6 h-6 text-white opacity-0 group-hover:opacity-100 transition-all duration-300 transform scale-75 group-hover:scale-100" />
                              </div>
                            </div>
                          )}
                          <div className="flex-1 min-w-0">
                            <p className="text-white font-semibold text-lg truncate group-hover:text-yellow-200 transition-colors">
                              {track.name}
                            </p>
                            <p className="text-gray-300/80 text-sm truncate">
                              {track.artists}
                            </p>
                          </div>
                          <ExternalLink className="w-5 h-5 text-gray-400 group-hover:text-white transition-colors ml-3" />
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {error && (
                <div className="mt-6 p-4 bg-red-500/20 border border-red-400/30 rounded-2xl flex items-center space-x-3 backdrop-blur-sm animate-in fade-in-50 slide-in-from-bottom-2">
                  <AlertCircle className="w-6 h-6 text-red-300 flex-shrink-0" />
                  <span className="text-red-200 font-medium">{error}</span>
                </div>
              )}
            </div>

            {/* Enhanced Mood Results */}
            {moodData && (
              <div className="grid xl:grid-cols-5 lg:grid-cols-3 gap-8 animate-in fade-in-50 slide-in-from-bottom-6">
                {/* Enhanced Track Info & Mood */}
                <div className="xl:col-span-2 lg:col-span-1">
                  <div className="bg-white/5 backdrop-blur-xl rounded-3xl p-8 border border-white/10 shadow-2xl">
                    <h3 className="text-2xl font-bold text-white mb-6 flex items-center space-x-3">
                      <div className={`p-2 bg-gradient-to-r ${getMoodGradient(currentMood)} rounded-xl`}>
                        <Music className="w-6 h-6 text-white" />
                      </div>
                      <span>Vibe Analysis</span>
                    </h3>
{moodData.track.cover && (
  <div className="relative mb-6 group">
    <img
      src={moodData.track.cover}
      alt="Album cover"
      className="w-full aspect-square object-cover rounded-2xl shadow-2xl transition-transform duration-500 group-hover:scale-105"
    />
    <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent rounded-2xl"></div>
    <div className="absolute bottom-4 left-4 right-4 flex items-center space-x-3">
      <a
        href={moodData.track.url}
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center space-x-2 text-white hover:text-green-400 font-medium"
      >
        <Play className="w-5 h-5" />
        <span>Spotify</span>
      </a>
      {moodData.track.preview_url ? (
        <button
          onClick={e => {
            e.stopPropagation();
            playPreview(moodData.track.preview_url, moodData.track.id);
          }}
          className={`flex items-center space-x-1 text-xs font-medium ${
            currentlyPlaying === moodData.track.id
              ? 'text-green-400'
              : 'text-blue-400 hover:text-blue-300'
          }`}
        >
          {currentlyPlaying === moodData.track.id ? (
            <>
              <Volume2 className="w-4 h-4" />
              <span>Playing</span>
            </>
          ) : (
            <>
              <Play className="w-4 h-4" />
              <span>Preview</span>
            </>
          )}
        </button>
      ) : (
        <span className="flex items-center space-x-1 text-xs text-gray-500" title="Preview not available">
          <VolumeX className="w-4 h-4" />
          <span>No Preview</span>
        </span>
      )}
    </div>
  </div>
)}

                    <div className="space-y-6">
                      <div className="text-center">
                        <h4 className="font-bold text-white text-2xl mb-2 leading-tight">{moodData.track.name}</h4>
                        <p className="text-gray-300 text-lg">{moodData.track.artists}</p>
                      </div>

                      <div className={`p-6 bg-gradient-to-r ${getMoodGradient(moodData.mood)} rounded-2xl shadow-xl relative overflow-hidden`}>
                        <div className="absolute inset-0 bg-white/10 rounded-2xl"></div>
                        <div className="relative flex flex-col items-center space-y-3">
                          <div className="p-3 bg-white/20 rounded-full backdrop-blur-sm">
                            {getMoodIcon(moodData.mood)}
                          </div>
                          <span className="text-white font-bold text-2xl capitalize tracking-wide">
                            {moodData.mood}
                          </span>
                          <p className="text-white/80 text-sm text-center font-medium">
                            AI Detected Mood
                          </p>
                        </div>
                      </div>

                      <div className="bg-white/5 rounded-2xl p-4 border border-white/10 space-y-3">
                        <h5 className="font-semibold text-white/90 text-sm uppercase tracking-wider">Analysis Details</h5>
                        <div className="space-y-2 text-sm">
                          <div className="flex justify-between">
                            <span className="text-gray-400">Method:</span>
                            <span className="text-white capitalize">{moodData.method?.replace('_', ' ')}</span>
                          </div>
                          {moodData.valence && (
                            <div className="flex justify-between">
                              <span className="text-gray-400">Valence:</span>
                              <span className="text-white">{(moodData.valence * 100).toFixed(0)}%</span>
                            </div>
                          )}
                          {moodData.energy && (
                            <div className="flex justify-between">
                              <span className="text-gray-400">Energy:</span>
                              <span className="text-white">{(moodData.energy * 100).toFixed(0)}%</span>
                            </div>
                          )}
                        </div>
                      </div>

                      <a
                        href={moodData.track.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group flex items-center justify-center space-x-3 w-full bg-gradient-to-r from-green-600 to-green-500 hover:from-green-500 hover:to-green-400 text-white py-4 rounded-2xl transition-all duration-300 transform hover:scale-105 font-semibold shadow-lg hover:shadow-green-500/25"
                      >
                        <ExternalLink className="w-5 h-5 group-hover:scale-110 transition-transform" />
                        <span>Open in Spotify</span>
                      </a>
                    </div>
                  </div>
                </div>

                {/* Enhanced Recommendations */}
                <div className="xl:col-span-3 lg:col-span-2">
                  <div className="bg-white/5 backdrop-blur-xl rounded-3xl p-8 border border-white/10 shadow-2xl">
                    <h3 className="text-2xl font-bold text-white mb-6 flex items-center space-x-3">
                      <div className={`p-2 bg-gradient-to-r ${getMoodGradient(currentMood)} rounded-xl`}>
                        <Sparkles className="w-6 h-6 text-white" />
                      </div>
                      <span>Mood-Matched Tracks</span>
                      <span className="text-sm font-normal text-gray-300 ml-2">({recommendations.length})</span>
                    </h3>

                    {recommendations.length > 0 ? (
                      <div className="grid sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-4">
                        {recommendations.map((track, index) => (
                          <div
                            key={track.id || index}
                            className="group bg-white/5 rounded-2xl p-5 border border-white/10 hover:bg-white/10 transition-all duration-300 transform hover:scale-[1.02] hover:shadow-xl backdrop-blur-sm"
                            style={{ animationDelay: `${index * 100}ms` }}
                          >
                            <div className="flex space-x-4">
                              {track.cover && (
                                <div className="relative flex-shrink-0">
                                  <img
                                    src={track.cover}
                                    alt="Album cover"
                                    className="w-20 h-20 object-cover rounded-xl shadow-lg group-hover:shadow-xl transition-all duration-300"
                                  />
                                  <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 rounded-xl transition-all duration-300 flex items-center justify-center">
                                    <Play className="w-6 h-6 text-white opacity-0 group-hover:opacity-100 transition-all duration-300 transform scale-75 group-hover:scale-100" />
                                  </div>
                                </div>
                              )}
                              <div className="flex-1 min-w-0 space-y-2">
                                <h4 className="font-semibold text-white text-base truncate group-hover:text-yellow-200 transition-colors">
                                  {track.name}
                                </h4>
                                <p className="text-gray-300/80 text-sm truncate">
                                  {track.artists}
                                </p>
                                {track.popularity && (
                                  <div className="flex items-center space-x-2">
                                    <div className="flex-1 bg-white/10 rounded-full h-1.5">
                                      <div
                                        className={`h-1.5 bg-gradient-to-r ${getMoodGradient(currentMood)} rounded-full transition-all duration-500`}
                                        style={{ width: `${track.popularity}%` }}
                                      ></div>
                                    </div>
                                    <span className="text-xs text-gray-400 font-medium">{track.popularity}%</span>
                                  </div>
                                )}
                                <div className="flex space-x-4 pt-2">
                                  <a
                                    href={track.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="flex items-center space-x-2 text-xs text-green-400 hover:text-green-300 transition-colors font-medium group/link"
                                  >
                                    <ExternalLink className="w-3.5 h-3.5 group-hover/link:scale-110 transition-transform" />
                                    <span>Spotify</span>
                                  </a>
                               {track.preview_url ? (
    <button
      onClick={() => playPreview(track.preview_url, track.id)}
      className={`flex items-center space-x-1 text-xs font-medium ${
        currentlyPlaying === track.id ? 'text-green-400' : 'text-blue-400 hover:text-blue-300'
      }`}
    >
      {currentlyPlaying === track.id ? (
        <span className="flex items-center">
          <Volume2 className="w-3.5 h-3.5" />
          <span>Playing</span>
        </span>
      ) : (
        <span className="flex items-center">
          <Play className="w-3.5 h-3.5" />
          <span>Preview</span>
        </span>
      )}
    </button>
  ) : (
    <span className="flex items-center space-x-1 text-xs text-gray-500" title="Preview not available">
      <VolumeX className="w-3.5 h-3.5" />
      <span>No Preview</span>
    </span>
  )}
                                </div>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="text-center py-12">
                        <div className="relative">
                          <Music className="w-16 h-16 text-gray-500/50 mx-auto mb-4" />
                          <Sparkles className="absolute top-0 right-1/2 translate-x-8 w-4 h-4 text-yellow-300/50 animate-pulse" />
                        </div>
                        <p className="text-gray-400 text-lg">No recommendations available</p>
                        <p className="text-gray-500 text-sm mt-2">Try analyzing a different track</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        {activeTab === 'about' && (
          <div className="space-y-8 animate-in fade-in-50 slide-in-from-bottom-4">
            <div className="bg-white/5 backdrop-blur-xl rounded-3xl p-8 border border-white/10 shadow-2xl">
              <h2 className="text-3xl font-bold text-white mb-6 flex items-center space-x-3">
                <div className={`p-3 bg-gradient-to-r ${getMoodGradient(currentMood)} rounded-xl`}>
                  <CheckCircle className="w-7 h-7 text-white" />
                </div>
                <span>About VibeMatch</span>
              </h2>

              <div className="grid md:grid-cols-2 gap-8">
                <div className="space-y-6">
                  <div className="p-6 bg-gradient-to-br from-yellow-500/20 to-orange-500/20 border border-yellow-400/20 rounded-2xl backdrop-blur-sm">
                    <h3 className="font-bold text-yellow-200 mb-3 text-lg flex items-center space-x-2">
                      <AlertCircle className="w-5 h-5" />
                      <span>Platform Updates</span>
                    </h3>
                    <p className="text-yellow-100/90 text-sm leading-relaxed">
                      Following Spotify's API changes in November 2024, VibeMatch now employs advanced AI algorithms
                      and alternative data sources to provide accurate mood analysis and intelligent music recommendations.
                    </p>
                  </div>

                  <div className="p-6 bg-gradient-to-br from-green-500/20 to-emerald-500/20 border border-green-400/20 rounded-2xl backdrop-blur-sm">
                    <h3 className="font-bold text-green-200 mb-3 text-lg flex items-center space-x-2">
                      <Sparkles className="w-5 h-5" />
                      <span>AI-Powered Analysis</span>
                    </h3>
                    <p className="text-green-100/90 text-sm leading-relaxed">
                      Our sophisticated AI analyzes musical patterns, lyrical content, and acoustic features to
                      determine emotional undertones and suggest perfectly matched tracks for your current vibe.
                    </p>
                  </div>
                </div>

                <div className="space-y-6">
                  <div className="p-6 bg-gradient-to-br from-purple-500/20 to-indigo-500/20 border border-purple-400/20 rounded-2xl backdrop-blur-sm">
                    <h3 className="font-bold text-purple-200 mb-3 text-lg flex items-center space-x-2">
                      <Heart className="w-5 h-5" />
                      <span>Mood Categories</span>
                    </h3>
                    <div className="space-y-2 text-sm">
                      <div className="flex items-center space-x-3">
                        <Smile className="w-4 h-4 text-amber-300" />
                        <span className="text-purple-100/90">Happy - Uplifting & Joyful</span>
                      </div>
                      <div className="flex items-center space-x-3">
                        <Frown className="w-4 h-4 text-blue-300" />
                        <span className="text-purple-100/90">Sad - Melancholic & Reflective</span>
                      </div>
                      <div className="flex items-center space-x-3">
                        <Zap className="w-4 h-4 text-red-300" />
                        <span className="text-purple-100/90">Energetic - High-Energy & Dynamic</span>
                      </div>
                      <div className="flex items-center space-x-3">
                        <Heart className="w-4 h-4 text-purple-300" />
                        <span className="text-purple-100/90">Calm - Peaceful & Serene</span>
                      </div>
                    </div>
                  </div>

                  <div className="p-6 bg-gradient-to-br from-blue-500/20 to-cyan-500/20 border border-blue-400/20 rounded-2xl backdrop-blur-sm">
                    <h3 className="font-bold text-blue-200 mb-3 text-lg flex items-center space-x-2">
                      <Music className="w-5 h-5" />
                      <span>Smart Recommendations</span>
                    </h3>
                    <p className="text-blue-100/90 text-sm leading-relaxed">
                      Discover new music that matches your emotional state with our intelligent recommendation
                      engine that considers tempo, key, instrumentation, and lyrical themes.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Loading Overlay */}
      {loading && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center">
          <div className="bg-white/10 backdrop-blur-xl rounded-2xl p-8 border border-white/20 flex flex-col items-center space-y-4">
            <div className={`p-4 bg-gradient-to-r ${getMoodGradient(currentMood)} rounded-2xl`}>
              <Loader2 className="w-8 h-8 text-white animate-spin" />
            </div>
            <p className="text-white font-semibold text-lg">Analyzing your vibe...</p>
            <p className="text-gray-300 text-sm">This may take a moment</p>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;