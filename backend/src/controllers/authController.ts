import { Request, Response } from 'express';
import { AuthService } from '../services/authService.js';
import { controllerWrapper, ControllerError } from '../utils/controllerHelpers.js';
import { setAuthCookie, clearAuthCookie } from '../utils/authCookie.js';
import { isValidHttpUrl } from '../utils/validators.js';
import { validateEmailDeliverability } from '../utils/emailValidator.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const OTP_REGEX = /^\d{6}$/;

export const register = controllerWrapper(async (req: Request, res: Response) => {
  const { name, email, password, profilePicture } = req.body;

  if (!name || typeof name !== 'string' || !name.trim()) {
    throw new ControllerError(400, 'Name is required');
  }

  if (!email || typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
    throw new ControllerError(400, 'A valid email address is required');
  }

  if (!password || typeof password !== 'string' || password.length < 8) {
    throw new ControllerError(400, 'Password must be at least 8 characters long');
  }

  if (!isValidHttpUrl(profilePicture)) {
    throw new ControllerError(400, 'profilePicture must be a valid http(s) URL');
  }

  const normalizedEmail = email.trim().toLowerCase();
  const emailIssue = await validateEmailDeliverability(normalizedEmail);
  if (emailIssue) {
    throw new ControllerError(400, emailIssue);
  }

  const result = await AuthService.register({
    name: name.trim(),
    email: normalizedEmail,
    password,
    profilePicture,
  });

  res.status(201).json({
    success: true,
    message: 'Verification code sent to your email',
    data: result,
  });
});

export const verifyEmail = controllerWrapper(async (req: Request, res: Response) => {
  const { email, code } = req.body;

  if (!email || typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
    throw new ControllerError(400, 'A valid email address is required');
  }

  if (!code || typeof code !== 'string' || !OTP_REGEX.test(code.trim())) {
    throw new ControllerError(400, 'Please enter the 6-digit verification code');
  }

  const result = await AuthService.verifyEmail(email.trim().toLowerCase(), code.trim());

  setAuthCookie(res, result.token);

  res.status(200).json({
    success: true,
    message: 'Email verified successfully',
    data: { user: result.user, token: result.token },
  });
});

export const resendVerification = controllerWrapper(async (req: Request, res: Response) => {
  const { email } = req.body;

  if (!email || typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
    throw new ControllerError(400, 'A valid email address is required');
  }

  await AuthService.resendVerification(email.trim().toLowerCase());

  res.status(200).json({
    success: true,
    message: 'A new verification code has been sent to your email',
  });
});

export const forgotPassword = controllerWrapper(async (req: Request, res: Response) => {
  const { email } = req.body;

  if (!email || typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
    throw new ControllerError(400, 'A valid email address is required');
  }

  await AuthService.requestPasswordReset(email.trim().toLowerCase());

  res.status(200).json({
    success: true,
    message: 'If an account exists for that email, a password reset code has been sent.',
  });
});

export const resetPassword = controllerWrapper(async (req: Request, res: Response) => {
  const { email, code, newPassword } = req.body;

  if (!email || typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
    throw new ControllerError(400, 'A valid email address is required');
  }

  if (!code || typeof code !== 'string' || !OTP_REGEX.test(code.trim())) {
    throw new ControllerError(400, 'Please enter the 6-digit reset code');
  }

  if (!newPassword || typeof newPassword !== 'string' || newPassword.length < 8) {
    throw new ControllerError(400, 'New password must be at least 8 characters long');
  }

  await AuthService.resetPassword(email.trim().toLowerCase(), code.trim(), newPassword);

  res.status(200).json({
    success: true,
    message: 'Password reset successfully. You can now sign in.',
  });
});

export const login = controllerWrapper(async (req: Request, res: Response) => {
  const { email, password } = req.body;

  if (!email || typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
    throw new ControllerError(400, 'A valid email address is required');
  }

  if (!password || typeof password !== 'string') {
    throw new ControllerError(400, 'Password is required');
  }

  const result = await AuthService.login({
    email: email.trim().toLowerCase(),
    password,
  });

  setAuthCookie(res, result.token);

  res.status(200).json({
    success: true,
    message: 'Login successful',
    data: { user: result.user, token: result.token },
  });
});

export const getMe = controllerWrapper(async (req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    data: {
      user: req.user,
    },
  });
});

export const logout = controllerWrapper(async (_req: Request, res: Response) => {
  clearAuthCookie(res);
  res.status(200).json({
    success: true,
    message: 'Logged out successfully',
  });
});
