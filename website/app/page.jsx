import CopyCommandBlock from "../components/InstallCommand";
import GitHubStarButton from "../components/GitHubStarButton";
import GradientASCII from "../components/GradientASCII";
import { StampsAvatar } from "@winkfold/avatars/stamps";
import Link from "next/link";

const repoUrl = "https://github.com/l55slr/novika";
const docsUrl = "/docs";

function BrandMark({ size = 38 }) {
  return <StampsAvatar avatar="stamps/fuming" size={size} motion="hover" interactive aria-hidden="true" />;
}

function ExternalIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="M5.5 14.5 14 6m0 0H7m7 0v7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function Home() {
  return (
    <main className="site-shell" id="top">
      <div className="ascii-backdrop" aria-hidden="true">
        <GradientASCII
          colors={["#7F1D1D", "#DC2626", "#F87171", "#FECACA"]}
          shape="rise"
          cellSize={18}
          density={0.8}
          style={{ width: "100%", height: "100%" }}
        />
      </div>
      <header className="site-header">
        <a className="wordmark" href="#top" aria-label="Novika home">
          <span className="wordmark__icon"><BrandMark /></span>
          <span>novika</span>
        </a>
        <nav className="header-nav" aria-label="Main navigation">
          <GitHubStarButton href={repoUrl} />
        </nav>
      </header>

      <section className="hero" aria-labelledby="hero-title">
        <div className="hero-copy">
          <h1 id="hero-title">Test npm updates before installing.</h1>
          <p className="hero-description">
            Novika tests npm dependency updates in a temporary copy of your project, runs your existing checks, then lets you choose which passing updates to install.
          </p>
        <div className="install-block">
          <div className="install-actions" aria-label="Install Novika or read the docs">
            <CopyCommandBlock />
            <Link className="docs-link" href={docsUrl}>
              <span className="docs-link__shine" aria-hidden="true" />
              <span className="docs-link__content">Docs <ExternalIcon /></span>
            </Link>
          </div>
        </div>
        </div>
      </section>

    </main>
  );
}
