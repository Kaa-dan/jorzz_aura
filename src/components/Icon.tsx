type IconName =
  | "shield"
  | "leaf"
  | "spark"
  | "gift"
  | "bag"
  | "menu"
  | "close"
  | "plus"
  | "minus"
  | "chevron"
  | "truck"
  | "drop"
  | "search"
  | "arrow"
  | "arrow-left"
  | "check"
  | "filter"
  | "grid2"
  | "grid4"
  | "box"
  | "return"
  | "lock"
  | "star";

const paths: Record<IconName, React.ReactNode> = {
  shield: <path d="M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6l7-3zm-3 9l2 2 4-4" />,
  leaf: <path d="M5 19c0-8 5-13 14-14-1 9-6 14-14 14zm0 0l7-7" />,
  spark: <path d="M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2L12 3z" />,
  gift: <path d="M4 10h16v10H4V10zm-1-3h18v3H3V7zm9 0v13M12 7c-1-3-5-4-5-1.5S11 7 12 7zm0 0c1-3 5-4 5-1.5S13 7 12 7z" />,
  bag: <path d="M5 8h14l-1 12H6L5 8zm4 0V6a3 3 0 016 0v2" />,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  chevron: <path d="M6 9l6 6 6-6" />,
  truck: <path d="M3 6h11v10H3V6zm11 4h4l3 3v3h-7v-6zM7 19a1.5 1.5 0 100-3 1.5 1.5 0 000 3zm10 0a1.5 1.5 0 100-3 1.5 1.5 0 000 3z" />,
  drop: <path d="M12 3s6 6.5 6 11a6 6 0 01-12 0c0-4.5 6-11 6-11z" />,
  search: <path d="M11 18a7 7 0 100-14 7 7 0 000 14zm9 2l-4-4" />,
  arrow: <path d="M4 12h16m-6-6l6 6-6 6" />,
  "arrow-left": <path d="M20 12H4m6-6l-6 6 6 6" />,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  filter: <path d="M4 7h10m4 0h2M4 17h4m4 0h8M16 5v4M10 15v4" />,
  grid2: <path d="M4 4h7v16H4zM13 4h7v16h-7z" />,
  grid4: <path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" />,
  box: <path d="M4 8l8-4 8 4v8l-8 4-8-4V8zm0 0l8 4 8-4m-8 4v8" />,
  return: <path d="M9 14l-5-5 5-5M4 9h10a6 6 0 010 12h-3" />,
  lock: <path d="M6 11h12v9H6v-9zm2 0V8a4 4 0 018 0v3" />,
  star: <path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9L12 3.5z" />,
};

export function Icon({ name, className = "h-5 w-5" }: { name: IconName; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.4}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  );
}
