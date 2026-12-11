const email = (import.meta.env.VITE_SUPPORT_EMAIL as string | undefined)?.trim();

/** Where people can reach whoever runs this deployment. */
export const SUPPORT = email
  ? { href: `mailto:${email}`, label: email }
  : { href: 'https://github.com/Skan0710/HarmonyAI/issues', label: 'our GitHub issues page' };
