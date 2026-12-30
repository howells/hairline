import { useState } from "react";

import { partsFor, roles } from "../gallery/catalog";

const groups = roles.map((role) => ({
  count: partsFor(role).flatMap((group) => group.parts).length,
  name: role[0].toUpperCase() + role.slice(1),
  role,
}));

const choices = [
  {
    count: groups.reduce((total, g) => total + g.count, 0),
    name: "All",
    role: "",
  },
  ...groups,
];

export const KitRoles = () => {
  const [role, setRole] = useState("");

  return (
    <section aria-label="Kit components" className="text-small">
      <fieldset className="border-rule hidden min-h-16 flex-wrap items-center gap-x-7 border-b px-10 py-2 md:flex">
        <legend className="sr-only">Role</legend>
        {choices.map((choice) => (
          <label
            className="relative flex min-h-11 cursor-pointer items-center"
            key={choice.role}
          >
            <input
              checked={role === choice.role}
              className="peer sr-only"
              name="role"
              onChange={() => {
                setRole(choice.role);
              }}
              type="radio"
              value={choice.role}
            />
            <span className="text-muted peer-checked:text-text peer-checked:border-ink peer-focus-visible:outline-muted flex h-8 items-center gap-1.5 border-b border-transparent peer-checked:font-medium peer-focus-visible:outline-1 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-solid">
              {choice.name}{" "}
              <span className="text-tick tabular-nums">{choice.count}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <label className="border-rule flex h-13 items-center border-b px-6 md:hidden">
        <span className="text-muted w-22">Role</span>
        <select
          className="focus-visible:outline-muted text-control h-11 flex-1 focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-solid"
          onChange={(e) => {
            setRole(e.target.value);
          }}
          value={role}
        >
          {choices.map((choice) => (
            <option key={choice.role} value={choice.role}>
              {choice.name} ({choice.count})
            </option>
          ))}
        </select>
      </label>
      {role === "" ? null : (
        <dl className="border-rule divide-grid divide-y border-b px-6 py-3 md:px-10">
          {partsFor(role).map((group) => (
            <div
              className="grid gap-x-6 gap-y-1 py-2.5 md:grid-cols-[300px_1fr]"
              key={group.parts[0]}
            >
              <dt className="wrap-anywhere">{group.parts.join(", ")}</dt>
              <dd className="text-muted">{group.semantics}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
};
