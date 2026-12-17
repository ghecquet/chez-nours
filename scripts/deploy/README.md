# Application deployment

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

Requires Linux/systemd, curl, tar, Node at `/opt/chez-nours/node/bin/node`, the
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
