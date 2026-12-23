import FooterTools from '@/components/FooterTools';
import LogoMark from '@/components/LogoMark';

export default function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="site-footer">
      <div className="site-wrap footer-inner">
        <div className="footer-brand">
          <LogoMark className="footer-logo" />
          <span>&copy; {currentYear} Benedict Chacko Mathew</span>
          <span style={{ color: 'var(--border-strong)' }}>/</span>
          <span style={{ color: 'var(--muted)', letterSpacing: '0.04em', textTransform: 'none' }}>
            Built with intention
          </span>
        </div>

        <nav className="footer-nav" aria-label="Elsewhere">
          <a href="https://github.com/The-Peacemaker" target="_blank" rel="noopener noreferrer">
            <span className="nf nf-md-github" aria-hidden="true" />
            GitHub
          </a>
          <a href="mailto:benedictcm1@gmail.com">
            <span className="nf nf-md-email_fast_outline" aria-hidden="true" />
            Email
          </a>
          <a href="/feed">
            <span className="nf nf-md-rss" aria-hidden="true" />
            RSS
          </a>
        </nav>

        <FooterTools />
      </div>
    </footer>
  );
}
