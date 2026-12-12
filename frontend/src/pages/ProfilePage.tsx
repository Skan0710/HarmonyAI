import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Heart, ListMusic, History, SlidersHorizontal, LogOut, Mail, CalendarDays, Camera, KeyRound, Trash2 } from 'lucide-react';
import { Breadcrumbs } from '../components/Breadcrumbs';
import { Seo } from '../components/Seo';
import { AnimatedLink } from '../components/ui/AnimatedLink';
import { useAuth } from '../hooks/useAuth';
import { useLikedSongsStore } from '../store/useLikedSongsStore';
import { fetchUserPlaylistsApi } from '../services/playlistService';
import { fetchListeningHistoryApi } from '../services/historyService';
import { EditProfilePictureModal } from '../components/EditProfilePictureModal';
import { ConfirmLogoutModal } from '../components/ConfirmLogoutModal';

export const ProfilePage: React.FC = () => {
  const { user, logout, changePassword, deleteAccount } = useAuth();
  const navigate = useNavigate();
  const likedSongs = useLikedSongsStore((state) => state.likedSongs);

  const [playlistCount, setPlaylistCount] = useState<number | null>(null);
  const [historyCount, setHistoryCount] = useState<number | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState<boolean>(false);
  const [isConfirmLogoutOpen, setIsConfirmLogoutOpen] = useState<boolean>(false);
  const [avatarError, setAvatarError] = useState<boolean>(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [passwordStatus, setPasswordStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteText, setDeleteText] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    setAvatarError(false);
  }, [user?.profilePicture]);

  useEffect(() => {
    (async () => {
      const [{ playlists }, { history }] = await Promise.all([
        fetchUserPlaylistsApi(),
        fetchListeningHistoryApi(200),
      ]);
      setPlaylistCount(playlists ? playlists.length : 0);
      setHistoryCount(history ? history.length : 0);
    })();
  }, []);

  const handleSignOut = () => {
    setIsConfirmLogoutOpen(false);
    logout();
    navigate('/login', { replace: true });
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      setPasswordStatus({ type: 'error', text: 'New password must be at least 8 characters long.' });
      return;
    }
    setIsChangingPassword(true);
    setPasswordStatus(null);
    const res = await changePassword(currentPassword, newPassword);
    setIsChangingPassword(false);
    if (res.ok) {
      setCurrentPassword('');
      setNewPassword('');
      setPasswordStatus({ type: 'success', text: 'Password updated successfully.' });
    } else {
      setPasswordStatus({ type: 'error', text: res.error || "Couldn't update password. Try again." });
    }
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (deleteText.trim().toUpperCase() !== 'DELETE') {
      setDeleteError('Type DELETE to confirm account deletion.');
      return;
    }
    setIsDeleting(true);
    setDeleteError(null);
    const res = await deleteAccount(deletePassword || undefined);
    setIsDeleting(false);
    if (res.ok) {
      navigate('/login', { replace: true });
    } else {
      setDeleteError(res.error || "Couldn't delete account. Try again.");
    }
  };

  const getInitials = (name?: string) => {
    if (!name) return 'U';
    return name
      .split(' ')
      .map((part) => part.charAt(0))
      .join('')
      .toUpperCase()
      .substring(0, 2);
  };

  const memberSince = user?.createdAt
    ? new Date(user.createdAt).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
    : null;

  const stats = [
    { label: 'Liked Songs', value: likedSongs.length, icon: Heart, to: '/liked-songs' },
    { label: 'Playlists', value: playlistCount, icon: ListMusic, to: '/playlists' },
    { label: 'Songs Played', value: historyCount, icon: History, to: '/history' },
  ];

  if (!user) return null;

  const hasValidPicture = Boolean(user.profilePicture && !avatarError);

  return (
    <div className="space-y-8 pb-16">
      <Seo title="Your Profile" description="View and manage your HarmonyAI profile, liked songs, playlists, and listening history." path="/profile" noIndex />
      <Breadcrumbs items={[{ label: 'Profile' }]} />

      {/* Header Hero Banner */}
      <div className="relative overflow-hidden rounded-[var(--radius-lg)] bg-surface-1 border border-border-subtle p-6 sm:p-10">
        <div className="relative z-10 flex flex-col sm:flex-row items-center sm:items-end gap-6">
          {/* Avatar with Hover Change Trigger */}
          <button
            type="button"
            onClick={() => setIsEditModalOpen(true)}
            aria-label="Change profile picture"
            className="group relative w-24 h-24 sm:w-32 sm:h-32 rounded-[var(--radius-lg)] overflow-hidden shrink-0 border border-border-subtle cursor-pointer shadow-lg"
            title="Change profile picture"
          >
            {hasValidPicture ? (
              <img
                src={user.profilePicture}
                alt={user.name}
                onError={() => setAvatarError(true)}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
              />
            ) : (
              <div className="w-full h-full bg-accent-wash text-accent flex items-center justify-center border border-accent/30 font-display">
                <span className="text-3xl sm:text-4xl font-semibold">{getInitials(user.name)}</span>
              </div>
            )}

            {/* Hover overlay with camera icon */}
            <div className="absolute inset-0 bg-black/60 backdrop-blur-[2px] opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity flex flex-col items-center justify-center text-white gap-1">
              <Camera size={20} />
              <span className="text-[10px] font-semibold tracking-wide uppercase">Change</span>
            </div>
          </button>

          <div className="flex-1 text-center sm:text-left space-y-2">
            <span className="px-3 py-1 bg-accent-wash text-accent text-xs font-bold uppercase tracking-wider rounded-[var(--radius-pill)] border border-accent/30">
              Your Account
            </span>
            <h1 className="font-display text-3xl sm:text-5xl text-text-primary tracking-tight">{user.name}</h1>
            <div className="flex flex-col sm:flex-row items-center sm:items-center gap-1.5 sm:gap-4 text-text-tertiary text-xs sm:text-sm">
              <span className="flex items-center gap-1.5">
                <Mail size={13} strokeWidth={1.75} />
                {user.email}
              </span>
              {memberSince && (
                <span className="flex items-center gap-1.5">
                  <CalendarDays size={13} strokeWidth={1.75} />
                  Member since {memberSince}
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              onClick={() => setIsEditModalOpen(true)}
              className="px-4 py-2.5 bg-surface-2 hover:bg-surface-3 text-text-primary font-medium text-sm rounded-[var(--radius-pill)] border border-border-subtle transition-colors flex items-center gap-2 cursor-pointer"
            >
              <Camera size={15} strokeWidth={1.75} />
              Change Picture
            </button>

            <button
              type="button"
              onClick={() => setIsConfirmLogoutOpen(true)}
              className="px-4 py-2.5 bg-danger/10 hover:bg-danger/20 text-danger border border-danger/30 hover:border-danger/50 font-medium text-sm rounded-[var(--radius-pill)] transition-colors flex items-center gap-2 cursor-pointer shadow-sm active:scale-[0.98]"
            >
              <LogOut size={15} strokeWidth={2} />
              Log Out
            </button>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="px-1">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {stats.map(({ label, value, icon: Icon, to }) => (
            <button
              key={label}
              onClick={() => navigate(to)}
              className="group text-left bg-surface-1 hover:bg-surface-2 border border-border-subtle rounded-[var(--radius-lg)] p-5 transition-colors cursor-pointer"
            >
              <div className="w-10 h-10 rounded-[var(--radius-md)] bg-accent-wash text-accent flex items-center justify-center mb-4">
                <Icon size={18} strokeWidth={1.75} />
              </div>
              <p className="font-display text-3xl text-text-primary tabular-nums">
                {value === null ? (
                  <span className="inline-block h-8 w-12 bg-surface-2 rounded animate-pulse align-middle" />
                ) : (
                  value
                )}
              </p>
              <p className="text-xs text-text-tertiary mt-1 font-medium group-hover:text-text-secondary transition-colors">
                {label}
              </p>
            </button>
          ))}
        </div>
      </div>

      {/* Manage preferences */}
      <div className="px-1">
        <div className="bg-surface-1 border border-border-subtle rounded-[var(--radius-lg)] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-11 h-11 rounded-[var(--radius-md)] bg-gold-wash text-gold flex items-center justify-center shrink-0">
              <SlidersHorizontal size={18} strokeWidth={1.75} />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-text-primary">Taste preferences</h2>
              <p className="text-xs text-text-tertiary mt-0.5">Manage your favorite artists and genres</p>
            </div>
          </div>
          <AnimatedLink to="/preferences" className="text-sm font-medium text-accent hover:text-accent-strong shrink-0">
            Open Preferences
          </AnimatedLink>
        </div>
      </div>

      {/* Account & Security */}
      <div className="px-1 grid grid-cols-1 lg:grid-cols-2 gap-4">
        <form
          onSubmit={handleChangePassword}
          className="bg-surface-1 border border-border-subtle rounded-[var(--radius-lg)] p-6 space-y-4"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-[var(--radius-md)] bg-accent-wash text-accent flex items-center justify-center shrink-0">
              <KeyRound size={17} strokeWidth={1.75} />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-text-primary">Change password</h2>
              <p className="text-xs text-text-tertiary">Leave current password blank if you signed up via Google/Discord</p>
            </div>
          </div>

          {passwordStatus && (
            <div
              role="status"
              className={`p-3 rounded-[var(--radius-sm)] text-xs ${
                passwordStatus.type === 'success'
                  ? 'bg-accent-wash text-accent'
                  : 'bg-danger-wash text-danger'
              }`}
            >
              {passwordStatus.text}
            </div>
          )}

          <div className="space-y-3">
            <input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Current password (if set)"
              autoComplete="current-password"
              className="w-full px-3.5 py-2.5 bg-surface-2 border border-text-tertiary rounded-[var(--radius-sm)] text-text-primary text-sm focus:outline-none focus:border-border-strong placeholder-text-tertiary"
            />
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="New password (min 8 characters)"
              autoComplete="new-password"
              className="w-full px-3.5 py-2.5 bg-surface-2 border border-text-tertiary rounded-[var(--radius-sm)] text-text-primary text-sm focus:outline-none focus:border-border-strong placeholder-text-tertiary"
            />
          </div>

          <button
            type="submit"
            disabled={isChangingPassword || newPassword.length < 8}
            className="px-4 py-2.5 bg-accent hover:bg-accent-strong disabled:opacity-50 text-text-on-accent font-medium text-sm rounded-[var(--radius-pill)] transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            {isChangingPassword ? 'Updating…' : 'Update Password'}
          </button>
        </form>

        <div className="bg-surface-1 border border-danger/25 rounded-[var(--radius-lg)] p-6 space-y-4 flex flex-col justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-[var(--radius-md)] bg-danger-wash text-danger flex items-center justify-center shrink-0">
              <Trash2 size={17} strokeWidth={1.75} />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-text-primary">Delete account</h2>
              <p className="text-xs text-text-tertiary">Permanently remove your account, playlists, and Music DNA</p>
            </div>
          </div>

          {!showDeleteConfirm ? (
            <div>
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(true)}
                className="px-4 py-2.5 bg-danger/10 hover:bg-danger/20 text-danger border border-danger/30 font-medium text-sm rounded-[var(--radius-pill)] transition-colors cursor-pointer"
              >
                Delete My Account
              </button>
            </div>
          ) : (
            <form onSubmit={handleDeleteAccount} className="space-y-3">
              {deleteError && (
                <div role="alert" className="p-3 bg-danger-wash rounded-[var(--radius-sm)] text-danger text-xs">
                  {deleteError}
                </div>
              )}
              <input
                type="text"
                required
                value={deleteText}
                onChange={(e) => setDeleteText(e.target.value)}
                placeholder='Type "DELETE" to confirm'
                className="w-full px-3.5 py-2.5 bg-surface-2 border border-text-tertiary rounded-[var(--radius-sm)] text-text-primary text-sm focus:outline-none focus:border-danger/60 placeholder-text-tertiary"
              />
              <input
                type="password"
                value={deletePassword}
                onChange={(e) => setDeletePassword(e.target.value)}
                placeholder="Password (required if you have a password)"
                autoComplete="current-password"
                className="w-full px-3.5 py-2.5 bg-surface-2 border border-text-tertiary rounded-[var(--radius-sm)] text-text-primary text-sm focus:outline-none focus:border-danger/60 placeholder-text-tertiary"
              />
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={isDeleting || deleteText.trim().toUpperCase() !== 'DELETE'}
                  className="px-4 py-2 bg-danger hover:opacity-90 disabled:opacity-50 text-white font-medium text-sm rounded-[var(--radius-pill)] transition-opacity cursor-pointer disabled:cursor-not-allowed"
                >
                  {isDeleting ? 'Deleting…' : 'Confirm Delete'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowDeleteConfirm(false);
                    setDeleteText('');
                    setDeletePassword('');
                    setDeleteError(null);
                  }}
                  className="px-4 py-2 bg-surface-2 hover:bg-surface-3 text-text-secondary text-sm rounded-[var(--radius-pill)] transition-colors cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>
      </div>

      {/* Edit Profile Picture Modal */}
      <EditProfilePictureModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        currentPicture={user.profilePicture}
        userName={user.name}
      />

      {/* Confirm Logout Modal */}
      <ConfirmLogoutModal
        isOpen={isConfirmLogoutOpen}
        onConfirm={handleSignOut}
        onClose={() => setIsConfirmLogoutOpen(false)}
      />
    </div>
  );
};
