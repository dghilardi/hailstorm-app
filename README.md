# Hailstorm App
[![Test Status](https://github.com/dghilardi/hailstorm-app/actions/workflows/test.yml/badge.svg)](https://github.com/dghilardi/hailstorm-app/actions/workflows/test.yml)

Write [Hailstorm](https://github.com/dghilardi/hailstorm) load tests, start them and stop them from one window.

**[Download](https://github.com/dghilardi/hailstorm-app/releases/latest) | [How to use it](https://hailstorm-rs.github.io/docs/desktop-app/)**

![App Screens](img/app-screens.png)

## Web frontend

The same React interface runs in a browser or in Tauri. In the browser it expects
to be served by the controller at `<REST base path>/ui/` and calls the APIs one
level above the page (`../hailstorm/`): with the default `/api` base path the UI is
at `/api/ui/` and the APIs at `/api/hailstorm/`. Relative URLs keep working behind a
reverse proxy that adds a path prefix, such as `/tools/hailstorm/api/ui/`. Tauri continues to read
`hailstorm-app/config.yml` from the user configuration directory and defaults to
`baseUrl: self`, the backend that the app starts. Existing `hostname` and `port`
entries remain supported; a backend may also specify `baseUrl`, including an HTTPS
URL and an optional proxy prefix. For a hailstorm service controller include its
REST base path, for example `baseUrl: http://controller:8200/api`.

Browser project actions are New, Import and Export, using the existing `.hsp` YAML
format. Import/export transfers files; it does not persist projects on the server.
The desktop retains its native file menu and command-line project argument.

For controllers exposing `hailstorm/simulation/status`, the UI shows agent states
and errors. Start requires a successful load of the current editor contents and
confirmation that all agents are ready for the returned simulation identifier.
Editing the script or curves requires loading the project again. Stop requests
a shutdown; the UI waits for agents to leave running/stopping states before allowing
another load. The desktop embedded backend exposes the same status and stop APIs. Older
embedded backends returning `{ "outcome": "ok" }` and lacking status retain
Load/Start and reload behavior; live status and Stop are unavailable.

The chart view shows the parse error of each invalid curve expression when the
backend reports it; older backends silently omit those curves.

The desktop embedded backend is the `hailstorm` program of the
[library](https://github.com/dghilardi/hailstorm). It is installed next to the app, which
starts it, and it ends with the app. It listens on `127.0.0.1`, on the first free port from 18515
(the letters HS in ASCII), so that every open app has its own. It only accepts requests
without an `Origin` or from the app webview (`tauri://localhost`, `http://tauri.localhost`,
`https://tauri.localhost`, plus `http://localhost:3000` in debug builds), so other
pages open in a browser cannot drive it. Remote controllers must allow the same
webview origins in their CORS configuration; the hailstorm service does by default.

### Build and package

Requires Node.js 22, Yarn Classic, Git and `tar`.

```sh
yarn install --frozen-lockfile
yarn test --watchAll=false --runInBand
yarn package:web
```

The command builds with relative asset URLs and creates:

```text
artifacts/hailstorm-web-<version>.tar.gz
artifacts/hailstorm-web-<version>.tar.gz.sha256
```

The archive contains the contents of `build/`, including Monaco and its workers,
fonts, and `hailstorm-web.json` with the artifact version, app version and source
commit plus whether the source checkout had uncommitted changes. No CDN or Node.js
server is required at runtime. `yarn build` remains the
desktop build command; `yarn start` prepares local Monaco assets for development.

CI tests frontend behavior, packages the web build and uploads it as a workflow
artifact. Release tags use the existing numeric format, for example `0.3.1`, and
must match `package.json`. The release workflow attaches the archive and checksum
to the `app-v<version>` draft release alongside desktop installers. It leaves
the release in draft for review; publish it so that images can download the
bundle without credentials.

### Include in a controller image

The hailstorm controller service serves the extracted bundle at `<REST base path>/ui/`
and its container images include a pinned release. To serve it elsewhere, download
the archive and checksum from the same published release, pinning a specific
version, then verify and extract them:

```sh
sha256sum -c hailstorm-web-<version>.tar.gz.sha256
mkdir -p /app/web
tar -xzf hailstorm-web-<version>.tar.gz -C /app/web
```

Serve `/app/web` at `<API base>/ui/` (redirect `<API base>/ui` to `<API base>/ui/`),
where `<API base>` is the path that contains `hailstorm/`. API errors must return
their HTTP status rather than the frontend's `index.html`.
This repository produces the frontend artifact; the microservice's static-file
route and image integration belong in its own repository.

Use runtime configuration for agent credentials, datasets and environment-specific
targets. Browser API calls use the same origin even when the UI is under `/ui/`.
The UI controls the controller's shared active simulation; separate controller
deployments are needed for independent simultaneous runs.

The desktop app runs on Tauri 2. The `hailstorm` program is built together with it, from
the version of the library in `src-tauri/Cargo.toml`. Rust 1.88 or newer is required.

## License

MIT, see [LICENSE](LICENSE).
