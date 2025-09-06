import dotenv from "dotenv";
dotenv.config();

import express, { type Request, type Response } from "express";
import axios from "axios";
import cors from "cors";

const app = express();
app.use(cors());
app.use(express.json());


// Get Spotify API token with better error handling
async function getSpotifyToken(): Promise<string> {
  const clientId = process.env.SPOTIFY_CLIENT_ID;
  const clientSecret = process.env.SPOTIFY_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    throw new Error(
      "Spotify Client ID or Secret is missing from environment variables"
    );
  }

  // Create Base64 credentials
  const credentials = Buffer.from(`${clientId}:${clientSecret}`).toString(
    "base64"
  );

  try {
    const resp = await axios.post(
      "https://accounts.spotify.com/api/token",
      "grant_type=client_credentials",
      {
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          Authorization: `Basic ${credentials}`,
        },
      }
    );

    console.log("✅ Spotify token acquired");
    return resp.data.access_token;
  } catch (err: any) {
    console.error("❌ Failed to fetch Spotify token:");
    console.error("Status:", err.response?.status);
    console.error("Data:", err.response?.data);
    throw new Error(
      `Token fetch failed: ${
        err.response?.data?.error_description || err.message
      }`
    );
  }
}

// Normalize Spotify Track ID
function normalizeTrackId(trackIdOrUrl: string): string {
  if (trackIdOrUrl.includes("open.spotify.com/track/")) {
    const match = trackIdOrUrl.match(/track\/([a-zA-Z0-9]+)/);
    return match && match[1] ? match[1] : "";
  }
  return trackIdOrUrl;
}

// Mood detection from audio features

// Enhanced mood detection from track metadata (fallback)
function moodFromMetadata(trackData: any): string {
  const trackName = trackData.name.toLowerCase();
  const artistNames = trackData.artists
    .map((a: any) => a.name.toLowerCase())
    .join(" ");
  const albumName = trackData.album?.name?.toLowerCase() || "";
  const allText = `${trackName} ${artistNames} ${albumName}`;

  // Enhanced keyword-based mood detection
  const happyWords = [
    "happy",
    "joy",
    "dance",
    "party",
    "celebration",
    "love",
    "sunshine",
    "bright",
    "fun",
    "upbeat",
    "good",
    "feel",
    "positive",
    "smile",
    "laugh",
  ];
  const sadWords = [
    "sad",
    "cry",
    "blue",
    "lonely",
    "hurt",
    "pain",
    "sorry",
    "goodbye",
    "lost",
    "broken",
    "tear",
    "miss",
    "empty",
    "alone",
    "down",
  ];
  const energeticWords = [
    "energy",
    "power",
    "rock",
    "pump",
    "fire",
    "electric",
    "wild",
    "intense",
    "strong",
    "loud",
    "fast",
    "rush",
    "action",
    "move",
  ];

  let happyScore = 0;
  let sadScore = 0;
  let energeticScore = 0;

  happyWords.forEach((word) => {
    if (allText.includes(word)) happyScore++;
  });

  sadWords.forEach((word) => {
    if (allText.includes(word)) sadScore++;
  });

  energeticWords.forEach((word) => {
    if (allText.includes(word)) energeticScore++;
  });

  // Genre-based detection (if available)
  const genres = trackData.artists[0]?.genres || [];
  const genreText = genres.join(" ").toLowerCase();

  if (
    genreText.includes("pop") ||
    genreText.includes("dance") ||
    genreText.includes("disco") ||
    genreText.includes("funk")
  ) {
    happyScore += 2;
  }
  if (
    genreText.includes("blues") ||
    genreText.includes("sad") ||
    genreText.includes("melancholy")
  ) {
    sadScore += 2;
  }
  if (
    genreText.includes("rock") ||
    genreText.includes("metal") ||
    genreText.includes("punk") ||
    genreText.includes("electronic")
  ) {
    energeticScore += 2;
  }

  // Determine mood based on scores
  const maxScore = Math.max(happyScore, sadScore, energeticScore);
  if (maxScore === 0) return "neutral";
  if (happyScore === maxScore) return "happy";
  if (sadScore === maxScore) return "sad";
  if (energeticScore === maxScore) return "energetic";

  return "neutral";
}

