# Application deployment

## Update button in the private deployment repository

Deployment controls live in **[ghecquet/chez-nours-deploy](https://github.com/ghecquet/chez-nours-deploy)**,
a private repository. Do not register either deployment runner with the public
application repository. This checkout's `.github/workflows/update.yml` is the
workflow source; its private-repository gate deliberately rejects public runs.

Open **Actions → Mettre à jour l’application → Run workflow**, keep **main**,
and select `staging`, `production`, or `all`.

- Staging runs on the existing Mac using labels
  `[self-hosted, macOS, chez-nours-staging]`.
- Production runs on the existing Linux VM using labels
  `[self-hosted, linux, chez-nours-production]`.
- `all` completes staging before production. If production fails, production
  rolls back while the successful staging version stays available for diagnosis.
- `check_only` verifies runner configuration, application health and media without
  deploying or restarting either application.

With no SHA input, the hosted preparation job resolves the public application's
current `main` once. An explicit SHA must be a complete application commit.
Real deployments require successful trusted main-branch release validation;
production additionally checks that public staging serves the same healthy SHA.
Only `ghecquet` passes launch and rerun checks. Repository administrators and
workflow editors can change those checks, so private repository access remains
restricted to trusted operators.

Both runners connect outbound to GitHub. No deployment SSH secrets or jump host
are required. The hosted jobs validate inputs and summarize results. Self-hosted
jobs invoke installed controllers without checking out application code in the
runner workspace. GitHub [advises against production self-hosted runners attached
to public repositories](https://docs.github.com/en/actions/reference/security/secure-use).

### macOS staging controller

The existing staging application remains on loopback port 4397. Its test provider
settings, database connection and state paths are retained in a private mode-600
`staging.json` under `~/Library/Application Support/chez-nours-deploy/`. Do not
commit this file or print it in workflow logs.

Install reviewed copies of `macos-staging.mjs`, `controller.mjs`, and `smoke.mjs`
from this directory into that location's `controller/` subdirectory. Configuration
records absolute `nodePath`, `pythonPath`, and the existing application's
`workingDirectory`, `unmanagedPid`, and `env`. Capture only application variables
and required HOME/PATH settings; exclude unrelated session credentials.

On an actual update, `macos-staging.mjs` prepares a validated release outside the
working checkout and starts it using `com.chez-nours.staging`, a user launch agent.
It preserves current state paths, blocks live checkout/Airbnb publishing, holds a
kernel file lock, and persists rollback metadata before changing the service.
It refuses to stop an unexpected process occupying the staging port. Existing
temporary PostgreSQL/state directories are preserved; their persistence and
startup after reboot are not changed by installing the deployment runner.

The Mac runner lives under `~/.local/share/chez-nours-deploy/runner`. Its launchd
service runs as the current user, so the Mac must be awake and the user logged in.
See the private repository README for service commands and installed paths.

### Linux production controller

The VM runner runs as `deploy`, with sudo limited to the root-owned controller
under `/usr/local/lib/chez-nours-deploy/`. Its installed files are reviewed and
updated by an administrator. The controller targets only production from this
workflow; staging is verified through its public hostname. The Linux host setup
below applies to this controller, not to macOS staging.

Disable the old automatic timer for manual-only control, and set
`APPLICATION_DEPLOYMENT_ENABLED=false` in the public application repository if
its old automatic verification workflow was enabled. Creating a runner alone
does not install either deployment controller.

## Manual updates from your computer

Run the local tool from the repository root with Node 22.14 or newer. It connects
using your existing SSH configuration; it does not upload your working copy,
commit changes or push Git. Only commits with a successful trusted `main`
validation can be deployed.

```sh
export CHEZ_NOURS_DEPLOY_HOST=operator@your-server
node scripts/update.mjs staging --dry-run
node scripts/update.mjs staging
node scripts/update.mjs prod --sha FULL_40_CHARACTER_COMMIT_SHA
# Or promote staging followed by production in one operation:
node scripts/update.mjs all
```

You can pass `--host operator@your-server` instead of the environment variable.
For a VM reached through a jump server, pass `--jump user@public-server` (or set
`CHEZ_NOURS_DEPLOY_JUMP_HOST`). A single jump host with an optional `:port` is
supported. The local tool uses your SSH configuration for keys on each host.
SSH host aliases are supported. Without `--sha`, the controller resolves the
current `main` commit and refuses a manual update if validation has not passed.
Use the SHA printed by a successful staging update for production: production
alone first checks that staging serves that exact SHA and passes the smoke test.
An explicit validated SHA can also restore an earlier compatible release.
Failures return a nonzero exit code and trigger the existing rollback mechanism.

The host must have the updated `controller.mjs` and `smoke.mjs` installed at
`/usr/local/lib/chez-nours-deploy/`, Linux `flock`, SSH access and permission to
run the controller through `sudo -n`. The tool fails if these prerequisites are
missing. It never installs or updates the root-owned controller remotely.
Automatic and manual invocations use the same lock; a concurrent invocation
fails without starting another promotion.

**For manual control of releases, disable the automatic timer on the host:**

```sh
sudo systemctl disable --now chez-nours-deploy.timer
sudo systemctl status chez-nours-deploy.service
```

Wait for any running deployment to finish before installing controller files.
With the timer enabled, the next automatic promotion can still update both
environments, including after a staging-only manual update or a manual rollback.
The existing GitHub verification workflow observes automatic promotion of both
environments; it does not track staging-only manual updates.

## Automatic deployment

`Validate application release` runs on GitHub-hosted runners for pushes to
`main`, pull requests and manual runs. It installs locked dependencies, runs the
application and deployment tests, builds Pages and checks a local application
without provider credentials. PR validation never authorizes deployment.

The production VM's `chez-nours-deploy.timer` checks the public GitHub API once
every three minutes. It accepts only the current `main` SHA with a successful push/manual
run of `release.yml` from this repository. No GitHub token, inbound SSH endpoint
or self-hosted Actions runner is needed. The GitHub API's public unauthenticated
rate limit is shared by the VM's outgoing IP; API errors leave services alone.

The controller downloads that immutable commit into a new release directory,
installs production dependencies without lifecycle scripts, and makes the
release read-only for the application user. It promotes the same files to
`chez-nours-staging.service` and then `chez-nours-preview.service`. Separate
systemd environment files and persistent state directories stay outside Git.

Each promotion checks the public hostname: `/health`, the expected SHA at
`/assets/deployment.json`, the tour poster and HTTP byte-range video playback.
`Verify application deployment` reports the eventual result in GitHub Actions.
It is enabled by the repository variable `APPLICATION_DEPLOYMENT_ENABLED=true`
after host provisioning; validation can run before the host is ready.
The controller persists a rollback journal before changing a service; failed
checks restore previous service directories, and interrupted promotions recover
on the next timer invocation. Failed attempts require a validation rerun or a
new commit before retrying. Previous releases are retained.

Rollback restores application files, not database contents or provider actions.
Database migrations must remain compatible with the previous application
version. Changes to the controller itself require an explicit operator update;
the agent never replaces its root-owned code from a downloaded release.

## Host setup

The runner service and the deployment controller are separate installations.
A running GitHub runner does not create `/usr/local/lib/chez-nours-deploy/`.
Install both current local files, `controller.mjs` and `smoke.mjs`, as an
administrator on the application VM before launching the workflow. The updated
controller in this checkout supports the manual environment and SHA arguments;
do not substitute an older copy from a release.

After transferring both files into a staging directory on the VM, run from that
directory as your administrator account:

```sh
/opt/chez-nours/node/bin/node --check controller.mjs
/opt/chez-nours/node/bin/node --check smoke.mjs
sudo install -d -o root -g root -m 755 /usr/local/lib/chez-nours-deploy
sudo install -o root -g root -m 644 controller.mjs smoke.mjs /usr/local/lib/chez-nours-deploy/
```

These commands install files without starting a deployment or restarting the
application or runner. Pause the automatic deployment timer and allow any active
controller invocation to finish before replacing an existing installation.

Requires Linux/systemd, flock, curl, tar, Node at `/opt/chez-nours/node/bin/node`, the
`chez_nours` service user, and the two application services. Both services must
have a `release.conf` drop-in with a known working `WorkingDirectory` before
enabling the timer. Staging must use its own test credentials, databases and
state, with `SMOOBU_LIVE_CHECKOUT=false` and
`SMOOBU_AIRBNB_PUBLISH_LINKS=false`.

Install the reviewed controller and smoke script into
`/usr/local/lib/chez-nours-deploy/`, owned by root and not writable by the
application user. Install the supplied service and timer into
`/etc/systemd/system/`. Enable only after the staging public hostname reaches
the VM and both baseline services pass smoke checks:

```sh
sudo systemctl daemon-reload
sudo systemctl enable --now chez-nours-deploy.timer
sudo systemctl start chez-nours-deploy.service
sudo journalctl -u chez-nours-deploy.service --no-pager -n 50
```

Pause automatic promotion with `sudo systemctl stop chez-nours-deploy.timer`.
An already running promotion must finish; inspect the service before manual
changes. Retry a failed SHA by rerunning its validation workflow in GitHub.
The next successful SHA always supersedes previous releases.
