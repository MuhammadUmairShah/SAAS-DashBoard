export async function resolveUserProfile(user, getProfile) {
  if (!user?.uid) throw new Error('Your Firebase user session is missing a user ID. Sign in again.');
  const profile = await getProfile(user.uid);
  if (!profile) throw new Error('Your account profile could not be found.');
  return profile;
}