// Add token caching to avoid repeated requests
let cachedToken: { token: string; expiresAt: number } | null = null;

async function getCachedSpotifyToken(): Promise<string> {
  const now = Date.now();

  if (cachedToken && now < cachedToken.expiresAt) {
    return cachedToken.token;
  }

  try {
    const token = await getSpotifyToken();
    // Cache for 55 minutes (tokens expire after 1 hour)
    cachedToken = {
      token,
      expiresAt: now + 55 * 60 * 1000,
    };
    return token;
  } catch (error) {
    throw error;
  }
}

// ---------- ROUTES ----------

// MAIN MOOD DETECTION ENDPOINT - with smart fallback
app.post("/api/mood", async (req: Request, res: Response) => {
  try {
    const { track_id } = req.body;
    if (!track_id)
      return res.status(400).json({ error: "track_id is required" });

    const token = await getCachedSpotifyToken();
    const tid = normalizeTrackId(track_id);

    const trackResp = await axios.get(
      `https://api.spotify.com/v1/tracks/${tid}`,
      {
        headers: { Authorization: `Bearer ${token}` },
      }
    );

    const mood = moodFromMetadata(trackResp.data);

    res.json({
      mood,
      method: "metadata_analysis",
      track: {
        name: trackResp.data.name,
        artists: trackResp.data.artists.map((a: any) => a.name).join(", "),
        id: tid,
        url: trackResp.data.external_urls.spotify,
        cover: trackResp.data.album.images[0]?.url,
        genres: trackResp.data.artists[0]?.genres || [],
        preview_url: trackResp.data.preview_url,
      },
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Basic mood endpoint (metadata only)
app.post("/api/mood-basic", async (req: Request, res: Response) => {
  try {
    const { track_id } = req.body;

    if (!track_id) {
      return res.status(400).json({ error: "track_id is required" });
    }

    const token = await getCachedSpotifyToken();
    const tid = normalizeTrackId(track_id);

    if (!tid) {
      return res.status(400).json({ error: "Invalid track ID or URL" });
    }

    console.log("🎵 Processing Track ID (basic mode):", tid);

    const trackResp = await axios.get(
      `https://api.spotify.com/v1/tracks/${tid}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      }
    );

    const mood = moodFromMetadata(trackResp.data);

    res.json({
      mood,
      method: "metadata_analysis",
      track: {
        name: trackResp.data.name,
        artists: trackResp.data.artists.map((a: any) => a.name).join(", "),
        id: tid,
        url: trackResp.data.external_urls.spotify,
        cover: trackResp.data.album.images[0]?.url,
        genres: trackResp.data.artists[0]?.genres || [],
      },
    });
  } catch (err: any) {
    console.error("❌ Basic API error:", {
      status: err.response?.status,
      data: err.response?.data,
      message: err.message,
    });

    res.status(err.response?.status || 500).json({
      error: err.message,
      details: err.response?.data,
    });
  }
});

// Enhanced /api/recs endpoint with better error handling and debugging
// Updated /api/recs endpoint - working alternatives since Spotify deprecated recommendations API
app.post("/api/recs", async (req: Request, res: Response) => {
  try {
    const { track_id, mood, limit } = req.body;

    console.log("🎯 Recommendations request:", { track_id, mood, limit });

    if (!track_id) {
      return res.status(400).json({ error: "track_id is required" });
    }

    const token = await getCachedSpotifyToken();
    const tid = normalizeTrackId(track_id);

    if (!tid) {
      return res.status(400).json({ error: "Invalid track ID or URL" });
    }

    // Get track info first
    let trackData;
    try {
      const trackResp = await axios.get(
        `https://api.spotify.com/v1/tracks/${tid}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          timeout: 10000,
        }
      );
      trackData = trackResp.data;
      console.log(
        "✅ Track verified:",
        trackData.name,
        "by",
        trackData.artists[0]?.name
      );
    } catch (trackError: any) {
      console.error(
        "❌ Track verification failed:",
        trackError.response?.status
      );
      return res.status(trackError.response?.status || 500).json({
        error: "Track not found or inaccessible",
        trackId: tid,
      });
    }

    let recommendations: any[] = [];
    let method = "unknown";
    let sources: string[] = [];

    // Strategy 1: Get artist's top tracks (most reliable)
    try {
      const artistId = trackData.artists[0]?.id;
      if (artistId) {
        console.log("🎭 Getting artist top tracks...");
        const topTracksResp = await axios.get(
          `https://api.spotify.com/v1/artists/${artistId}/top-tracks`,
          {
            headers: { Authorization: `Bearer ${token}` },
            params: { market: "US" },
            timeout: 10000,
          }
        );

        const artistTracks = topTracksResp.data.tracks
          .filter((t: any) => t.id !== tid) // Exclude original track
          .slice(0, Math.ceil((limit || 10) / 2)) // Take half from artist
          .map((t: any) => ({
            name: t.name,
            artists: t.artists.map((a: any) => a.name).join(", "),
            id: t.id,
            url: t.external_urls.spotify,
            cover: t.album.images[0]?.url,
            popularity: t.popularity,
            preview_url: t.preview_url,
            source: "artist_top_tracks",
          }));

        recommendations.push(...artistTracks);
        sources.push(`artist_top_tracks: ${artistTracks.length}`);
        console.log("✅ Added", artistTracks.length, "artist top tracks");
      }
    } catch (error) {
      console.log("⚠️ Artist top tracks failed");
    }

    // Strategy 2: Get album tracks
    try {
      if (recommendations.length < (limit || 10)) {
        console.log("💿 Getting album tracks...");
        const albumResp = await axios.get(
          `https://api.spotify.com/v1/albums/${trackData.album.id}/tracks`,
          {
            headers: { Authorization: `Bearer ${token}` },
            params: { market: "US", limit: 20 },
            timeout: 10000,
          }
        );

        const albumTracks = albumResp.data.items
          .filter((t: any) => t.id !== tid) // Exclude original track
          .slice(0, 3) // Take a few from album
          .map((t: any) => ({
            name: t.name,
            artists: t.artists.map((a: any) => a.name).join(", "),
            id: t.id,
            url: t.external_urls.spotify,
            cover: trackData.album.images[0]?.url, // Use album cover
            popularity: 0, // Not available in album tracks
            preview_url: t.preview_url,
            source: "same_album",
          }));

        recommendations.push(...albumTracks);
        sources.push(`album_tracks: ${albumTracks.length}`);
        console.log("✅ Added", albumTracks.length, "album tracks");
      }
    } catch (error) {
      console.log("⚠️ Album tracks failed");
    }

    // Strategy 3: Get related artists' top tracks
    try {
      if (recommendations.length < (limit || 10)) {
        console.log("🔗 Getting related artists...");
        const relatedResp = await axios.get(
          `https://api.spotify.com/v1/artists/${trackData.artists[0]?.id}/related-artists`,
          {
            headers: { Authorization: `Bearer ${token}` },
            timeout: 10000,
          }
        );

        const relatedArtists = relatedResp.data.artists.slice(0, 3); // Top 3 related artists

        for (const artist of relatedArtists) {
          if (recommendations.length >= (limit || 10)) break;

          try {
            const artistTopResp = await axios.get(
              `https://api.spotify.com/v1/artists/${artist.id}/top-tracks`,
              {
                headers: { Authorization: `Bearer ${token}` },
                params: { market: "US" },
                timeout: 8000,
              }
            );

            const relatedTracks = artistTopResp.data.tracks
              .slice(0, 2) // Take top 2 from each related artist
              .map((t: any) => ({
                name: t.name,
                artists: t.artists.map((a: any) => a.name).join(", "),
                id: t.id,
                url: t.external_urls.spotify,
                cover: t.album.images[0]?.url,
                popularity: t.popularity,
                preview_url: t.preview_url,
                source: "related_artist",
              }));

            recommendations.push(...relatedTracks);
          } catch (artistError) {
            console.log(
              "⚠️ Failed to get tracks for related artist:",
              artist.name
            );
          }
        }

        const relatedCount = recommendations.filter(
          (r) => r.source === "related_artist"
        ).length;
        sources.push(`related_artists: ${relatedCount}`);
        console.log("✅ Added", relatedCount, "tracks from related artists");
      }
    } catch (error) {
      console.log("⚠️ Related artists failed");
    }

    // Strategy 4: Search for similar tracks by genre/style
    try {
      if (recommendations.length < (limit || 10)) {
        console.log("🔍 Searching for similar tracks...");

        // Extract search terms from original track
        const searchTerms: string[] = [];
        const genres = trackData.artists[0]?.genres || [];

        if (genres.length > 0) {
          searchTerms.push(genres[0]); // Use primary genre
        }

        // Add mood-based search terms
        if (mood === "happy") searchTerms.push("upbeat");
        if (mood === "sad") searchTerms.push("melancholy");
        if (mood === "energetic") searchTerms.push("energetic");

        if (searchTerms.length === 0) searchTerms.push("popular"); // Fallback

        const searchQuery = searchTerms.join(" ");

        const searchResp = await axios.get(
          "https://api.spotify.com/v1/search",
          {
            headers: { Authorization: `Bearer ${token}` },
            params: {
              q: searchQuery,
              type: "track",
              market: "US",
              limit: Math.min((limit || 10) - recommendations.length, 20),
            },
            timeout: 10000,
          }
        );

        const searchTracks = searchResp.data.tracks.items
          .filter((t: any) => t.id !== tid) // Exclude original
          .filter((t: any) => !recommendations.some((r) => r.id === t.id)) // Avoid duplicates
          .slice(0, (limit || 10) - recommendations.length)
          .map((t: any) => ({
            name: t.name,
            artists: t.artists.map((a: any) => a.name).join(", "),
            id: t.id,
            url: t.external_urls.spotify,
            cover: t.album.images[0]?.url,
            popularity: t.popularity,
            preview_url: t.preview_url,
            source: "search_similar",
          }));

        recommendations.push(...searchTracks);
        sources.push(`search_similar: ${searchTracks.length}`);
        console.log("✅ Added", searchTracks.length, "tracks from search");
      }
    } catch (error) {
      console.log("⚠️ Search similar failed");
    }

    // Final cleanup and limiting
    recommendations = recommendations
      .slice(0, limit || 10) // Respect limit
      .map(({ source, ...track }) => track); // Remove source from response

    method = sources.join(", ");

    console.log(
      "✅ Final recommendations:",
      recommendations.length,
      "tracks using:",
      method
    );

    res.json({
      recommendations,
      mood: mood || "unknown",
      total: recommendations.length,
      method: `post_nov2024_alternatives: ${method}`,
      notice:
        "Spotify deprecated recommendations API in Nov 2024. Using alternative methods.",
      seed_track: {
        name: trackData.name,
        artists: trackData.artists.map((a: any) => a.name).join(", "),
        id: tid,
      },
    });
  } catch (err: any) {
    console.error("❌ Unexpected error in /api/recs:", err.message);
    res.status(500).json({
      error: "Internal server error",
      message: err.message,
      notice: "Spotify deprecated recommendations API in Nov 2024",
    });
  }
});

// Add a new endpoint that explains the situation
app.get("/api/spotify-status", async (req: Request, res: Response) => {
  res.json({
    status: "recommendations_deprecated",
    date: "November 27, 2024",
    message:
      "Spotify deprecated the recommendations endpoint and audio features for new applications",
    alternatives: [
      "Artist top tracks",
      "Album tracks",
      "Related artists",
      "Genre-based search",
    ],
    documentation:
      "https://developer.spotify.com/blog/2024-11-27-changes-to-the-web-api",
    current_methods:
      "This API now uses multiple alternative strategies to provide recommendations",
  });
});

// Search for a track by name
app.get("/api/search", async (req: Request, res: Response) => {
  try {
    const { q } = req.query;
    if (!q) {
      return res.status(400).json({ error: "Missing search query" });
    }

    const token = await getCachedSpotifyToken();
    const searchResp = await axios.get("https://api.spotify.com/v1/search", {
      headers: { Authorization: `Bearer ${token}` },
      params: { q, type: "track", limit: 5, market: "US" },
    });

    const results = searchResp.data.tracks.items.map((t: any) => ({
      id: t.id,
      name: t.name,
      artists: t.artists.map((a: any) => a.name).join(", "),
      url: t.external_urls.spotify,
      cover: t.album.images[0]?.url,
      preview_url: t.preview_url,
    }));

    res.json({ results });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Add a debug endpoint to test recommendations step by step

// ---------- START SERVER ----------
const PORT = process.env.PORT || 8000;
app.listen(PORT, () =>
  console.log(`✅ Server running on http://localhost:${PORT}`)
);
