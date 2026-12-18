"use client";

import { useState, type ComponentProps } from "react";
import { Eye, EyeOff } from "lucide-react";

// ComponentProps<"input"> includes `ref`: since React 19 a function
// component receives it as an ordinary prop (react-hook-form's register()
// passes one), so forwardRef isn't needed.
type PasswordInputProps = Omit<ComponentProps<"input">, "type">;

export default function PasswordInput(props: PasswordInputProps) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative">
      <input
        {...props}
        type={visible ? "text" : "password"}
        className="w-full rounded border border-zinc-300 px-4 py-3 pe-11 text-sm outline-none focus:border-sky-600 aria-[invalid=true]:border-red-600 dark:border-zinc-700 dark:bg-zinc-900 dark:aria-[invalid=true]:border-red-500"
      />
      {/* A toggle button: its name stays the same and aria-pressed says
          whether it is on, so a screen reader announces "show password,
          pressed" rather than a name that changes under the user. */}
      <button
        type="button"
        onClick={() => setVisible((current) => !current)}
        aria-label="نمایش رمز عبور"
        aria-pressed={visible}
        className="absolute inset-y-0 end-0 flex cursor-pointer items-center px-3 text-zinc-500 hover:text-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-300"
      >
        {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}
