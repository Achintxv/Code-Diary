import { redirect } from "next/navigation";
import { getCurrentUserFromCookies } from "@/lib/auth";
import DashboardShell from "@/components/dashboard/DashboardShell";

export default async function DashboardPage() {
  const user = await getCurrentUserFromCookies();

  if (!user) {
    redirect("/login");
  }

  return (
    <DashboardShell
      user={{
        id: String(user._id),
        name: user.name,
        email: user.email,
        role: user.role,
        color: user.color,
      }}
    />
  );
}
