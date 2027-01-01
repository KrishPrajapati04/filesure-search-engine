export function Footer() {
  return (
    <footer className="footer-shell">
      <div className="container workspace-footer">
        <div className="footer-main">
          <div className="footer-identity"><div className="footer-brand"><strong>FilePick</strong><span>Company directory</span></div><span>Built by Krish Prajapati</span></div>
          <nav className="footer-links" aria-label="Developer links">
            <a href="https://github.com/KrishPrajapati04/filesure-search-engine" target="_blank" rel="noopener noreferrer" aria-label="FilePick project on GitHub (opens in a new tab)">GitHub</a>
            <a href="https://www.linkedin.com/in/krish-prajapati-407a69284/" target="_blank" rel="noopener noreferrer" aria-label="Krish Prajapati on LinkedIn (opens in a new tab)">LinkedIn</a>
          </nav>
        </div>
        <p className="footer-disclaimer">Sample company data for demonstration. Not a live registry.</p>
      </div>
    </footer>
  )
}
