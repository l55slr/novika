"use client";

import { useState } from "react";
import { Button } from "@base-ui/react/button";

const installCommand = "npm install --global novika";

export default function CopyCommandBlock() {
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState(false);

  async function copyCommand() {
    setCopied(false);
    setError(false);
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard API unavailable");
      await navigator.clipboard.writeText(installCommand);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setError(true);
      window.setTimeout(() => setError(false), 3000);
    }
  }

  const buttonLabel = error ? "Copy failed. Try again" : copied ? "Install command copied" : "Copy npm install command";

  return (
    <div className="copy-command-block">
      <span className="copy-command-block__shine" aria-hidden="true" />
      <div className="install-command">
        <span className="command-prompt" aria-hidden="true">$</span>
        <code>{installCommand}</code>
        <Button
          className={`copy-command${copied ? " is-copied" : ""}${error ? " is-error" : ""}`}
          type="button"
          onClick={copyCommand}
          aria-label={buttonLabel}
          title={error ? "Clipboard unavailable" : copied ? "Copied" : "Copy command"}
        >
          {error ? (
            <svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M6 6l8 8M14 6l-8 8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
          ) : copied ? (
            <svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="m4 10 4 4 8-8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
          ) : (
            <svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><rect x="7" y="6" width="9" height="11" rx="1.5" stroke="currentColor" strokeWidth="1.4"/><path d="M12.5 6V4.5A1.5 1.5 0 0 0 11 3H5.5A1.5 1.5 0 0 0 4 4.5v8A1.5 1.5 0 0 0 5.5 14H7" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/></svg>
          )}
          <span>{error ? "Retry" : copied ? "Copied" : "Copy"}</span>
        </Button>
        <span className="sr-only" role="status" aria-live="polite">
          {copied ? "Install command copied to clipboard." : error ? "Clipboard access is unavailable. Select and copy the command manually." : ""}
        </span>
      </div>
    </div>
  );
}
