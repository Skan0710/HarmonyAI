import { useAuthStore } from '../store/useAuthStore';

export const useAuth = () => {
  const {
    user,
    isAuthenticated,
    isLoading,
    isInitializing,
    error,
    pendingVerificationEmail,
    login,
    register,
    verifyEmail,
    resendVerification,
    forgotPassword,
    resetPassword,
    changePassword,
    deleteAccount,
    clearPendingVerification,
    logout,
    fetchCurrentUser,
    clearError,
  } = useAuthStore();

  return {
    user,
    isAuthenticated,
    isLoading,
    isInitializing,
    error,
    pendingVerificationEmail,
    login,
    register,
    verifyEmail,
    resendVerification,
    forgotPassword,
    resetPassword,
    changePassword,
    deleteAccount,
    clearPendingVerification,
    logout,
    fetchCurrentUser,
    clearError,
  };
};
