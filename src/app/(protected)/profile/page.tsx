import { ProfileSettings } from "@/components/profile/profile-settings";
import { requireUser } from "@/lib/lms/guards";

export default async function ProfilePage() {
  const user = await requireUser();

  return (
    <ProfileSettings initialUser={user} />
  );
}
