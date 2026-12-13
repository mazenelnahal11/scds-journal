import React, { ReactNode } from "react";

interface FadeInProps {
  children: ReactNode;
  delay?: number;
  className?: string;
  as?: keyof React.JSX.IntrinsicElements;
}

export function FadeIn({ children, delay = 0, className = "", as = "div" }: FadeInProps) {
  return React.createElement(as, { className: `${className} page-enter`, style: { animationDelay: `${delay}s` } }, children);
}

export function FadeInScale({ children, delay = 0, className = "", as = "div" }: FadeInProps) {
  return <FadeIn delay={delay} className={className} as={as}>{children}</FadeIn>;
}
