export function Icon({ name }: { name: 'search' | 'copy' | 'check' | 'close' | 'left' | 'right' | 'down' }) {
  const paths = {
    search: 'M21 21l-5-5M10.5 3a7.5 7.5 0 1 0 0 15 7.5 7.5 0 0 0 0-15',
    copy: 'M9 9h11v12H9zM15 9V3H3v12h6', check: 'M5 12l4 4L19 6',
    close: 'M6 6l12 12M6 18L18 6', left: 'M15 5l-7 7 7 7', right: 'M9 5l7 7-7 7',
    down: 'M6 9l6 6 6-6',
  }
  return <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>
}
