"use client";

import { ACTORS } from "@/lib/users";
import { useCurrentUser } from "./CurrentUserContext";

export default function UserSwitcher() {
  const { actorId, setActorId } = useCurrentUser();
  const current = ACTORS.find((a) => a.id === actorId);

  return (
    <label className="flex items-center gap-2 text-sm text-slate-600">
      <span className="hidden sm:inline">Viewing as</span>
      <select
        className="rounded-md border border-slate-300 bg-white px-2 py-1 text-sm font-medium text-slate-900"
        value={actorId}
        onChange={(e) => setActorId(e.target.value)}
        title="Switch persona to see how the workbench and SoD enforcement behave for different roles"
      >
        {ACTORS.map((a) => (
          <option key={a.id} value={a.id}>
            {a.name} — {a.role}
          </option>
        ))}
      </select>
      {current && (
        <span className="hidden text-xs text-slate-400 md:inline">{current.department}</span>
      )}
    </label>
  );
}
