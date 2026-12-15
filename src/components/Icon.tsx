const PATHS = {
  bolt: "M13 3L5 13.500h6L10.500 21 19 10.500h-6z",
  layers: "M12 4l8 4.500-8 4.500-8-4.500zM4 12.500l8 4.500 8-4.500M4 16.500l8 4.500 8-4.500",
  down: "M12 5v14M6 13l6 6 6-6",
  work: "M4 8h16v11H4zM9 8V5h6v3M4 13h16",
  money: "M4 7h16v11H4zM12 15a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5zM7 10.500h.01M17 14.500h.01",
  pen: "M4 20l1-4.500L16 4.500l3.500 3.500L8.500 19zM13.500 7l3.500 3.500",
  home: "M4 11l8-7 8 7v9h-5.500v-6h-5v6H4z",
  idea: "M9 17.500h6M10 20.500h4M12 3.500a6 6 0 0 0-3.500 10.900c.500.400.800 1 .800 1.600h5.400c0-.600.300-1.200.800-1.600A6 6 0 0 0 12 3.500z",
  menu: "M4 7h16M4 12h16M4 17h10",
  plus: "M12 5v14M5 12h14",
  send: "M12 19V5M6 11l6-6 6 6",
  stop: "M7 7h10v10H7z",
  close: "M6 6l12 12M18 6L6 18",
  copy: "M9 9h10v10H9zM5 15V5h10",
  check: "M5 12.5l4.5 4.5L19 7.5",
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4",
  more: "M6 12h.01M12 12h.01M18 12h.01",
  edit: "M5 19h3.5L19 8.5 15.5 5 5 15.5zM13 7.5L16.5 11",
  trash: "M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12",
  eye: "M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6zM12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z",
  eyeOff: "M4 4l16 16M9.5 6.4A9 9 0 0 1 12 6c5.500 0 9 6 9 6a16 16 0 0 1-2.800 3.300M6 8.200A16 16 0 0 0 3 12s3.500 6 9 6a9 9 0 0 0 3.500-.700",
  settings: "M4 8h9M17 8h3M4 16h3M11 16h9M15 10.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5zM9 18.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z",
} as const;

export function Icon({ name, size = 22 }: { name: keyof typeof PATHS; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill={name === "stop" ? "currentColor" : "none"} stroke="currentColor"
      strokeWidth={name === "more" ? 3 : 1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
