/**
 * Emails opted-in users their not-yet-sent new-release notifications.
 * Run weekly from a scheduler: npm run digest:releases
 */
import dotenv from 'dotenv';
dotenv.config();

async function run() {
  if (!process.env.BREVO_API_KEY?.trim() || !process.env.BREVO_SENDER_EMAIL?.trim()) {
    console.error('BREVO_API_KEY and BREVO_SENDER_EMAIL are required to send the digest.');
    process.exit(1);
  }

  const { supabase } = await import('../config/supabase.js');
  const { NotificationService } = await import('../services/notificationService.js');
  const { sendReleaseDigestEmail } = await import('../services/emailService.js');
  const db = supabase as any;

  const { data: users, error } = await db
    .from('users')
    .select('id, name, email')
    .eq('release_digest_opt_in', true)
    .eq('email_verified', true);
  if (error) throw new Error(error.message);

  let sent = 0;
  for (const user of users || []) {
    try {
      await NotificationService.refreshReleaseNotifications(user.id);
      const { data: pending } = await db
        .from('notifications')
        .select('id, title, body')
        .eq('user_id', user.id)
        .eq('type', 'new_release')
        .is('emailed_at', null)
        .limit(20);
      if (!pending?.length) continue;

      await sendReleaseDigestEmail({
        toEmail: user.email,
        toName: user.name,
        releases: pending.map((p: any) => `${p.title}: ${p.body}`),
      });
      await db
        .from('notifications')
        .update({ emailed_at: new Date().toISOString() })
        .in('id', pending.map((p: any) => p.id));
      sent += 1;
    } catch (err) {
      console.error(`Digest failed for user ${user.id}:`, err instanceof Error ? err.message : err);
    }
  }
  console.log(`Sent ${sent} release digest(s).`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
