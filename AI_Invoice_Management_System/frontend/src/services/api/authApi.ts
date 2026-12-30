import type { UserRole, UserStatus } from '../../types/common';
import { apiRequest, clearStoredTokens, getStoredRefreshToken, storeTokens } from './apiClient';

export interface AuthUserDto {
  id: string;
  email: string;
  fullName: string;
  phone?: string | null;
  department?: string | null;
  role: UserRole;
  status: UserStatus;
  mustChangePassword: boolean;
  lastLoginAt?: string | null;
  createdAt?: string | null;
}

export interface AuthResponseDto {
  tokenType: string;
  accessToken: string;
  expiresInSeconds: number;
  refreshToken: string;
  user: AuthUserDto;
}

export async function loginApi(email: string, password: string): Promise<AuthResponseDto> {
  const data = await apiRequest<AuthResponseDto>('/auth/login', {
    method: 'POST',
    skipAuth: true,
    body: JSON.stringify({ email, password }),
  });
  storeTokens(data.accessToken, data.refreshToken);
  return data;
}

export async function getMeApi(): Promise<AuthUserDto> {
  return apiRequest<AuthUserDto>('/auth/me');
}

export async function logoutApi(): Promise<void> {
  const refreshToken = getStoredRefreshToken();
  try {
    await apiRequest<void>('/auth/logout', {
      method: 'POST',
      body: JSON.stringify({ refreshToken }),
    });
  } finally {
    clearStoredTokens();
  }
}
