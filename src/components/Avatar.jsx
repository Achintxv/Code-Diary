import { readableTextColor, resolveColor } from "@/lib/roles";

// Round initial badge in a user's chosen colour.
export default function Avatar({ user, size = 28, className = "" }) {
  const color = resolveColor(user);
  const initial = (user?.name || "?").trim().charAt(0).toUpperCase() || "?";

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold ${className}`}
      style={{
        width: size,
        height: size,
        fontSize: Math.max(10, Math.round(size * 0.42)),
        background: color,
        color: readableTextColor(color),
      }}
      title={user?.name}
    >
      {initial}
    </span>
  );
}
