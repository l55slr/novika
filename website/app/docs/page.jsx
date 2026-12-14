import Link from "next/link";
import CopyCommandBlock from "../../components/InstallCommand";
import GitHubStarButton from "../../components/GitHubStarButton";
import GradientASCII from "../../components/GradientASCII";
import { StampsAvatar } from "@winkfold/avatars/stamps";

const repositoryUrl = "https://github.com/l55slr/novika";

export const metadata = {
  title: "Getting started with Novika",
  description: "Install Novika, run it on an npm project, and understand how it checks dependency updates.",
};

function BrandMark() {
  return <StampsAvatar avatar="stamps/fuming" size={38} motion="hover" interactive aria-hidden="true" />;
}

function ExternalIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="M5.5 14.5 14 6m0 0H7m7 0v7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function DocsPage() {
  return (
    <main className="docs-site">
      <div className="docs-backdrop" aria-hidden="true">
        <GradientASCII
          colors={["#7F1D1D", "#DC2626", "#F87171", "#FECACA"]}
          shape="rise"
          cellSize={22}
          density={0.52}
          gradientOpacity={0.32}
          glow={0.12}
          style={{ width: "100%", height: "100%" }}
        />
      </div>

      <header className="docs-header">
        <Link className="wordmark" href="/" aria-label="Novika home">
          <span className="wordmark__icon"><BrandMark /></span>
          <span>novika</span>
        </Link>
        <nav className="docs-header-nav" aria-label="Site navigation">
          <Link className="docs-home-link" href="/">Home</Link>
          <GitHubStarButton href={repositoryUrl} />
        </nav>
      </header>

      <div className="docs-layout">
        <nav className="docs-toc" aria-label="On this page">
          <h2>On this page</h2>
          <ul>
            <li><a href="#install">Install Novika</a></li>
            <li><a href="#run">Run it on a project</a></li>
            <li><a href="#checks">How the checks work</a></li>
            <li><a href="#requirements">Before you start</a></li>
            <li><a href="#local-install">Install locally instead</a></li>
          </ul>
        </nav>

        <article className="docs-article">
          <header className="docs-intro">
            <h1>Get started with Novika</h1>
            <p>
              Novika checks npm dependency updates in a temporary copy of your project, runs your existing checks,
              and lets you choose which passing updates to install.
            </p>
          </header>

          <section className="docs-section" id="install" aria-labelledby="install-heading">
            <h2 id="install-heading">Install Novika</h2>
            <p>Install the command-line tool globally once. You can then run <code>novika</code> from any project folder.</p>
            <div className="docs-install-panel">
              <span className="docs-panel-label">Run in your terminal</span>
              <CopyCommandBlock />
            </div>
            <p className="docs-muted">This installs Novika; it does not start the check yet. The next step is to open the project you want to review.</p>
          </section>

          <section className="docs-section" id="run" aria-labelledby="run-heading">
            <h2 id="run-heading">Run it on a project</h2>
            <ol className="docs-steps">
              <li>
                <h3>Open the project folder</h3>
                <p>Go to the folder containing the <code>package.json</code> you want Novika to check. Replace this sample with your project's actual path. For example, on macOS or Linux, a folder named <code>my-app</code> on your Desktop could be:</p>
                <pre><code>cd ~/Desktop/my-app</code></pre>
              </li>
              <li>
                <h3>Start Novika</h3>
                <p>Run the command below. Novika will ask questions in the terminal, so use a terminal where you can type answers.</p>
                <pre><code>novika</code></pre>
              </li>
            </ol>
            <p className="docs-muted">If you are outside the project folder, you can also pass its path directly. For example, on macOS or Linux: <code>novika ~/Desktop/my-app</code>.</p>
          </section>

          <section className="docs-section" id="checks" aria-labelledby="checks-heading">
            <h2 id="checks-heading">How the checks work</h2>
            <p>Choose whether to check updates first or check and then install passing updates. Then select all outdated direct dependencies or choose one.</p>
            <ol className="docs-steps">
              <li>Novika makes a temporary copy of your project.</li>
              <li>It installs each candidate version in that copy, with candidate package install scripts disabled.</li>
              <li>It runs your project's <code>test</code> and <code>build</code> scripts when those scripts exist.</li>
              <li>It reports the result and shows which updates passed. Review the proposed versions and confirm before npm changes your real project.</li>
            </ol>
            <p className="docs-muted">The checks leave your real <code>package.json</code> and lockfile alone. If there is no <code>test</code> or <code>build</code> script, the result is unverified and Novika will not offer that update for installation.</p>
          </section>

          <section className="docs-section" id="requirements" aria-labelledby="requirements-heading">
            <h2 id="requirements-heading">Before you start</h2>
            <ul className="docs-requirements">
              <li>An npm project with a <code>package.json</code>.</li>
              <li>A <code>package-lock.json</code> or <code>npm-shrinkwrap.json</code> in that project.</li>
              <li>Node.js 18 or newer and access to the npm registry.</li>
            </ul>
            <p>If the project does not have a lockfile yet, open its folder and run <code>npm install</code> first.</p>
          </section>

          <section className="docs-section" id="local-install" aria-labelledby="local-install-heading">
            <h2 id="local-install-heading">Install locally instead</h2>
            <p>If you prefer not to install Novika globally, install it in the project and run it with <code>npx</code>:</p>
            <pre><code>npm i novika{"\n"}npx novika</code></pre>
            <p className="docs-muted">The npm page's <code>npm i novika</code> command is this local-install option. The global option is <code>npm install --global novika</code>.</p>
          </section>

          <footer className="docs-footer">
            <p>Want to browse the source code or report an issue?</p>
            <a href={repositoryUrl} target="_blank" rel="noreferrer noopener">
              Open Novika on GitHub <ExternalIcon />
            </a>
          </footer>
        </article>
      </div>
    </main>
  );
}
