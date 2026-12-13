import { ReactNode } from "react";

/**
 * template.tsx is a special Next.js file that creates a new instance (remounts)
 * on navigation, perfect for entering/exiting animations.
 */
export default function Template({ children }: { children: ReactNode }) {
  return (
    <div className="page-enter">
      {children}
    </div>
  );
}
