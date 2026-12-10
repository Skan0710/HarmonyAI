import { Request, Response } from 'express';
import { UserService } from '../services/userService.js';
import { ListeningProfileService } from '../services/listeningProfileService.js';
import { YearInReviewService } from '../services/yearInReviewService.js';
import { controllerWrapper, ensureAuth, ControllerError } from '../utils/controllerHelpers.js';
import { isValidHttpUrl } from '../utils/validators.js';
import { AuthService } from '../services/authService.js';
import { clearAuthCookie } from '../utils/authCookie.js';

export const getCurrentUser = controllerWrapper(async (req: Request, res: Response) => {
  const user = ensureAuth(req, res);
  if (!user) return;

  const profile = await UserService.getUserById(user._id.toString());

  if (!profile) {
    throw new ControllerError(404, 'User profile not found');
  }

  res.status(200).json({
    success: true,
    data: {
      id: profile._id,
      name: profile.name,
      email: profile.email,
      profilePicture: profile.profilePicture,
      role: profile.role || 'user',
      likedSongs: profile.likedSongs?.map((id: any) => id.toString()) || [],
      favoriteArtists: profile.favoriteArtists || [],
      favoriteGenres: profile.favoriteGenres || [],
      createdAt: profile.createdAt,
    },
  });
});

export const updateCurrentUser = controllerWrapper(async (req: Request, res: Response) => {
  const user = ensureAuth(req, res);
  if (!user) return;

  const { name, profilePicture } = req.body;

  if (profilePicture !== undefined && !isValidHttpUrl(profilePicture)) {
    throw new ControllerError(400, 'profilePicture must be a valid http(s) URL or image data');
  }

  const updatedUser = await UserService.updateProfile(user._id.toString(), {
    name,
    profilePicture,
  });

  if (!updatedUser) {
    throw new ControllerError(404, 'User profile not found');
  }

  res.status(200).json({
    success: true,
    message: 'Profile updated successfully',
    data: {
      id: updatedUser._id,
      name: updatedUser.name,
      email: updatedUser.email,
      profilePicture: updatedUser.profilePicture,
      likedSongs: updatedUser.likedSongs?.map((id: any) => id.toString()) || [],
      createdAt: updatedUser.createdAt,
    },
  });
});

export const changePassword = controllerWrapper(async (req: Request, res: Response) => {
  const user = ensureAuth(req, res);
  if (!user) return;

  const { currentPassword, newPassword } = req.body;

  if (!newPassword || typeof newPassword !== 'string' || newPassword.length < 8) {
    throw new ControllerError(400, 'New password must be at least 8 characters long');
  }

  await AuthService.changePassword(
    user._id.toString(),
    typeof currentPassword === 'string' ? currentPassword : undefined,
    newPassword
  );

  res.status(200).json({
    success: true,
    message: 'Password updated successfully',
  });
});

export const deleteCurrentUser = controllerWrapper(async (req: Request, res: Response) => {
  const user = ensureAuth(req, res);
  if (!user) return;

  const { password } = req.body || {};

  await AuthService.deleteAccount(
    user._id.toString(),
    typeof password === 'string' ? password : undefined
  );

  clearAuthCookie(res);

  res.status(200).json({
    success: true,
    message: 'Account deleted successfully',
  });
});

export const getLikedSongs = controllerWrapper(async (req: Request, res: Response) => {
  const user = ensureAuth(req, res);
  if (!user) return;

  const songs = await UserService.getLikedSongs(user._id.toString());

  res.status(200).json({ success: true, data: songs });
});

export const likeSong = controllerWrapper(async (req: Request, res: Response) => {
  const user = ensureAuth(req, res);
  if (!user) return;

  const { songId } = req.params;
  const likedSongs = await UserService.likeSong(user._id.toString(), songId);

  res.status(200).json({
    success: true,
    message: 'Song added to liked songs',
    data: { likedSongs },
  });
});

export const unlikeSong = controllerWrapper(async (req: Request, res: Response) => {
  const user = ensureAuth(req, res);
  if (!user) return;

  const { songId } = req.params;
  const likedSongs = await UserService.unlikeSong(user._id.toString(), songId);

  res.status(200).json({
    success: true,
    message: 'Song removed from liked songs',
    data: { likedSongs },
  });
});

// Favorite Artists Handlers
export const addFavoriteArtist = controllerWrapper(async (req: Request, res: Response) => {
  const user = ensureAuth(req, res);
  if (!user) return;

  const { artistId } = req.params;
  const favoriteArtists = await UserService.addFavoriteArtist(user._id.toString(), artistId);

  res.status(200).json({
    success: true,
    message: 'Artist added to favorites',
    data: { favoriteArtists },
  });
});

export const removeFavoriteArtist = controllerWrapper(async (req: Request, res: Response) => {
  const user = ensureAuth(req, res);
  if (!user) return;

  const { artistId } = req.params;
  const favoriteArtists = await UserService.removeFavoriteArtist(user._id.toString(), artistId);

  res.status(200).json({
    success: true,
    message: 'Artist removed from favorites',
    data: { favoriteArtists },
  });
});

// Favorite Genres Handlers
export const addFavoriteGenre = controllerWrapper(async (req: Request, res: Response) => {
  const user = ensureAuth(req, res);
  if (!user) return;

  const { genreId } = req.params;
  const favoriteGenres = await UserService.addFavoriteGenre(user._id.toString(), genreId);

  res.status(200).json({
    success: true,
    message: 'Genre added to favorites',
    data: { favoriteGenres },
  });
});

export const removeFavoriteGenre = controllerWrapper(async (req: Request, res: Response) => {
  const user = ensureAuth(req, res);
  if (!user) return;

  const { genreId } = req.params;
  const favoriteGenres = await UserService.removeFavoriteGenre(user._id.toString(), genreId);

  res.status(200).json({
    success: true,
    message: 'Genre removed from favorites',
    data: { favoriteGenres },
  });
});

export const getUserPreferences = controllerWrapper(async (req: Request, res: Response) => {
  const user = ensureAuth(req, res);
  if (!user) return;

  const preferences = await UserService.getUserPreferences(user._id.toString());

  res.status(200).json({ success: true, data: preferences });
});

// Listening Profile & Analytics Handler
export const getListeningProfile = controllerWrapper(async (req: Request, res: Response) => {
  const user = ensureAuth(req, res);
  if (!user) return;

  const profile = await ListeningProfileService.getUserListeningProfile(user._id.toString());

  res.status(200).json({ success: true, data: profile });
});

export const getYearInReview = controllerWrapper(async (req: Request, res: Response) => {
  const user = ensureAuth(req, res);
  if (!user) return;

  const year = req.query.year === undefined ? new Date().getUTCFullYear() : Number(req.query.year);
  if (!Number.isInteger(year) || year < 2000 || year > 2100) {
    throw new ControllerError(400, 'year must be between 2000 and 2100');
  }

  const data = await YearInReviewService.getYearInReview(user._id.toString(), year);
  res.status(200).json({ success: true, data });
});
