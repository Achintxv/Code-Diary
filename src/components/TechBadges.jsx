// Small read-only chips for a project's tech stack.
export default function TechBadges({ techStack = [], limit, className = "" }) {
  if (!techStack.length) return null;

  const shown = limit ? techStack.slice(0, limit) : techStack;
  const rest = techStack.length - shown.length;

  return (
    <div className={`flex flex-wrap gap-1 ${className}`}>
      {shown.map((tech) => (
        <span
          key={tech}
          className="rounded-md border border-zinc-700/60 bg-zinc-800/70 px-1.5 py-0.5 text-[10px] font-medium text-zinc-300"
        >
          {tech}
        </span>
      ))}
      {rest > 0 && (
        <span className="rounded-md px-1 py-0.5 text-[10px] text-zinc-500">
          +{rest}
        </span>
      )}
    </div>
  );
}
