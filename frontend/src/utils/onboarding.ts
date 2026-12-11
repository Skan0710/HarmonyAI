const key = (userId: string) => `harmonyai_onboarded:${userId}`;

export const hasSeenWelcome = (userId: string): boolean => localStorage.getItem(key(userId)) !== null;

export const markWelcomeSeen = (userId: string): void => localStorage.setItem(key(userId), '1');
