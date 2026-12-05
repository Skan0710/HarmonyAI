import { Request, Response } from 'express';
import { supabase } from '../config/supabase.js';
import {
  TasteCompareService,
  compareTaste,
  createInviteToken,
  readInviteToken,
} from '../services/tasteCompareService.js';
import { listenRooms, RoomState, RoomView } from '../services/listenRoomService.js';
import { ScrobbleService } from '../services/scrobbleService.js';
import { SongService } from '../services/songService.js';
import { controllerWrapper, ensureAuth, ControllerError, sendSuccess } from '../utils/controllerHelpers.js';
import { isValidObjectId } from '../utils/validators.js';

export const createTasteInvite = controllerWrapper(async (req: Request, res: Response) => {
  const user = ensureAuth(req, res);
  if (!user) return;
  sendSuccess(res, { token: createInviteToken(user._id.toString()) });
});

export const compareWithInviter = controllerWrapper(async (req: Request, res: Response) => {
  const user = ensureAuth(req, res);
  if (!user) return;
  const inviterId = readInviteToken(req.params.token);
  if (!inviterId) throw new ControllerError(400, 'This invite link is invalid or has expired');
  if (inviterId === user._id.toString()) {
    throw new ControllerError(400, 'This is your own invite link. Send it to a friend.');
  }

  const { data: inviter } = await (supabase as any).from('users').select('name').eq('id', inviterId).maybeSingle();
  if (!inviter) throw new ControllerError(404, 'That account no longer exists');

  const [mine, theirs] = await Promise.all([
    TasteCompareService.loadVector(user._id.toString()),
    TasteCompareService.loadVector(inviterId),
  ]);
  sendSuccess(res, { friendName: inviter.name, ...compareTaste(mine, theirs) });
});

const withSong = async (view: RoomView) => ({
  ...view,
  song: !view.isHost && view.state.songId ? await SongService.getSongById(view.state.songId) : null,
});

export const createRoom = controllerWrapper(async (req: Request, res: Response) => {
  const user = ensureAuth(req, res);
  if (!user) return;
  sendSuccess(res, await withSong(listenRooms.create(user._id.toString(), user.name)), 201);
});

export const joinRoom = controllerWrapper(async (req: Request, res: Response) => {
  const user = ensureAuth(req, res);
  if (!user) return;
  sendSuccess(res, await withSong(listenRooms.join(req.params.code, user._id.toString(), user.name)));
});

export const readRoom = controllerWrapper(async (req: Request, res: Response) => {
  const user = ensureAuth(req, res);
  if (!user) return;
  sendSuccess(res, await withSong(listenRooms.read(req.params.code, user._id.toString())));
});

export const updateRoom = controllerWrapper(async (req: Request, res: Response) => {
  const user = ensureAuth(req, res);
  if (!user) return;
  const { songId, positionSec, isPlaying, playbackRate } = req.body || {};
  if (songId !== null && !isValidObjectId(songId)) throw new ControllerError(400, 'Invalid songId');
  if (!Number.isFinite(positionSec) || positionSec < 0 || typeof isPlaying !== 'boolean') {
    throw new ControllerError(400, 'Invalid playback state');
  }
  const state: RoomState = {
    songId,
    positionSec,
    isPlaying,
    playbackRate: Number.isFinite(playbackRate) && playbackRate >= 0.25 && playbackRate <= 2 ? playbackRate : 1,
  };
  sendSuccess(res, await withSong(listenRooms.update(req.params.code, user._id.toString(), state)));
});

export const leaveRoom = controllerWrapper(async (req: Request, res: Response) => {
  const user = ensureAuth(req, res);
  if (!user) return;
  listenRooms.leave(req.params.code, user._id.toString());
  sendSuccess(res, { ok: true });
});

export const getIntegrations = controllerWrapper(async (req: Request, res: Response) => {
  const user = ensureAuth(req, res);
  if (!user) return;
  sendSuccess(res, await ScrobbleService.status(user._id.toString()));
});

const requireToken = (req: Request): string => {
  const { token } = req.body || {};
  if (typeof token !== 'string' || !token.trim() || token.length > 200) {
    throw new ControllerError(400, 'token is required');
  }
  return token.trim();
};

export const connectListenBrainz = controllerWrapper(async (req: Request, res: Response) => {
  const user = ensureAuth(req, res);
  if (!user) return;
  sendSuccess(res, await ScrobbleService.connectListenBrainz(user._id.toString(), requireToken(req)));
});

export const startLastfm = controllerWrapper(async (req: Request, res: Response) => {
  const user = ensureAuth(req, res);
  if (!user) return;
  sendSuccess(res, await ScrobbleService.startLastfm());
});

export const completeLastfm = controllerWrapper(async (req: Request, res: Response) => {
  const user = ensureAuth(req, res);
  if (!user) return;
  sendSuccess(res, await ScrobbleService.completeLastfm(user._id.toString(), requireToken(req)));
});

export const disconnectIntegration = controllerWrapper(async (req: Request, res: Response) => {
  const user = ensureAuth(req, res);
  if (!user) return;
  const { provider } = req.params;
  if (provider !== 'listenbrainz' && provider !== 'lastfm') throw new ControllerError(400, 'Unknown provider');
  await ScrobbleService.disconnect(user._id.toString(), provider);
  sendSuccess(res, { ok: true });
});

export const scrobble = controllerWrapper(async (req: Request, res: Response) => {
  const user = ensureAuth(req, res);
  if (!user) return;
  const { songId, playedSeconds } = req.body || {};
  if (!isValidObjectId(songId)) throw new ControllerError(400, 'Invalid songId');
  const seconds = Number.isFinite(playedSeconds) ? Math.min(Math.max(playedSeconds, 0), 3600) : 0;
  sendSuccess(res, await ScrobbleService.scrobble(user._id.toString(), songId, seconds));
});
