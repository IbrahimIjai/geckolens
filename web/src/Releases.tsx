import { useEffect, useState } from "react";

const repo = "IbrahimIjai/geckolens";
const github = "https://github.com/" + repo + "/releases";
const configured = import.meta.env.VITE_APK_URL?.trim();
type Asset = {
  name: string;
  browser_download_url: string;
  size: number;
  state: string;
  digest?: string;
};
type Release = {
  tag_name: string;
  published_at: string;
  assets: Asset[];
  prerelease: boolean;
  draft: boolean;
};
type Build = { version: string; published: string; asset: Asset };

function listBuilds(releases: Release[]): Build[] {
  return releases
    .flatMap((r) => {
      if (r.draft || r.prerelease || !r.published_at) return [];
      const asset = r.assets.find(
        (a) =>
          a.state === "uploaded" &&
          a.size > 0 &&
          /\.apk$/i.test(a.name) &&
          a.browser_download_url.startsWith(github + "/download/"),
      );
      return asset
        ? [{ version: r.tag_name, published: r.published_at, asset }]
        : [];
    })
    .sort((a, b) => Date.parse(b.published) - Date.parse(a.published));
}
function metadata(build: Build) {
  return [
    build.version,
    new Date(build.published).toLocaleDateString("en-GB", {
      dateStyle: "medium",
      timeZone: "UTC",
    }),
    (build.asset.size / 1048576).toFixed(1) + " MB",
  ].join(" · ");
}

export default function Releases() {
  const [builds, setBuilds] = useState<Build[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  useEffect(() => {
    const prior = document.title;
    document.title = "Android releases · GeckoLens";
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    let active = true;
    fetch("https://api.github.com/repos/" + repo + "/releases?per_page=100", {
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) throw Error("Releases unavailable");
        const items = listBuilds(await response.json());
        if (active) {
          setBuilds(items);
          setState("ready");
        }
      })
      .catch(() => {
        if (active) setState("error");
      })
      .finally(() => clearTimeout(timeout));
    return () => {
      document.title = prior;
      active = false;
      clearTimeout(timeout);
      controller.abort();
    };
  }, []);
  const latest = builds[0];
  const download =
    latest?.asset.browser_download_url ||
    (configured?.startsWith("https://") ? configured : null);
  return (
    <main className="releases wrap">
      <small>
        <i />
        Android releases
      </small>
      <h1>
        GeckoLens <em>for Android</em>
      </h1>
      <section className="download" aria-live="polite">
        <div>
          {download ? (
            <>
              <small>Latest APK</small>
              <h2>{latest ? metadata(latest) : "GeckoLens for Android"}</h2>
              <a className="cta" href={download}>
                Download APK ↓
              </a>
              {latest?.asset.digest?.startsWith("sha256:") && (
                <details>
                  <summary>Verify SHA-256</summary>
                  <code>{latest.asset.digest.slice(7)}</code>
                </details>
              )}
            </>
          ) : state === "loading" ? (
            <h2>Checking GitHub for releases…</h2>
          ) : state === "error" ? (
            <>
              <h2>Couldn’t load releases</h2>
              <p>Check GitHub directly for the latest APK.</p>
            </>
          ) : (
            <>
              <h2>First APK coming soon</h2>
              <p>
                Once the Android build is published, you can download it here.
              </p>
            </>
          )}
        </div>
        <img src="/gecko.png" width="180" height="180" alt="" />
      </section>
      {download && (
        <section>
          <h2>How to install</h2>
          <ol>
            <li>Download the APK on your Android phone.</li>
            <li>
              Open the file from Downloads and follow Android’s installation
              prompts.
            </li>
            <li>Open GeckoLens and choose a screenshot or paste a claim.</li>
          </ol>
        </section>
      )}
      {builds.length > 1 && (
        <section>
          <h2>Previous releases</h2>
          {builds.slice(1).map((b) => (
            <a
              className="release-row"
              key={b.version}
              href={b.asset.browser_download_url}
            >
              {metadata(b)} <b>APK ↓</b>
            </a>
          ))}
        </section>
      )}
      <a className="archive" href={github}>
        All releases on GitHub ↗
      </a>
    </main>
  );
}
